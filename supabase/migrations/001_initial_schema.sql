-- =====================================================================
-- Pravas System — Initial Schema (Phase 0)
-- =====================================================================
-- This migration sets up:
--   1. Enums for roles, departments, statuses
--   2. Core tables: tenants, profiles, user_roles, delegations
--   3. Vahan-module tables (stubbed for Phase 1/2 features)
--   4. Audit log
--   5. Helper functions for RLS
--   6. Row-Level Security policies
--
-- Run this in the Supabase SQL editor, or via `supabase db push`.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. ENUMS
-- ---------------------------------------------------------------------

create type user_role as enum (
  'tenant_admin',
  'mukhya_prabandhak',
  'department_prabandhak'
);

create type department as enum (
  'pravas',
  'vahan',
  'aviation',
  'hotel',
  'protocol'
);

create type actor_type as enum (
  'user',
  'vendor_token',
  'system'
);

create type vahan_request_status as enum (
  'draft',
  'sent_to_vendor',
  'vendor_submitted',
  'confirmed_by_incharge',
  'details_sent_to_neta',
  'driver_notified',
  'trip_started',
  'trip_completed',
  'cancelled'
);

create type pravas_request_status as enum (
  'draft',
  'active',
  'completed',
  'cancelled'
);


-- ---------------------------------------------------------------------
-- 2. CORE TABLES
-- ---------------------------------------------------------------------

-- Tenants: each tenant is a party/organization. Branding is per-tenant.
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,            -- e.g. 'bjp-gujarat'
  branding_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Profiles extend auth.users. One row per authenticated user.
-- A user belongs to exactly one tenant in this model.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  full_name text not null,
  mobile text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- User roles: a user can hold multiple roles (multiple rows).
-- Tenant-scoped roles (tenant_admin, mukhya_prabandhak) have department = NULL.
-- Department-scoped role (department_prabandhak) must specify department.
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role user_role not null,
  department department,
  created_at timestamptz not null default now(),

  -- Enforce the department-nullability contract at the DB level
  constraint user_roles_department_matches_role check (
    (role in ('tenant_admin', 'mukhya_prabandhak') and department is null)
    or
    (role = 'department_prabandhak' and department is not null)
  ),

  -- Prevent duplicate role rows
  constraint user_roles_unique unique (user_id, tenant_id, role, department)
);

create index user_roles_user_tenant_idx on public.user_roles (user_id, tenant_id);

-- Delegations: Mukhya Prabandhak can hand off a department to another user
-- for a time-bounded period. Active delegations grant department_prabandhak
-- rights during the validity window.
create table public.delegations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  delegator_user_id uuid not null references public.profiles(id) on delete restrict,
  delegate_user_id uuid not null references public.profiles(id) on delete restrict,
  department department not null,
  valid_from timestamptz not null default now(),
  valid_until timestamptz not null,
  reason text,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),

  constraint delegations_valid_window check (valid_until > valid_from),
  constraint delegations_different_users check (delegator_user_id <> delegate_user_id)
);

create index delegations_delegate_active_idx
  on public.delegations (delegate_user_id, tenant_id, department)
  where revoked_at is null;


-- ---------------------------------------------------------------------
-- 3. PRAVAS (placeholder — to be fleshed out when Pravas module is built)
-- ---------------------------------------------------------------------

create table public.pravas_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  neta_name text not null,
  neta_mobile text,
  start_date date not null,
  start_location text not null,
  duration_days integer,
  is_vip boolean not null default false,
  status pravas_request_status not null default 'draft',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pravas_requests_tenant_idx on public.pravas_requests (tenant_id);


-- ---------------------------------------------------------------------
-- 4. VAHAN MODULE
-- ---------------------------------------------------------------------

