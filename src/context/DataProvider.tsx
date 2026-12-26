import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFeedback } from '../components/Feedback';
import { DEFAULT_FAMILY_NAME, STARTER_GROCERIES } from '../config';
import { sameAmount, type Amount } from '../lib/amounts';
import { OTHER } from '../lib/categories';
import { weekStart } from '../lib/dates';
import { clearPendingInvite, readPendingInvite, savePendingInvite } from '../lib/invites';
import { supabase } from '../lib/supabase';
import type { Trip } from '../lib/trips';
import type { Category, Family, Invite, Member, Product, Store, Week, WeekItem } from '../lib/types';
import { useAuth } from './AuthProvider';

// This year and last year, plus planned weeks, for the yearly insights.
const WEEKS_LOADED = 110;
const STORE_COLUMNS = 'id, name, category_order';
const PRODUCT_COLUMNS = 'id, store_id, name, category, qty, unit';
const ITEM_COLUMNS = 'id, week_id, product_id, name, store_name, category, qty, unit, done, trip_at, created_at';

type FamilyData = {
  categories: Category[]; stores: Store[]; products: Product[]; weeks: Week[]; members: Member[]; invites: Invite[];
};
const EMPTY: FamilyData = { categories: [], stores: [], products: [], weeks: [], members: [], invites: [] };

type DataState = FamilyData & {
  userId: string;
  loading: boolean;
  loadError: string;
  notice: string;
  dismissNotice: () => void;
  families: Family[];
  family: Family | null;
  switchFamily: (id: string) => void;
  renameFamily: (name: string) => Promise<boolean>;
  refresh: () => Promise<void>;
  date: string;
  setDate: (d: string) => void;
  week: Week | undefined;
  addToWeek: (products: Product[], weekStarting?: string) => Promise<boolean>;
  copyPreviousWeek: () => Promise<void>;
  toggleItem: (item: WeekItem) => Promise<void>;
  removeItem: (item: WeekItem) => Promise<void>;
  finishTrip: (items: WeekItem[]) => Promise<void>;
  reopenTrip: (trip: Trip) => Promise<void>;
  setAmount: (item: WeekItem, amount: Amount) => Promise<void>;
  addProduct: (name: string, storeId: string, category: string, amount: Amount) => Promise<boolean>;
  updateProduct: (p: Product, name: string, storeId: string, category: string, amount: Amount) => Promise<boolean>;
  deleteProduct: (p: Product) => Promise<void>;
  addCategory: (name: string) => Promise<Category | null>;
  renameCategory: (c: Category, name: string) => Promise<boolean>;
  deleteCategory: (c: Category) => Promise<void>;
  saveCategoryOrder: (s: Store, order: string[]) => Promise<boolean>;
  addStarterGroceries: () => Promise<void>;
  addStore: (name: string) => Promise<Store | null>;
  deleteStore: (s: Store) => Promise<void>;
  createInvite: (email: string) => Promise<Invite | null>;
  deleteInvite: (i: Invite) => Promise<void>;
  removeMember: (m: Member) => Promise<void>;
};

const DataContext = createContext<DataState | null>(null);

type DbError = { message: string; code?: string };

function friendly(e: DbError): string {
  if (/fetch|network/i.test(e.message)) return 'Could not reach the server. Check your connection.';
  return 'Something went wrong. Please try again.';
}

