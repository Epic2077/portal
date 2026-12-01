-- Fix the single-membership fallback in `current_organization_id()`.
--
-- The original fallback selected `min(m.organization_id)`, but Postgres has no
-- `min(uuid)` aggregate. Any header-less request (the `/` redirect, the org
-- picker, anything that resolves the caller's only membership) therefore failed
-- with `function min(uuid) does not exist`, which surfaced as an empty
-- organization list.
--
-- The fallback now counts the memberships and then reads the single row.

create or replace function public.current_organization_id()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_header uuid;
  v_org uuid;
  v_count integer;
begin
  v_header := public.request_organization_id();
  if v_header is not null then
    if public.is_org_member(v_header) then
      return v_header;
    end if;
    -- Unknown header or foreign org: deny instead of falling back.
    return null;
  end if;

  -- Transitional fallback for header-less requests: resolve the caller's only
  -- active membership. With two memberships the header is required, so this can
  -- never pick the "wrong" org silently.
  select count(*)
  into v_count
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and o.status = 'active';

  if v_count <> 1 then
    return null;
  end if;

  select m.organization_id
  into v_org
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and o.status = 'active'
  limit 1;

  return v_org;
end;
$$;

revoke all on function public.current_organization_id() from public;
revoke all on function public.current_organization_id() from anon;
grant execute on function public.current_organization_id() to authenticated;

-- Verification (run after applying, as a signed-in user via the API):
--   select public.current_organization_id();   -- kourosh-pars id, not an error
--   select * from public.my_organizations();   -- one row, is_current = true
