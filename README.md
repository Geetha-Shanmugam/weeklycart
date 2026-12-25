# WeeklyCart

A shared weekly grocery list for families. One codebase (Expo / React Native + TypeScript) that runs on the web, iPhone and Android. Backend: Supabase (Postgres, Auth, Realtime).

The app name is defined in one place: `src/config.ts` (plus `name` in `app.json`).

## Status

- [x] Project setup, theme, shared components
- [x] Database schema with family-level security (`supabase/migrations/0001_init.sql`)
- [x] Sign up, sign in, Google sign-in, forgot / reset password, sign out
- [x] Weekly list, groceries, stores and history, synced live between family members
- [x] Family categories, and a category (aisle) order for each store
- [x] A private list for everyone who shares a family
- [x] Family invites by link (copy or WhatsApp), members, leaving and removing
- [ ] Invites sent by email automatically, guest mode
- [ ] Landing page, feedback button, usage tracking
- [ ] iPhone and Android builds (needs Apple / Google developer accounts)

## One-time setup

### 1. Create the database tables
Supabase dashboard → **SQL Editor** → **New query** → paste the contents of `supabase/migrations/0001_init.sql` → **Run**. Then do the same with each later file in that folder, in number order.

### 2. Add your keys locally
```
cp .env.example .env
```
Open `.env` and paste your project's **anon / public** key (Supabase → Project Settings → API Keys). Never put the `service_role` key in this project.

### 3. Supabase sign-in settings
Supabase → **Authentication**:
- **URL Configuration** → *Site URL*: your deployed address (for local testing `http://localhost:8081`).
  Add these to *Redirect URLs*: `http://localhost:8081/**`, `weeklycart://**` and your deployed address with `/**`.
- **Sign In / Providers → Email**: leave *Confirm email* on for production. Turn it off only while testing locally if you don't want to click confirmation emails.
- **Sign In / Providers → Google**: see below.

### 4. Google sign-in
1. Google Cloud Console → create a project → **APIs & Services → OAuth consent screen** (External), add your app name and email.
2. **Credentials → Create credentials → OAuth client ID → Web application**.
3. Under *Authorized redirect URIs* add: `https://jqdsjgytfwxyncscqvth.supabase.co/auth/v1/callback`
4. Copy the Client ID and Client Secret into Supabase → Authentication → Providers → Google → enable → Save.

## Run locally
```
npm install
npm run web        # opens the web version
npm run typecheck
```
For a phone: install **Expo Go**, run `npx expo start`, and scan the QR code.

## Before publishing to the app stores
`app.json` uses the placeholder app ID `com.example.familygrocery` for iOS and Android. Replace it with your own ID **before the first store build**; it cannot be changed after publishing.

## Project layout
```
src/app/            screens (Expo Router). (auth) = signed out, (app) = signed in
src/context/        AuthProvider (session, sign in/up, Google, reset, sign out)
                    DataProvider (family data, live sync, every read and write)
src/components/     shared UI
src/lib/supabase.ts Supabase client
src/config.ts       app name, tagline, colours, week start day, starter groceries
supabase/migrations database schema + security rules
```
