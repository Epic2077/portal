-- Soft delete for organizations.
--
-- Deleting an org archives it (`status = 'archived'`) and keeps every row in
-- place. `is_org_member()`, `my_organizations()` and `current_organization_id()`
-- already require `status = 'active'`, so an archived org disappears for all
-- members (including the owner) while the data stays in the database for
-- support/restore.

alter table public.organizations
  add column if not exists archived_at timestamptz,
  add column if not exists archived_by uuid
    references public.profiles (id) on delete set null;

comment on column public.organizations.archived_at is
  'Set when the creator soft-deletes the org; the data is retained.';

-- Only the account that created the org may archive it. RLS lets any member
-- with full `org.manage` update the row (branding, modules), so the rule has to
-- live in the database, not just in the settings page.
-- Service-role/support sessions (no `auth.uid()`) can still restore an org.
create or replace function public.protect_organization_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;

  if new.status is distinct from old.status then
    if old.created_by is distinct from (select auth.uid()) then
      raise exception 'only_org_creator_can_delete' using errcode = '42501';
    end if;
    if old.status <> 'active' then
      raise exception 'organization_not_active' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_organization_status() from public;

drop trigger if exists organizations_protect_status on public.organizations;
create trigger organizations_protect_status
before update on public.organizations
for each row execute function public.protect_organization_status();

-- Atomic, creator-only soft delete. Runs as definer so the archive update is not
-- blocked by the `current_organization_id()` check in `organizations_update_manage`
-- (that helper only resolves active orgs). Errors are stable codes so the server
-- action can map them to Persian copy.
create or replace function public.archive_organization(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_org public.organizations;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select o.* into v_org
  from public.organizations o
  where o.id = p_organization_id;

  if not found then
    raise exception 'organization_not_found' using errcode = 'P0002';
  end if;
  if v_org.status <> 'active' then
    raise exception 'organization_not_active' using errcode = '22023';
  end if;
  if v_org.created_by is distinct from v_uid then
    raise exception 'only_org_creator_can_delete' using errcode = '42501';
  end if;
  if not exists (
    select 1
    from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = v_uid
      and m.status = 'active'
  ) then
    raise exception 'not_org_member' using errcode = '42501';
  end if;

  update public.organizations
  set status = 'archived',
      archived_at = now(),
      archived_by = v_uid,
      -- Free the original slug so the creator can start over with the same
      -- address; the old value is kept in settings for support/restore.
      settings = coalesce(settings, '{}'::jsonb)
        || jsonb_build_object('archived_slug', v_org.slug),
      slug = left(v_org.slug, 20) || '-del-'
        || to_char(now(), 'YYMMDDHH24MISS')
  where id = p_organization_id;
end;
$$;

revoke all on function public.archive_organization(uuid) from public;
revoke all on function public.archive_organization(uuid) from anon;
grant execute on function public.archive_organization(uuid) to authenticated;