-- The top-level Vahan request — a booking need created by the Vahan Prabandhak.
create table public.vahan_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  pravas_id uuid references public.pravas_requests(id) on delete set null,  -- nullable; for future Pravas linkage
  pickup_datetime timestamptz not null,
  pickup_address text not null,
  neta_name text,
  neta_mobile text,
  notes text,
  status vahan_request_status not null default 'draft',
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index vahan_requests_tenant_idx on public.vahan_requests (tenant_id);
create index vahan_requests_status_idx on public.vahan_requests (tenant_id, status);

-- What's needed: e.g., "1 Fortuner, 4 Innova"
create table public.vahan_request_items (
  id uuid primary key default gen_random_uuid(),
  vahan_request_id uuid not null references public.vahan_requests(id) on delete cascade,
  vehicle_category text not null,       -- 'Fortuner' | 'Innova' | 'Swift' | ... free-text for flexibility
  quantity integer not null check (quantity > 0),
  notes text,
  created_at timestamptz not null default now()
);

create index vahan_request_items_request_idx on public.vahan_request_items (vahan_request_id);

-- Tokenized public link given to the vendor. One per vahan_request (for now).
create table public.vendor_form_tokens (
  id uuid primary key default gen_random_uuid(),
  vahan_request_id uuid not null references public.vahan_requests(id) on delete cascade,
  token text not null unique,           -- random, unguessable; generated server-side
  expires_at timestamptz not null,
  used_at timestamptz,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index vendor_form_tokens_vahan_request_idx on public.vendor_form_tokens (vahan_request_id);

-- Vehicles submitted by the vendor via the form.
create table public.vahan_vehicles (
  id uuid primary key default gen_random_uuid(),
  vahan_request_id uuid not null references public.vahan_requests(id) on delete cascade,
  registration_no text not null,
  vehicle_type text not null,
  driver_name text not null,
  driver_mobile text not null,
  submitted_via_token_id uuid references public.vendor_form_tokens(id),
  submitted_at timestamptz not null default now()
);

create index vahan_vehicles_request_idx on public.vahan_vehicles (vahan_request_id);


-- ---------------------------------------------------------------------
-- 5. AUDIT LOG
-- ---------------------------------------------------------------------

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  actor_user_id uuid references public.profiles(id),
  actor_role user_role,                 -- which hat the user was wearing (populated by app layer)
  actor_department department,          -- department hat they were wearing, if applicable
  actor_type actor_type not null default 'user',
  entity_type text not null,            -- 'vahan_request', 'vehicle', 'delegation', ...
  entity_id uuid,
  action text not null,                 -- 'create', 'update', 'delete', 'submit', ...
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

create index audit_log_tenant_idx on public.audit_log (tenant_id, created_at desc);
create index audit_log_entity_idx on public.audit_log (entity_type, entity_id);


-- ---------------------------------------------------------------------
-- 6. HELPER FUNCTIONS (used by RLS)
-- ---------------------------------------------------------------------

-- Resolve current user's tenant. Stable within a transaction.
create or replace function public.current_user_tenant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id from public.profiles where id = auth.uid()
$$;

-- Is current user tenant_admin in the given tenant?
create or replace function public.is_tenant_admin(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid()
      and tenant_id = p_tenant
      and role = 'tenant_admin'
  )
$$;

-- Is current user mukhya_prabandhak in the given tenant?
create or replace function public.is_mukhya_prabandhak(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid()
      and tenant_id = p_tenant
      and role = 'mukhya_prabandhak'
  )
$$;

-- Is current user department_prabandhak for the given department?
-- Checks both explicit user_roles AND active delegations.
create or replace function public.is_department_prabandhak(p_tenant uuid, p_department department)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid()
      and tenant_id = p_tenant
      and role = 'department_prabandhak'
      and department = p_department
  ) or exists (
    select 1 from public.delegations
    where delegate_user_id = auth.uid()
      and tenant_id = p_tenant
      and department = p_department
      and revoked_at is null
      and valid_from <= now()
      and valid_until > now()
  )
$$;

-- Convenience: does the current user have ANY operational role in this tenant?
-- (Used for broad read access where Mukhya should also see data.)
create or replace function public.has_any_tenant_role(p_tenant uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and tenant_id = p_tenant
  )