function check<T>(r: { data: T | null; error: DbError | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

const byName = <T extends { name: string }>(rows: T[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name));
const upsertById = <T extends { id: string }>(rows: T[], row: T) =>
  rows.some((r) => r.id === row.id) ? rows.map((r) => (r.id === row.id ? { ...r, ...row } : r)) : [...rows, row];
const sameItem = (a: WeekItem, b: WeekItem) =>
  a.product_id && b.product_id
    ? a.product_id === b.product_id
    : a.name.toLowerCase() === b.name.toLowerCase() && a.store_name.toLowerCase() === b.store_name.toLowerCase();

async function loadFamilies(userId: string): Promise<Family[]> {
  const rows = check(
    await supabase
      .from('family_members')
      .select('role, created_at, families(id, name, personal)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
  ) as unknown as { role: Family['role']; families: { id: string; name: string; personal: boolean } }[];
  const owners = check(
    await supabase
      .from('family_members')
      .select('family_id, user_id')
      .eq('role', 'owner')
      .in('family_id', rows.map((r) => r.families.id)),
  ) as { family_id: string; user_id: string }[];
  const profiles = check(
    await supabase.from('profiles').select('id, display_name').in('id', owners.map((o) => o.user_id)),
  ) as { id: string; display_name: string | null }[];
  return rows.map(({ role, families: f }) => {
    const ownerId = owners.find((o) => o.family_id === f.id)?.user_id;
    const owner = profiles.find((p) => p.id === ownerId)?.display_name?.trim();
    const ownerTitle = owner && (f.personal ? owner : `${owner} Home`);
    const title = f.name === DEFAULT_FAMILY_NAME && ownerTitle ? ownerTitle : f.name;
    return { ...f, title, role };
  });
}

async function loadFamilyData(familyId: string): Promise<FamilyData> {
  const [categories, stores, products, weeks, members, invites] = await Promise.all([
    supabase.from('categories').select('id, name').eq('family_id', familyId),
    supabase.from('stores').select(STORE_COLUMNS).eq('family_id', familyId),
    supabase.from('products').select(PRODUCT_COLUMNS).eq('family_id', familyId),
    supabase
      .from('weeks')
      .select(`id, week_start, week_items(${ITEM_COLUMNS})`)
      .eq('family_id', familyId)
      .order('week_start', { ascending: false })
      .limit(WEEKS_LOADED),
    supabase.from('family_members').select('user_id, role').eq('family_id', familyId).order('created_at'),
    supabase
      .from('invites')
      .select('id, email, token, expires_at')
      .eq('family_id', familyId)
      .eq('status', 'pending')
      .order('created_at'),
  ]);
  const memberRows = check(members) as Omit<Member, 'display_name'>[];
  const profiles = check(
    await supabase.from('profiles').select('id, display_name').in('id', memberRows.map((m) => m.user_id)),
  ) as { id: string; display_name: string | null }[];
  return {
    categories: byName(check(categories) as Category[]),
    stores: byName(check(stores) as Store[]),
    products: byName(check(products) as Product[]),
    weeks: check(weeks) as unknown as Week[],
    members: memberRows.map((m) => ({
      ...m,
      display_name: profiles.find((p) => p.id === m.user_id)?.display_name || 'Family member',
    })),
    invites: check(invites) as Invite[],
  };
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session!.user.id;
  const { toast } = useFeedback();
  const familyKey = `active-family:${userId}`;

  const [families, setFamilies] = useState<Family[]>([]);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [data, setData] = useState<FamilyData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [date, setDate] = useState(() => weekStart());

  const family = families.find((f) => f.id === familyId) ?? null;
  const dataRef = useRef(data);
  dataRef.current = data;
  const familyRef = useRef(familyId);
  familyRef.current = familyId;
  // Counts local and live changes, so a slower full load never overwrites a newer change.
  const changes = useRef(0);
  const writing = useRef(0);
  const latestLoad = useRef(0);

  const patch = useCallback((fn: (d: FamilyData) => FamilyData) => {
    changes.current++;
    // Keep the ref current so several events before the next render build on each other.
    dataRef.current = fn(dataRef.current);
    setData(dataRef.current);
  }, []);

  const patchItems = useCallback(
    (fn: (items: WeekItem[], week: Week) => WeekItem[]) =>
      patch((d) => ({ ...d, weeks: d.weeks.map((w) => ({ ...w, week_items: fn(w.week_items, w) })) })),
    [patch],
  );

  const refresh = useCallback(async () => {
    const id = familyRef.current;
    if (!id) return;
    // Only the newest load may update the screen.
    const load = ++latestLoad.current;
    const current = () => familyRef.current === id && latestLoad.current === load;
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        const before = changes.current;
        const next = await loadFamilyData(id);
        if (!current()) return;
        if ((changes.current === before && writing.current === 0) || attempt === 3) {
          dataRef.current = next;
          setData(next);
          break;
        }
        await new Promise((r) => setTimeout(r, 300));
      }
      setLoadError('');
    } catch (e) {
      if (current()) setLoadError(friendly(e as DbError));
    } finally {
      if (current()) setLoading(false);
    }
  }, []);

  const reloadFamilies = useCallback(async () => {
    try {
      const list = await loadFamilies(userId);
      const saved = familyRef.current ?? (await AsyncStorage.getItem(familyKey));
      setFamilies(list);
      setFamilyId(list.find((f) => f.id === saved)?.id ?? list[0]?.id ?? null);
      if (!list.length) setLoading(false);
      setLoadError('');
    } catch (e) {
      setLoadError(friendly(e as DbError));
      setLoading(false);
    }
  }, [userId, familyKey]);

  const switchFamily = useCallback(
    (id: string) => {
      setFamilyId(id);
      void AsyncStorage.setItem(familyKey, id);
    },
    [familyKey],
  );

  // First load: accept an invite link opened earlier, then load the families.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = await readPendingInvite();
      if (token) {
        await clearPendingInvite();
        const { data: joined, error } = await supabase.rpc('accept_invite', { invite_token: token });
        if (cancelled) return;
        if (!error) {
          await AsyncStorage.setItem(familyKey, joined as string);
          toast("You've joined the family");
        } else if (/different email/i.test(error.message)) {
          setNotice(
            'That invitation was sent to a different email address. Sign in with the invited email, then open the link again.',
          );
        } else if (/invalid or has expired/i.test(error.message)) {
          setNotice('That invitation has already been used or has expired. Ask your family for a new one.');
        } else {
          await savePendingInvite(token);
          setNotice('We could not finish joining the family. Reload the page to try again.');
        }
      }
      if (!cancelled) await reloadFamilies();
    })();
    return () => {
      cancelled = true;
    };
  }, [familyKey, reloadFamilies, toast]);

  // Load the active family and follow its live changes.
  useEffect(() => {
    if (!familyId) return;
    dataRef.current = EMPTY;
    setData(EMPTY);
    setLoading(true);
    void refresh();

    type Row = { id?: string; family_id?: string; user_id?: string };
    const onChange = (p: RealtimePostgresChangesPayload<Row>) => {
      const d = dataRef.current;
      if (p.eventType === 'DELETE') {
        // Delete events carry only the primary key and are not filtered by family.
        const { id, family_id, user_id } = p.old;
        if (p.table === 'family_members') {
          if (user_id === userId) void reloadFamilies();
          else if (family_id === familyId) void refresh();
        } else if (p.table === 'week_items') {
          if (d.weeks.some((w) => w.week_items.some((i) => i.id === id)))
            patchItems((items) => items.filter((i) => i.id !== id));
        } else if (p.table === 'stores' && d.stores.some((s) => s.id === id)) {
          patch((x) => ({ ...x, stores: x.stores.filter((s) => s.id !== id) }));
        } else if (p.table === 'products' && d.products.some((s) => s.id === id)) {
          patch((x) => ({ ...x, products: x.products.filter((s) => s.id !== id) }));
        } else if (p.table === 'categories' && d.categories.some((c) => c.id === id)) {
          patch((x) => ({ ...x, categories: x.categories.filter((c) => c.id !== id) }));
        } else if (p.table === 'weeks' && d.weeks.some((w) => w.id === id)) {
          patch((x) => ({ ...x, weeks: x.weeks.filter((w) => w.id !== id) }));
        }
        return;
      }
      if (p.table === 'week_items') {
        const row = p.new as unknown as WeekItem;
        if (d.weeks.some((w) => w.id === row.week_id))
          patchItems((items, w) => (w.id === row.week_id ? upsertById(items, row) : items));
        // The item can arrive before its new week has finished loading.
        else void refresh();
        return;
      }
      if (p.new.family_id !== familyId) {
        if (p.table === 'family_members' && p.new.user_id === userId) void reloadFamilies();
        return;
      }
      if (p.table === 'stores')
        patch((x) => ({ ...x, stores: byName(upsertById(x.stores, p.new as unknown as Store)) }));
      else if (p.table === 'categories')
        patch((x) => ({ ...x, categories: byName(upsertById(x.categories, p.new as unknown as Category)) }));
      else if (p.table === 'products')
        patch((x) => ({ ...x, products: byName(upsertById(x.products, p.new as unknown as Product)) }));
      else void refresh();
    };

    let subscribedBefore = false;
    const channel = supabase
      .channel(`family:${familyId}`)
      .on('postgres_changes', { event: '*', schema: 'public' }, onChange)
      .subscribe((status) => {
        if (status !== 'SUBSCRIBED') return;
        // After a dropped connection, catch up on what was missed.
        if (subscribedBefore) void refresh();
        subscribedBefore = true;
      });
    const appState = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void reloadFamilies(); // family names have no live updates
      void refresh();
    });
    return () => {
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [familyId, userId, refresh, reloadFamilies, patch, patchItems]);

  // Runs a write; on failure tells the user and reloads the true state.
  const write = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | null> => {
      writing.current++;
      let failed = false;
      try {
        return await fn();
      } catch (e) {
        failed = true;
        toast(friendly(e as DbError));
        return null;
      } finally {
        writing.current--;
        changes.current++;
        if (failed) void refresh();
      }
    },
    [refresh, toast],
  );

  const renameFamily = useCallback(
    async (name: string) => {
      const ok = await write(async () => {
        check(await supabase.from('families').update({ name: name.trim() }).eq('id', familyId!));
        return true;
      });
      if (ok) await reloadFamilies();
      return !!ok;
    },
    [familyId, write, reloadFamilies],
  );

  const week = data.weeks.find((w) => w.week_start === date);

  const insertItems = useCallback(
    async (items: Pick<WeekItem, 'product_id' | 'name' | 'store_name' | 'category' | 'qty' | 'unit'>[], weekStarting = date) => {
      const { id, week_start } = check(
        await supabase
          .from('weeks')
          .upsert({ family_id: familyId, week_start: weekStarting }, { onConflict: 'family_id,week_start' })
          .select('id, week_start')
          .single(),
      ) as { id: string; week_start: string };
      const added: WeekItem[] = [];
      const rows = items.map((i) => ({ ...i, week_id: id }));
      const all = await supabase.from('week_items').insert(rows).select(ITEM_COLUMNS);
      if (!all.error) added.push(...(all.data as WeekItem[]));
      else if (all.error.code !== '23505') throw all.error;
      else {
        // Someone else just added one of these items: add the rest one by one.
        for (const row of rows) {
          const one = await supabase.from('week_items').insert(row).select(ITEM_COLUMNS).single();
          if (!one.error) added.push(one.data as WeekItem);
          else if (one.error.code !== '23505') throw one.error;
        }
        void refresh();
      }
      patch((d) => {
        const existing = d.weeks.find((w) => w.id === id) ?? { id, week_start, week_items: [] };
        const updated = { ...existing, week_items: added.reduce(upsertById, existing.week_items) };
        return {
          ...d,
          weeks: [updated, ...d.weeks.filter((w) => w.id !== id)].sort((a, b) => b.week_start.localeCompare(a.week_start)),
        };
      });
    },
    [familyId, date, patch, refresh],
  );

  const addToWeek = useCallback(
    async (products: Product[], weekStarting = date) => {
      const target = dataRef.current.weeks.find((w) => w.week_start === weekStarting);
      // Items from a finished trip can be added again.
      const open = target?.week_items.filter((i) => !i.trip_at) ?? [];
      const have = new Set(open.map((i) => i.product_id));
      const fresh = products.filter((p) => !have.has(p.id));
      if (!fresh.length) {
        const bought = open.some((i) => i.done && products.some((p) => p.id === i.product_id));
        toast(bought ? 'Already ticked on this list. Finish that trip first, then add it again.' : 'Already on this list');
        return true;
      }
      const ok = await write(async () => {
        await insertItems(
          fresh.map((p) => ({
            product_id: p.id,
            name: p.name,
            category: p.category,
            qty: p.qty,
            unit: p.unit,
            store_name: dataRef.current.stores.find((s) => s.id === p.store_id)?.name ?? 'Other',
          })),
          weekStarting,
        );
        return true;
      });
      if (ok) toast(`${fresh.length} ${fresh.length === 1 ? 'item' : 'items'} added`);
      return !!ok;
    },
    [date, write, insertItems, toast],
  );

  const copyPreviousWeek = useCallback(async () => {
    const prev = dataRef.current.weeks.find((w) => w.week_start < date && w.week_items.length > 0);
    if (!prev) return toast('No previous list found');
    const current = week?.week_items ?? [];
    // An item bought on two trips is copied once.
    const fresh = prev.week_items.filter(
      (i, n) => !current.some((c) => sameItem(c, i)) && prev.week_items.findIndex((o) => sameItem(o, i)) === n,
    );
    if (!fresh.length) return toast('Everything is already on this list');
    const ok = await write(async () => {
      await insertItems(
        fresh.map(({ product_id, name, store_name, category, qty, unit }) => ({ product_id, name, store_name, category, qty, unit })),
      );
      return true;
    });
    if (ok) toast('Previous list copied');
  }, [date, week, write, insertItems, toast]);

  const toggleItem = useCallback(
    async (item: WeekItem) => {
      const done = !item.done;
      patchItems((items) => items.map((i) => (i.id === item.id ? { ...i, done } : i)));
      await write(async () => {
        const saved = check(
          await supabase.from('week_items').update({ done }).eq('id', item.id).is('trip_at', null).select('id'),
        );
        // Someone else just finished the trip or removed the item.
        if (!saved.length) void refresh();
      });
    },
    [patchItems, write, refresh],
  );

  const setAmount = useCallback(
    async (item: WeekItem, amount: Amount) => {
      patchItems((items) => items.map((i) => (i.id === item.id ? { ...i, ...amount } : i)));
      await write(async () => {
        const saved = check(
          await supabase.from('week_items').update(amount).eq('id', item.id).is('trip_at', null).select('id'),
        );
        // Someone else just finished the trip or removed the item.
        if (!saved.length) void refresh();
      });
    },
    [patchItems, write, refresh],
  );

  // Puts the ticked items of one store away as a trip, so they can go on the list again.
  const finishTrip = useCallback(
    async (items: WeekItem[]) => {
      const moved = await write(async () => {
        const rows = check(
          await supabase
            .from('week_items')
            .update({ trip_at: new Date().toISOString(), done: true })
            .in('id', items.map((i) => i.id))
            .is('trip_at', null)
            .select(ITEM_COLUMNS),
        ) as WeekItem[];
        patchItems((list) => list.map((i) => rows.find((r) => r.id === i.id) ?? i));
        if (rows.length < items.length) void refresh();
        return rows.length;
      });
      if (moved !== null) toast(moved ? 'Trip finished' : 'This trip was already finished');
    },
    [patchItems, write, refresh, toast],
  );

  const reopenTrip = useCallback(
    async (trip: Trip) => {
      const open = week?.week_items.filter((i) => !i.trip_at) ?? [];
      const again = trip.items.find((i) => open.some((o) => sameItem(o, i)));
      if (again) return toast(`${again.name} is on the list again. Remove it there first, then reopen this trip.`);
      const ok = await write(async () => {
        const ids = trip.items.map((i) => i.id);
        check(await supabase.from('week_items').update({ trip_at: null }).in('id', ids));
        patchItems((list) => list.map((i) => (ids.includes(i.id) ? { ...i, trip_at: null } : i)));
        return true;
      });
      if (ok) toast('Trip reopened');
    },
    [week, patchItems, write, toast],
  );

  const removeItem = useCallback(
    async (item: WeekItem) => {
      patchItems((items) => items.filter((i) => i.id !== item.id));
      const ok = await write(async () => {
        const removed = check(await supabase.from('week_items').delete().eq('id', item.id).is('trip_at', null).select('id'));
        // Someone else just finished the trip: show the item in it again.
        if (!removed.length) void refresh();
        return removed.length > 0;
      });
      if (ok) toast('Removed from this list only');
    },
    [patchItems, write, refresh, toast],
  );

  const addStore = useCallback(
    async (name: string): Promise<Store | null> => {
      const trimmed = name.trim();
      if (dataRef.current.stores.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
        toast('This store already exists');
        return null;
      }
      return write(async () => {
        const store = check(
          await supabase.from('stores').insert({ family_id: familyId, name: trimmed }).select(STORE_COLUMNS).single(),
        ) as Store;
        patch((d) => ({ ...d, stores: byName(upsertById(d.stores, store)) }));
        return store;
      });
    },
    [familyId, patch, write, toast],
  );

  const deleteStore = useCallback(
    async (s: Store) => {
      const ok = await write(async () => {
        check(await supabase.from('stores').delete().eq('id', s.id));
        patch((d) => ({ ...d, stores: d.stores.filter((x) => x.id !== s.id) }));
        return true;
      });
      if (ok) toast('Store deleted');
    },
    [patch, write, toast],
  );

  const addProduct = useCallback(
    async (name: string, storeId: string, category: string, amount: Amount) => {
      const ok = await write(async () => {
        const product = check(
          await supabase
            .from('products')
            .insert({ family_id: familyId, store_id: storeId, name: name.trim(), category, ...amount })
            .select(PRODUCT_COLUMNS)
            .single(),
        ) as Product;
        patch((d) => ({ ...d, products: byName(upsertById(d.products, product)) }));
        return true;
      });
      return !!ok;
    },
    [familyId, patch, write],
  );

  const updateProduct = useCallback(
    async (p: Product, name: string, storeId: string, category: string, amount: Amount) => {
      const now = weekStart();
      const upcoming = dataRef.current.weeks.filter((w) => w.week_start >= now).map((w) => w.id);
      const product = { ...p, name: name.trim(), store_id: storeId, category, ...amount };
      const store_name = dataRef.current.stores.find((s) => s.id === storeId)!.name;
      const copy = { name: product.name, store_name, category };
      // A new usual amount also goes to items not bought yet, unless their amount was changed for that list.
      const newAmount = !sameAmount(p, amount);
      const takesAmount = (i: WeekItem) => newAmount && !i.done && sameAmount(i, p);
      const ok = await write(async () => {
        check(
          await supabase
            .from('products')
            .update({ name: product.name, store_id: storeId, category, ...amount })
            .eq('id', p.id),
        );
        // Past weeks and finished trips keep the item as it was bought.
        if (upcoming.length)
          check(
            await supabase.from('week_items').update(copy).eq('product_id', p.id).in('week_id', upcoming).is('trip_at', null),
          );
        if (upcoming.length && newAmount) {
          const open = supabase
            .from('week_items')
            .update(amount)
            .eq('product_id', p.id)
            .in('week_id', upcoming)
            .is('trip_at', null)
            .eq('done', false)
            .eq('unit', p.unit);
          check(await (p.qty === null ? open.is('qty', null) : open.eq('qty', p.qty)));
        }
        patch((d) => ({
          ...d,
          products: byName(upsertById(d.products, product)),
          weeks: d.weeks.map((w) =>
            upcoming.includes(w.id)
              ? {
                  ...w,
                  week_items: w.week_items.map((i) =>
                    i.product_id === p.id && !i.trip_at ? { ...i, ...copy, ...(takesAmount(i) ? amount : {}) } : i,
                  ),
                }
              : w,
          ),
        }));
        return true;
      });
      return !!ok;
    },
    [patch, write],
  );

  const addCategory = useCallback(
    async (name: string) =>
      write(async () => {
        const category = check(
          await supabase.from('categories').insert({ family_id: familyId, name: name.trim() }).select('id, name').single(),
        ) as Category;
        patch((d) => ({ ...d, categories: byName(upsertById(d.categories, category)) }));
        return category;
      }),
    [familyId, patch, write],
  );

  // Mirrors what the database functions do to every place a category name is used.
  const replaceCategory = useCallback(
    (d: FamilyData, from: string, to: string): FamilyData => ({
      ...d,
      products: d.products.map((p) => (p.category === from ? { ...p, category: to } : p)),
      weeks: d.weeks.map((w) => ({
        ...w,
        week_items: w.week_items.map((i) => (i.category === from ? { ...i, category: to } : i)),
      })),
    }),
    [],
  );

  const renameCategory = useCallback(
    async (c: Category, name: string) => {
      const next = name.trim();
      const ok = await write(async () => {
        check(await supabase.rpc('rename_category', { category_id: c.id, new_name: next }));
        patch((d) => ({
          ...replaceCategory(d, c.name, next),
          categories: byName(d.categories.map((x) => (x.id === c.id ? { ...x, name: next } : x))),
          stores: d.stores.map((s) => ({ ...s, category_order: s.category_order.map((n) => (n === c.name ? next : n)) })),
        }));
        return true;
      });
      return !!ok;
    },
    [patch, write, replaceCategory],
  );

  const deleteCategory = useCallback(
    async (c: Category) => {
      const ok = await write(async () => {
        check(await supabase.rpc('delete_category', { category_id: c.id }));
        patch((d) => ({
          ...replaceCategory(d, c.name, OTHER),
          categories: d.categories.filter((x) => x.id !== c.id),
          stores: d.stores.map((s) => ({ ...s, category_order: s.category_order.filter((n) => n !== c.name) })),
        }));
        return true;
      });
      if (ok) toast('Category deleted');
    },
    [patch, write, replaceCategory, toast],
  );

  const saveCategoryOrder = useCallback(
    async (s: Store, order: string[]) => {
      const ok = await write(async () => {
        check(await supabase.from('stores').update({ category_order: order }).eq('id', s.id));
        patch((d) => ({ ...d, stores: d.stores.map((x) => (x.id === s.id ? { ...x, category_order: order } : x)) }));
        return true;
      });
      return !!ok;
    },
    [patch, write],
  );

  const deleteProduct = useCallback(
    async (p: Product) => {
      const now = weekStart();
      const upcoming = dataRef.current.weeks.filter((w) => w.week_start >= now).map((w) => w.id);
      const ok = await write(async () => {
        // Past weeks and finished trips keep their copy of the item; only current and planned lists lose it.
        if (upcoming.length)
          check(
            await supabase.from('week_items').delete().eq('product_id', p.id).in('week_id', upcoming).is('trip_at', null),
          );
        check(await supabase.from('products').delete().eq('id', p.id));
        patch((d) => ({
          ...d,
          products: d.products.filter((x) => x.id !== p.id),
          weeks: d.weeks.map((w) => ({
            ...w,
            week_items: w.week_items
              .filter((i) => i.product_id !== p.id || i.trip_at || !upcoming.includes(w.id))
              .map((i) => (i.product_id === p.id ? { ...i, product_id: null } : i)),
          })),
        }));
        return true;
      });
      if (ok) toast('Product deleted');
    },
    [patch, write, toast],
  );

  const addStarterGroceries = useCallback(async () => {
    const ok = await write(async () => {
      const have = dataRef.current.stores;
      const missing = STARTER_GROCERIES.filter((g) => !have.some((s) => s.name.toLowerCase() === g.store.toLowerCase()));
      const created = missing.length
        ? (check(
            await supabase
              .from('stores')
              .insert(missing.map((g) => ({ family_id: familyId, name: g.store })))
              .select(STORE_COLUMNS),
          ) as Store[])
        : [];
      const stores = [...have, ...created];
      const rows = STARTER_GROCERIES.flatMap((g) => {
        const store = stores.find((s) => s.name.toLowerCase() === g.store.toLowerCase())!;
        return g.items.map(([name, category]) => ({ family_id: familyId, store_id: store.id, name, category }));
      });
      const products = check(
        await supabase.from('products').insert(rows).select(PRODUCT_COLUMNS),
      ) as Product[];
      patch((d) => ({
        ...d,
        stores: byName(created.reduce(upsertById, d.stores)),
        products: byName(products.reduce(upsertById, d.products)),
      }));
      return true;
    });
    if (ok) toast('Starter groceries added');
  }, [familyId, patch, write, toast]);

  const createInvite = useCallback(
    async (email: string) =>
      write(async () => {
        const old = dataRef.current.invites.filter((i) => i.email === email);
        const valid = old.find((i) => new Date(i.expires_at) > new Date());
        if (valid) return valid;
        if (old.length) check(await supabase.from('invites').delete().in('id', old.map((i) => i.id)));
        const invite = check(
          await supabase
            .from('invites')
            .insert({ family_id: familyId, email, invited_by: userId })
            .select('id, email, token, expires_at')
            .single(),
        ) as Invite;
        patch((d) => ({ ...d, invites: [...d.invites.filter((i) => i.email !== email), invite] }));
        return invite;
      }),
    [familyId, userId, patch, write],
  );

  const deleteInvite = useCallback(
    async (i: Invite) => {
      const ok = await write(async () => {
        check(await supabase.from('invites').delete().eq('id', i.id));
        patch((d) => ({ ...d, invites: d.invites.filter((x) => x.id !== i.id) }));
        return true;
      });
      if (ok) toast('Invitation cancelled');
    },
    [patch, write, toast],
  );

  const removeMember = useCallback(
    async (m: Member) => {
      const ok = await write(async () => {
        check(await supabase.from('family_members').delete().eq('family_id', familyId!).eq('user_id', m.user_id));
        patch((d) => ({ ...d, members: d.members.filter((x) => x.user_id !== m.user_id) }));
        return true;
      });
      if (!ok) return;
      if (m.user_id === userId) await reloadFamilies();
      toast(m.user_id === userId ? 'You left the family' : 'Member removed');
    },
    [familyId, userId, patch, write, reloadFamilies, toast],
  );

  const dismissNotice = useCallback(() => setNotice(''), []);
  const retry = useCallback(async () => {
    await reloadFamilies();
    await refresh();
  }, [reloadFamilies, refresh]);

  const value = useMemo<DataState>(
    () => ({
      ...data, userId, loading, loadError, notice, dismissNotice, families, family, switchFamily, renameFamily, refresh: retry, date,
      setDate, week, addToWeek, copyPreviousWeek, toggleItem, removeItem, finishTrip, reopenTrip, setAmount, addProduct, updateProduct, deleteProduct,
      addCategory, renameCategory, deleteCategory, saveCategoryOrder, addStarterGroceries, addStore, deleteStore, createInvite, deleteInvite, removeMember,
    }),
    [
      data, userId, loading, loadError, notice, dismissNotice, families, family, switchFamily, renameFamily, retry, date, week,
      addToWeek, copyPreviousWeek, toggleItem, removeItem, finishTrip, reopenTrip, setAmount, addProduct, updateProduct, deleteProduct, addCategory,
      renameCategory, deleteCategory, saveCategoryOrder, addStarterGroceries, addStore,
      deleteStore, createInvite, deleteInvite, removeMember,
    ],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const v = useContext(DataContext);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}
