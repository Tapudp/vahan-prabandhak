-- =====================================================================
-- Pravas System — Phase 1 Migration
-- =====================================================================
-- Adds:
--   1. profiles INSERT policy so tenant_admin can create profiles
--      as a fallback (normally the signup trigger handles this)
--   2. audit_log INSERT policy for department prabandhaks to log actions
-- =====================================================================

-- 1. Allow tenant_admin to insert profiles directly (fallback for manual provisioning)
create policy profiles_insert_by_admin
  on public.profiles for insert
  with check (
    public.is_tenant_admin(tenant_id)
  );

-- 2. Allow authenticated users to insert audit log entries for their own tenant
--    (app-layer audit logging for request creation, status changes, etc.)
create policy audit_log_insert_by_authenticated
  on public.audit_log for insert
  with check (
    tenant_id = public.current_user_tenant_id()
    and (
      public.is_tenant_admin(tenant_id)
      or public.is_mukhya_prabandhak(tenant_id)
      or public.has_any_tenant_role(tenant_id)
    )
  );