$$;


-- ---------------------------------------------------------------------
-- 7. ENABLE RLS ON ALL TABLES
-- ---------------------------------------------------------------------

alter table public.tenants          enable row level security;
alter table public.profiles         enable row level security;
alter table public.user_roles       enable row level security;
alter table public.delegations      enable row level security;
alter table public.pravas_requests  enable row level security;
alter table public.vahan_requests   enable row level security;
alter table public.vahan_request_items enable row level security;
alter table public.vendor_form_tokens  enable row level security;
alter table public.vahan_vehicles      enable row level security;
alter table public.audit_log        enable row level security;


-- ---------------------------------------------------------------------
-- 8. RLS POLICIES
-- ---------------------------------------------------------------------

-- TENANTS: members can read their tenant; only tenant_admin can update.
create policy tenants_read_own
  on public.tenants for select
  using (id = public.current_user_tenant_id());

create policy tenants_update_by_admin
  on public.tenants for update
  using (id = public.current_user_tenant_id() and public.is_tenant_admin(id))
  with check (id = public.current_user_tenant_id() and public.is_tenant_admin(id));


-- PROFILES: users can read & update own profile; tenant members can read each other.
create policy profiles_read_self_or_tenant_member
  on public.profiles for select
  using (
    id = auth.uid()
    or tenant_id = public.current_user_tenant_id()
  );

create policy profiles_update_self
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

-- Inserts happen server-side via the signup trigger (below) — no anon/user insert policy.


-- USER_ROLES: readable by self, tenant_admin, mukhya; writable by tenant_admin only.
create policy user_roles_read
  on public.user_roles for select
  using (
    user_id = auth.uid()
    or public.is_tenant_admin(tenant_id)
    or public.is_mukhya_prabandhak(tenant_id)
  );

create policy user_roles_write_by_admin
  on public.user_roles for all
  using (public.is_tenant_admin(tenant_id))
  with check (public.is_tenant_admin(tenant_id));


-- DELEGATIONS: readable by tenant members; writable by Mukhya only.
create policy delegations_read
  on public.delegations for select
  using (tenant_id = public.current_user_tenant_id());

create policy delegations_write_by_mukhya
  on public.delegations for all
  using (public.is_mukhya_prabandhak(tenant_id))
  with check (public.is_mukhya_prabandhak(tenant_id));


-- PRAVAS_REQUESTS: read by any tenant member with any role; write by pravas prabandhak only.
create policy pravas_requests_read
  on public.pravas_requests for select
  using (
    tenant_id = public.current_user_tenant_id()
    and public.has_any_tenant_role(tenant_id)
  );

create policy pravas_requests_write
  on public.pravas_requests for all
  using (public.is_department_prabandhak(tenant_id, 'pravas'))
  with check (public.is_department_prabandhak(tenant_id, 'pravas'));


-- VAHAN_REQUESTS: read by tenant members with any role (so Mukhya can oversee);
-- write strictly by Vahan department_prabandhak (or active delegate).
create policy vahan_requests_read
  on public.vahan_requests for select
  using (
    tenant_id = public.current_user_tenant_id()
    and public.has_any_tenant_role(tenant_id)
  );

create policy vahan_requests_write
  on public.vahan_requests for all
  using (public.is_department_prabandhak(tenant_id, 'vahan'))
  with check (public.is_department_prabandhak(tenant_id, 'vahan'));


-- VAHAN_REQUEST_ITEMS: follow parent request's access.
create policy vahan_request_items_read
  on public.vahan_request_items for select
  using (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vahan_request_items.vahan_request_id
        and r.tenant_id = public.current_user_tenant_id()
        and public.has_any_tenant_role(r.tenant_id)
    )
  );

create policy vahan_request_items_write
  on public.vahan_request_items for all
  using (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vahan_request_items.vahan_request_id
        and public.is_department_prabandhak(r.tenant_id, 'vahan')
    )
  )
  with check (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vahan_request_items.vahan_request_id
        and public.is_department_prabandhak(r.tenant_id, 'vahan')
    )
  );


