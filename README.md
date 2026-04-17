# Pravas — Vahan Module (Phase 0)

Foundation scaffold for the Pravas coordination system. Phase 0 ships:

- Supabase schema (tenants, profiles, roles, delegations, Vahan tables, audit log)
- RLS policies enforcing the three-tier role model at the database level
- React + Vite + Tailwind app shell
- Magic-link authentication
- Role-switcher (users with multiple roles explicitly pick a hat each session)
- Dashboard stubs for Tenant Admin, Mukhya Prabandhak, Vahan Prabandhak, and the other 4 departments

The schema anticipates Phase 1+ (vendor form tokens, multi-vehicle submissions, audit log). Those features aren't wired into the UI yet.

---

## 1. Prerequisites

- Node.js 18 or newer
- A Supabase project (free tier is fine). Create one at <https://supabase.com>.

## 2. Install

```bash
npm install
```

## 3. Supabase setup

### 3a. Run the schema

Open your Supabase project → **SQL Editor** → paste the contents of `supabase/migrations/001_initial_schema.sql` → run.

This creates all tables, enums, RLS policies, helper functions, triggers, and seeds the default **BJP Gujarat** tenant.

### 3b. Configure email auth

In your Supabase project → **Authentication** → **Providers** → **Email**:

- Enable "Email" provider (it's on by default)
- For magic-link sign-in, make sure "Enable email confirmations" is **ON**
- Under **URL Configuration**, set **Site URL** to `http://localhost:5173` for local dev (add your production URL later)

### 3c. Copy credentials into `.env.local`

```bash
cp .env.example .env.local
```

Fill in the values from **Project Settings → API**:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

## 4. Provision your first user

The app requires: an `auth.users` row (Supabase Auth) + a `public.profiles` row (linked to a tenant) + at least one `public.user_roles` row.

### 4a. Create the user

Easiest path: in Supabase dashboard → **Authentication → Users → Add user → Send invitation**. Enter the email. The user will receive an email with a link.

Alternatively, they can just go to `/login` in the app and request a magic link.

### 4b. Wire up the profile + roles

After the user exists in `auth.users`, run this in the SQL Editor (replace the email and choose roles):

```sql
-- Step 1: look up the tenant id
select id from public.tenants where slug = 'bjp-gujarat';
-- copy the uuid

-- Step 2: look up the user id
select id, email from auth.users where email = 'you@example.com';
-- copy the uuid

-- Step 3: create their profile
insert into public.profiles (id, tenant_id, full_name, mobile)
values (
  'USER-UUID-HERE',
  'TENANT-UUID-HERE',
  'Your Name',
  '+91xxxxxxxxxx'
);

-- Step 4: grant roles. Pick any combination.

-- Tenant admin:
insert into public.user_roles (user_id, tenant_id, role, department)
values ('USER-UUID-HERE', 'TENANT-UUID-HERE', 'tenant_admin', null);

-- Mukhya Prabandhak (cross-department oversight):
insert into public.user_roles (user_id, tenant_id, role, department)
values ('USER-UUID-HERE', 'TENANT-UUID-HERE', 'mukhya_prabandhak', null);

-- Vahan Prabandhak (department operations):
insert into public.user_roles (user_id, tenant_id, role, department)
values ('USER-UUID-HERE', 'TENANT-UUID-HERE', 'department_prabandhak', 'vahan');
```

To test the role-switcher end-to-end, grant the same user **multiple roles** (e.g., both Mukhya Prabandhak and Vahan Prabandhak). On sign-in, the app will show the role picker.

## 5. Run

```bash
npm run dev
```

Open <http://localhost:5173>.

---

## Project structure

```
pravas-vahan/
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql   ← schema + RLS + seed
├── src/
│   ├── main.jsx
│   ├── App.jsx                      ← routes & provider tree
│   ├── index.css                    ← Tailwind + component classes
│   ├── lib/
│   │   ├── supabase.js              ← Supabase client singleton
│   │   ├── roles.js                 ← role labels, keys, path helpers
│   │   └── tenant.js                ← branding → CSS vars
│   ├── contexts/
│   │   ├── AuthContext.jsx          ← session + profile + tenant + roles
│   │   └── ActiveRoleContext.jsx    ← which hat the user is wearing
│   ├── components/
│   │   ├── Layout.jsx               ← top bar with role switcher
│   │   ├── ProtectedRoute.jsx       ← auth + role gating
│   │   ├── PageHeader.jsx
│   │   └── LoadingScreen.jsx
│   └── pages/
│       ├── Login.jsx                ← magic-link sign-in
│       ├── SelectRole.jsx           ← role picker
│       ├── NoProfile.jsx            ← provisioning error state
│       ├── NotFound.jsx
│       ├── TenantAdminDashboard.jsx
│       ├── MukhyaDashboard.jsx
│       ├── VahanDashboard.jsx
│       └── DepartmentPlaceholder.jsx
```

## The role model at a glance

| Tier | Role | Can write to department tables? |
|---|---|---|
| 1 | `tenant_admin` | No (configuration only) |
| 2 | `mukhya_prabandhak` | **No** — enforced at RLS layer |
| 3 | `department_prabandhak` (per dept) | Yes, for their department |

Mukhya is strictly non-operational. A user who is *both* Mukhya and Vahan Prabandhak must explicitly switch to the Vahan hat to make operational changes. The UI enforces this visually; the database enforces it policy-wise. The audit log will eventually capture "who did what, **as whom**".

## Multi-tenant branding

Each tenant has a `branding_config` JSONB column:

```json
{
  "displayName": "BJP Gujarat",
  "shortName": "BJP",
  "primaryColor": "#1F5F9E",
  "accentSoft": "#e8f1fa",
  "logoUrl": null
}
```

`lib/tenant.js` reads this at auth time and sets CSS variables (`--accent`, `--accent-soft`). To rebrand for a new party, insert a new `tenants` row; no code deploy required.

## What's next (Phase 1)

1. Create Vahan request form (vehicles needed, pickup datetime, pickup address, Neta info)
2. Vendor form token generation + copy-link UX
3. Public vendor form (token-validated, multi-vehicle submission)
4. Request confirmation flow
5. Dispatch markers (manual "sent to Neta" / "driver notified")
6. Audit log role-context capture via RPC wrappers

See `pravas-system-plan.md` for the full phase plan.
