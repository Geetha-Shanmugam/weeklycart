// `title` is the name to show: a family still on the default name is called after its owner.
// `personal` marks someone's private list, which only they can see.
export type Family = { id: string; name: string; title: string; personal: boolean; role: 'owner' | 'member' };
export type Store = { id: string; name: string; category_order: string[] };
export type Category = { id: string; name: string };
export type Product = { id: string; store_id: string; name: string; category: string };
export type WeekItem = {
  id: string;
  week_id: string;
  product_id: string | null;
  name: string;
  store_name: string;
  category: string;
  done: boolean;
  trip_at: string | null; // set once the item belongs to a finished trip
  created_at: string;
};
export type Week = { id: string; week_start: string; week_items: WeekItem[] };
export type Member = { user_id: string; role: 'owner' | 'member'; display_name: string };
export type Invite = { id: string; email: string; token: string; expires_at: string };
