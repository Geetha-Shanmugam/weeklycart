// The app name lives here only. To rename the app, change APP_NAME / the two
// name fields in app.json. Nothing else in the code hard-codes the name.
export const APP_NAME = 'WeeklyCart';
export const APP_TAGLINE = 'A little planning. A smoother shop.';
export const DEFAULT_FAMILY_NAME = 'Our Family';

export const colors = {
  bg: '#f7f7f2',
  card: '#ffffff',
  border: '#e5eae1',
  text: '#243128',
  muted: '#879187',
  green: '#4b8055',
  greenDark: '#3d6b46',
  greenSoft: '#edf3e9',
  danger: '#a54c3e',
  dangerSoft: '#fff0ed',
};

// First day of a shopping week: 0 = Sunday, 1 = Monday, ... 6 = Saturday.
export const WEEK_STARTS_ON = 0;

export const CATEGORIES = ['Produce', 'Dairy', 'Meat', 'Pantry', 'Grains', 'Pulses', 'Spices', 'Other'];

// Offered as a one-tap start to a family with an empty catalogue.
export const STARTER_GROCERIES: { store: string; items: [name: string, category: string][] }[] = [
  {
    store: 'Food Basics',
    items: [
      ['Milk', 'Dairy'],
      ['Eggs', 'Dairy'],
      ['Chicken breast', 'Meat'],
      ['Greek yogurt', 'Dairy'],
      ['Blueberries', 'Produce'],
      ['Spinach', 'Produce'],
      ['Oats', 'Pantry'],
    ],
  },
  {
    store: 'Ambal',
    items: [
      ['Toor dal', 'Pulses'],
      ['Idli rice', 'Grains'],
      ['Tamarind', 'Pantry'],
      ['Curry leaves', 'Produce'],
      ['Turmeric powder', 'Spices'],
    ],
  },
];
