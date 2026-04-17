-- =====================================================================
-- Pravas System — Phase 2 Migration: Vendor Form RPCs
-- =====================================================================
-- Two SECURITY DEFINER functions that let the anon (public) role
-- validate a vendor token and submit vehicles without direct table access.
-- =====================================================================

-- 1. Validate a vendor token and return the associated request details.
--    Returns NULL if the token is invalid, expired, or already used.
create or replace function public.validate_vendor_token(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token record;
  v_request record;
  v_items jsonb;
  v_existing_vehicles jsonb;
begin
  -- Find the token
  select * into v_token
  from public.vendor_form_tokens
  where token = p_token;

  if not found then
    return null;
  end if;

  -- Check expiry
  if v_token.expires_at < now() then
    return jsonb_build_object('error', 'token_expired');
  end if;

  -- Check if already used
  if v_token.used_at is not null then
    return jsonb_build_object('error', 'token_used');
  end if;

  -- Get the request
  select * into v_request
  from public.vahan_requests
  where id = v_token.vahan_request_id;

  if not found then
    return jsonb_build_object('error', 'request_not_found');
  end if;

  -- Get the vehicle requirement items
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', ri.id,
    'vehicle_category', ri.vehicle_category,
    'quantity', ri.quantity,
    'notes', ri.notes
  )), '[]'::jsonb) into v_items
  from public.vahan_request_items ri
  where ri.vahan_request_id = v_request.id;

  -- Get any already-submitted vehicles (in case of re-submission)
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', vv.id,
    'registration_no', vv.registration_no,
    'vehicle_type', vv.vehicle_type,
    'driver_name', vv.driver_name,
    'driver_mobile', vv.driver_mobile
  )), '[]'::jsonb) into v_existing_vehicles
  from public.vahan_vehicles vv
  where vv.vahan_request_id = v_request.id;

  return jsonb_build_object(
    'token_id', v_token.id,
    'request_id', v_request.id,
    'pickup_datetime', v_request.pickup_datetime,
    'pickup_address', v_request.pickup_address,
    'neta_name', v_request.neta_name,
    'notes', v_request.notes,
    'status', v_request.status,
    'items', v_items,
    'existing_vehicles', v_existing_vehicles
  );
end;
$$;

-- 2. Submit vehicles via a vendor token.
--    Validates the token, inserts vehicles, updates request status,
--    and marks the token as used. Returns success or error.
create or replace function public.submit_vendor_vehicles(
  p_token text,
  p_vehicles jsonb  -- array of { registration_no, vehicle_type, driver_name, driver_mobile }
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token record;
  v_vehicle jsonb;
begin
  -- Validate the token
  select * into v_token
  from public.vendor_form_tokens
  where token = p_token;

  if not found then
    return jsonb_build_object('error', 'invalid_token');
  end if;

  if v_token.expires_at < now() then
    return jsonb_build_object('error', 'token_expired');
  end if;

  if v_token.used_at is not null then
    return jsonb_build_object('error', 'token_already_used');
  end if;

  -- Validate that we have at least one vehicle
  if jsonb_array_length(p_vehicles) = 0 then
    return jsonb_build_object('error', 'no_vehicles');
  end if;

  -- Insert each vehicle
  for v_vehicle in select * from jsonb_array_elements(p_vehicles)
  loop
    insert into public.vahan_vehicles (
      vahan_request_id,
      registration_no,
      vehicle_type,
      driver_name,
      driver_mobile,
      submitted_via_token_id,
      submitted_at
    ) values (
      v_token.vahan_request_id,
      v_vehicle->>'registration_no',
      v_vehicle->>'vehicle_type',
      v_vehicle->>'driver_name',
      v_vehicle->>'driver_mobile',
      v_token.id,
      now()
    );
  end loop;

  -- Mark token as used
  update public.vendor_form_tokens
  set used_at = now()
  where id = v_token.id;

  -- Update request status to vendor_submitted
  update public.vahan_requests
  set status = 'vendor_submitted',
      updated_at = now()
  where id = v_token.vahan_request_id
    and status in ('draft', 'sent_to_vendor');

  return jsonb_build_object(
    'success', true,
    'vehicles_count', jsonb_array_length(p_vehicles)
  );
end;
$$;

-- Grant anon (public) role the ability to call these RPCs
grant execute on function public.validate_vendor_token(text) to anon;
grant execute on function public.validate_vendor_token(text) to authenticated;
grant execute on function public.submit_vendor_vehicles(text, jsonb) to anon;
grant execute on function public.submit_vendor_vehicles(text, jsonb) to authenticated;

-- Enable realtime for Vahan tables so the dashboard gets live updates
alter publication supabase_realtime add table public.vahan_requests;
alter publication supabase_realtime add table public.vahan_vehicles;