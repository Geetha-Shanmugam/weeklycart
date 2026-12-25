import { useState } from 'react';
import { Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { useFeedback } from '../../components/Feedback';
import { Button, Chips, Field, Notice, Page, PageHead, Panel, Sheet, SmallButton } from '../../components/ui';
import { CATEGORIES, colors } from '../../config';
import { useAuth } from '../../context/AuthProvider';
import { useData } from '../../context/DataProvider';
import { inviteMessage } from '../../lib/invites';
import { allCategories } from '../../lib/categories';
import type { Category, Family, Invite, Member, Store } from '../../lib/types';

const countLabel = (n: number) => `${n} ${n === 1 ? 'product' : 'products'}`;

export default function FamilyScreen() {
  const { session, signOut } = useAuth();
  const { toast, confirm } = useFeedback();
  const {
    userId, family, families, switchFamily, members, invites, stores, products, createInvite, deleteInvite, removeMember,
    deleteStore, categories, deleteCategory,
  } = useData();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [addingStore, setAddingStore] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [categoryForm, setCategoryForm] = useState<Category | 'new' | null>(null);
  if (!family) return null;

  async function invite() {
    setError('');
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setError('Enter a valid email address.');
    if (e === session?.user.email?.toLowerCase()) return setError('That is your own email address.');
    setBusy(true);
    const created = await createInvite(e);
    setBusy(false);
    if (!created) return;
    setEmail('');
    toast('Invitation ready. Share the link below.');
  }

  async function shareLink(i: Invite) {
    const message = inviteMessage(family!.title, i.email, i.token);
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(message);
        toast('Invitation copied');
      } else await Share.share({ message });
    } catch {
      toast('Could not copy the invitation');
    }
  }

  const whatsApp = (i: Invite) =>
    Linking.openURL(`https://wa.me/?text=${encodeURIComponent(inviteMessage(family!.title, i.email, i.token))}`).catch(() =>
      toast('Could not open WhatsApp'),
    );

  async function remove(m: Member) {
    const me = m.user_id === userId;
    const ok = await confirm({
      title: me ? `Leave ${family!.title}?` : `Remove ${m.display_name}?`,
      message: me
        ? 'You will no longer see this family’s lists. You need a new invitation to come back.'
        : 'They will no longer see or change this family’s lists.',
      action: me ? 'Leave family' : 'Remove',
    });
    if (ok) await removeMember(m);
  }

  async function removeStore(s: Store) {
    const count = products.filter((p) => p.store_id === s.id).length;
    if (count) return toast(`Delete the ${countLabel(count)} in ${s.name} first`);
    if (await confirm({ title: `Delete ${s.name}?`, message: 'Past shopping history is kept.', action: 'Delete' }))
      await deleteStore(s);
  }

  async function removeCategory(c: Category) {
    const ok = await confirm({
      title: `Delete ${c.name}?`,
      message: 'Items in this category move to "Other". No items are deleted.',
      action: 'Delete',
    });
    if (ok) await deleteCategory(c);
  }

  return (
    <Page>
      <PageHead title="Family & settings" subtitle="Manage your shopping space and family access." />

      {families.length > 1 && (
        <Panel>
          <Text style={styles.title}>Your lists</Text>
          <Text style={[styles.muted, { marginBottom: 10 }]}>Choose which one you want to open.</Text>
          <Chips wrap options={families.map((f) => ({ value: f.id, label: f.personal ? `${f.title} (only you)` : f.title }))} value={family.id} onChange={switchFamily} />
        </Panel>
      )}

      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text style={[styles.title, { flex: 1 }]}>{family.personal ? family.title : `Members of ${family.title}`}</Text>
          {family.role === 'owner' && (
            <SmallButton title="Rename" label={family.personal ? 'Rename list' : 'Rename family'} onPress={() => setRenaming(true)} />
          )}
        </View>
        {family.personal ? (
          <Text style={styles.muted}>This is your private list. Nobody else can see it.</Text>
        ) : (
          members.map((m) => (
            <View key={m.user_id} style={styles.row}>
              <Text style={styles.rowText}>
                {m.display_name}
                {m.user_id === userId ? ' (you)' : ''} <Text style={styles.muted}>· {m.role === 'owner' ? 'Owner' : 'Member'}</Text>
              </Text>
              {m.user_id === userId
                ? family.role === 'member' && <SmallButton title="Leave" danger onPress={() => void remove(m)} />
                : family.role === 'owner' && (
                    <SmallButton title="Remove" label={`Remove ${m.display_name}`} danger onPress={() => void remove(m)} />
                  )}
            </View>
          ))
        )}
      </Panel>

      {/* Someone whose only list is private can still invite: the list then becomes shared. */}
      {(!family.personal || families.length === 1) && (
        <Panel>
          <Text style={styles.title}>Invite your family</Text>
          <Text style={[styles.muted, { marginBottom: 12 }]}>
            Enter their email, then send them the link yourself. It works only for that email address, for 14 days.
          </Text>
          <Notice kind="error" text={error} />
          <Field
            label="Family member email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            placeholder="name@example.com"
            onSubmitEditing={() => void invite()}
          />
          <Button title="Create invitation" onPress={() => void invite()} loading={busy} />
          {invites.map((i) => {
            const expired = new Date(i.expires_at) <= new Date();
            return (
              <View key={i.id} style={[styles.row, { flexWrap: 'wrap', marginTop: 6 }]}>
                <Text style={[styles.rowText, { minWidth: 160 }]}>
                  {i.email} <Text style={styles.muted}>· {expired ? 'Expired' : 'Waiting to join'}</Text>
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {!expired && (
                    <>
                      <SmallButton title="WhatsApp" label={`Send ${i.email} the link on WhatsApp`} onPress={() => void whatsApp(i)} />
                      <SmallButton
                        title={Platform.OS === 'web' ? 'Copy' : 'Share'}
                        label={`Copy the invitation for ${i.email}`}
                        onPress={() => void shareLink(i)}
                      />
                    </>
                  )}
                  <SmallButton title="✕" label={`Cancel the invitation for ${i.email}`} danger onPress={() => void deleteInvite(i)} />
                </View>
              </View>
            );
          })}
        </Panel>
      )}

      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.title}>My grocery stores</Text>
          <SmallButton title="＋ Add store" onPress={() => setAddingStore(true)} />
        </View>
        {stores.map((s) => (
          <View key={s.id} style={styles.row}>
            <Text style={styles.rowText}>
              {s.name} <Text style={styles.muted}>· {countLabel(products.filter((p) => p.store_id === s.id).length)}</Text>
            </Text>
            <SmallButton title="Delete" label={`Delete store ${s.name}`} danger onPress={() => void removeStore(s)} />
          </View>
        ))}
        {!stores.length && <Text style={styles.muted}>No stores yet.</Text>}
      </Panel>

      <Panel>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={styles.title}>My categories</Text>
          <SmallButton title="＋ Add category" onPress={() => setCategoryForm('new')} />
        </View>
        {categories.map((c) => (
          <View key={c.id} style={styles.row}>
            <Text style={styles.rowText}>
              {c.name}{' '}
              <Text style={styles.muted}>· {countLabel(products.filter((p) => p.category === c.name).length)}</Text>
            </Text>
            <SmallButton title="Rename" label={`Rename category ${c.name}`} onPress={() => setCategoryForm(c)} />
            <SmallButton title="Delete" label={`Delete category ${c.name}`} danger onPress={() => void removeCategory(c)} />
          </View>
        ))}
        <Text style={[styles.muted, { marginTop: 10 }]}>Always available: {CATEGORIES.join(', ')}</Text>
      </Panel>

      <Panel>
        <Text style={styles.title}>Account</Text>
        <Text style={[styles.muted, { marginBottom: 12 }]}>{session?.user.email}</Text>
        <Button title="Sign out" variant="danger" onPress={() => void signOut()} />
      </Panel>

      {renaming && <RenameFamily family={family} onClose={() => setRenaming(false)} />}
      {addingStore && <AddStore onClose={() => setAddingStore(false)} />}
      {categoryForm && (
        <CategoryForm category={categoryForm === 'new' ? undefined : categoryForm} onClose={() => setCategoryForm(null)} />
      )}
    </Page>
  );
}