-- VENDOR_FORM_TOKENS: readable by tenant members; writable by Vahan prabandhak.
-- (Vendors don't touch this table directly — token validation goes through an RPC.)
create policy vendor_form_tokens_read
  on public.vendor_form_tokens for select
  using (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vendor_form_tokens.vahan_request_id
        and r.tenant_id = public.current_user_tenant_id()
        and public.has_any_tenant_role(r.tenant_id)
    )
  );

create policy vendor_form_tokens_write
  on public.vendor_form_tokens for all
  using (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vendor_form_tokens.vahan_request_id
        and public.is_department_prabandhak(r.tenant_id, 'vahan')
    )
  )
  with check (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vendor_form_tokens.vahan_request_id
        and public.is_department_prabandhak(r.tenant_id, 'vahan')
    )
  );


-- VAHAN_VEHICLES: readable by tenant members; writable by Vahan prabandhak.
-- (Vendor submissions will go through an RPC that uses SECURITY DEFINER.)
create policy vahan_vehicles_read
  on public.vahan_vehicles for select
  using (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vahan_vehicles.vahan_request_id
        and r.tenant_id = public.current_user_tenant_id()
        and public.has_any_tenant_role(r.tenant_id)
    )
  );

create policy vahan_vehicles_write_by_prabandhak
  on public.vahan_vehicles for all
  using (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vahan_vehicles.vahan_request_id
        and public.is_department_prabandhak(r.tenant_id, 'vahan')
    )
  )
  with check (
    exists (
      select 1 from public.vahan_requests r
      where r.id = vahan_vehicles.vahan_request_id
        and public.is_department_prabandhak(r.tenant_id, 'vahan')
    )
  );


-- AUDIT_LOG: readable by tenant_admin and mukhya; no direct writes (app/triggers only).
create policy audit_log_read
  on public.audit_log for select
  using (
    tenant_id = public.current_user_tenant_id()
    and (
      public.is_tenant_admin(tenant_id)
      or public.is_mukhya_prabandhak(tenant_id)
    )
  );

-- No INSERT/UPDATE/DELETE policies ⇒ writes blocked for normal users.
-- Writes will happen via SECURITY DEFINER functions / triggers in later phases.


-- ---------------------------------------------------------------------
-- 9. SIGNUP TRIGGER — auto-create profile when an auth user is created
-- ---------------------------------------------------------------------
-- This fires when a user is created via Supabase Auth. The tenant_id and
-- full_name should be supplied in raw_user_meta_data during signup.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_full_name text;
begin
  v_tenant_id := (new.raw_user_meta_data->>'tenant_id')::uuid;
  v_full_name := coalesce(new.raw_user_meta_data->>'full_name', new.email);

  if v_tenant_id is null then
    -- If no tenant specified, silently skip. Admin will wire up manually.
    return new;
  end if;

  insert into public.profiles (id, tenant_id, full_name, mobile)
  values (
    new.id,
    v_tenant_id,
    v_full_name,
    new.raw_user_meta_data->>'mobile'
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 10. updated_at TRIGGERS
-- ---------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger tenants_set_updated_at
  before update on public.tenants
  for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger pravas_requests_set_updated_at
  before update on public.pravas_requests
  for each row execute function public.set_updated_at();

create trigger vahan_requests_set_updated_at
  before update on public.vahan_requests
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- 11. SEED DATA (development / first tenant)
-- ---------------------------------------------------------------------
-- Creates the default tenant. Users and roles are wired up manually via
-- the Supabase dashboard + the role-assignment snippet in README.

insert into public.tenants (name, slug, branding_config)
values (
  'BJP Gujarat',
  'bjp-gujarat',
  jsonb_build_object(
    'displayName', 'BJP Gujarat',
    'shortName', 'BJP',
    'primaryColor', '#1F5F9E',
    'accentColor', '#F59E0B',
    'logoUrl', null
  )
);