function RenameFamily({ family, onClose }: { family: Family; onClose: () => void }) {
  const { renameFamily } = useData();
  const { toast } = useFeedback();
  const [name, setName] = useState(family.title);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!name.trim()) return;
    setError('');
    setBusy(true);
    const ok = await renameFamily(name);
    setBusy(false);
    if (!ok) return setError('Could not save the name. Please try again.');
    toast('Name saved');
    onClose();
  }

  return (
    <Sheet title={family.personal ? 'Rename your private list' : 'Rename your family'} onClose={onClose}>
      <Notice kind="error" text={error} />
      <Field
        label={family.personal ? 'List name' : 'Family name'}
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        maxLength={40}
        autoFocus
        onSubmitEditing={() => void save()}
      />
      <Button title="Save name" onPress={() => void save()} loading={busy} disabled={!name.trim()} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

function AddStore({ onClose }: { onClose: () => void }) {
  const { stores, addStore } = useData();
  const { toast } = useFeedback();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setError('');
    const n = name.trim().toLowerCase();
    if (!n) return;
    if (stores.some((s) => s.name.toLowerCase() === n)) return setError('This store already exists.');
    setBusy(true);
    const store = await addStore(name);
    setBusy(false);
    if (!store) return setError('Could not add the store. Please try again.');
    toast('Store added');
    onClose();
  }

  return (
    <Sheet title="Add a grocery store" onClose={onClose}>
      <Notice kind="error" text={error} />
      <Field
        label="Store name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        placeholder="e.g. Walmart"
        autoFocus
        onSubmitEditing={() => void save()}
      />
      <Button title="Add store" onPress={() => void save()} loading={busy} disabled={!name.trim()} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

// Adds a category, or renames `category`.
function CategoryForm({ category, onClose }: { category?: Category; onClose: () => void }) {
  const { categories, addCategory, renameCategory } = useData();
  const { toast } = useFeedback();
  const [name, setName] = useState(category?.name ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    setError('');
    const n = name.trim();
    if (!n) return;
    const others = allCategories(categories.filter((c) => c.id !== category?.id));
    if (others.some((c) => c.toLowerCase() === n.toLowerCase())) return setError('This category already exists.');
    setBusy(true);
    const ok = category ? await renameCategory(category, n) : await addCategory(n);
    setBusy(false);
    if (!ok) return setError('Could not save the category. Please try again.');
    toast(category ? 'Category renamed' : 'Category added');
    onClose();
  }

  return (
    <Sheet title={category ? `Rename ${category.name}` : 'Add a category'} onClose={onClose}>
      <Notice kind="error" text={error} />
      <Field
        label="Category name"
        value={name}
        onChangeText={setName}
        autoCapitalize="sentences"
        maxLength={40}
        placeholder="e.g. Snacks"
        autoFocus
        onSubmitEditing={() => void save()}
      />
      <Button title="Save category" onPress={() => void save()} loading={busy} disabled={!name.trim()} />
      <View style={{ height: 6 }} />
      <Button title="Cancel" variant="light" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: '700', color: colors.text },
  muted: { color: colors.muted, fontSize: 12, marginTop: 4, fontWeight: '400' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#edf0e9',
  },
  rowText: { flex: 1, fontSize: 14, color: colors.text },
});
