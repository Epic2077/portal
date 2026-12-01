-- Invite lifecycle: create, preview, accept, revoke.
--
-- The app generates a high-entropy token and only its `md5()` digest is stored,
-- so a database dump cannot be replayed as an invite link. The RPCs take the
-- raw token and hash it here; the digest never leaves the database.
--
-- Acceptance is open to any signed-in account that holds the token (and, when
-- the invite is bound to an email, to that address). Creating and revoking
-- requires `org.members.invite` in the current org.

-- ---------------------------------------------------------------------------
-- 1. create
-- ---------------------------------------------------------------------------
create or replace function public.create_organization_invite(
  p_token text,
  p_role text default 'employee',
  p_email text default null,
  p_employee_code text default null,
  p_max_uses integer default 1,
  p_expires_in_days integer default 7
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
  v_uid uuid := (select auth.uid());
  v_role text := coalesce(nullif(btrim(p_role), ''), 'employee');
  v_id uuid;
begin
  if v_uid is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.has_full_capability('org.members.invite') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if v_role not in ('employee', 'manager', 'ceo', 'admin') then
    raise exception 'invite_role_invalid' using errcode = '22023';
  end if;

  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{32,128}$' then
    raise exception 'invite_token_invalid' using errcode = '22023';
  end if;

  insert into public.organization_invites (
    organization_id,
    token_hash,
    role,
    email,
    employee_code,
    max_uses,
    expires_at,
    created_by
  )
  values (
    v_org,
    md5(p_token),
    v_role,
    nullif(btrim(lower(coalesce(p_email, ''))), ''),
    nullif(btrim(coalesce(p_employee_code, '')), ''),
    greatest(1, least(500, coalesce(p_max_uses, 1))),
    now() + make_interval(
      days => greatest(1, least(30, coalesce(p_expires_in_days, 7)))
    ),
    v_uid
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.create_organization_invite(
  text, text, text, text, integer, integer
) from public;
revoke all on function public.create_organization_invite(
  text, text, text, text, integer, integer
) from anon;
grant execute on function public.create_organization_invite(
  text, text, text, text, integer, integer
) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. preview (the join page needs the org name / role before accepting)
-- ---------------------------------------------------------------------------
create or replace function public.preview_organization_invite(
  p_token text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.organization_invites%rowtype;
  v_org public.organizations%rowtype;
  v_status text;
  v_email text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_token is null or btrim(p_token) = '' then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v_invite
  from public.organization_invites i
  where i.token_hash = md5(p_token);

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v_org
  from public.organizations o
  where o.id = v_invite.organization_id;

  if v_invite.revoked_at is not null then
    v_status := 'revoked';
  elsif v_invite.expires_at <= now() then
    v_status := 'expired';
  elsif v_invite.uses >= v_invite.max_uses then
    v_status := 'exhausted';
  elsif v_org.id is null or v_org.status <> 'active' then
    v_status := 'org_unavailable';
  elsif exists (
    select 1
    from public.organization_members m
    where m.organization_id = v_invite.organization_id
      and m.user_id = v_uid
      and m.status = 'active'
  ) then
    v_status := 'already_member';
  elsif v_invite.email is not null then
    select lower(p.email) into v_email
    from public.profiles p
    where p.id = v_uid;

    if v_email is distinct from v_invite.email then
      v_status := 'email_mismatch';
    end if;
  end if;

  return jsonb_build_object(
    'status', coalesce(v_status, 'valid'),
    'organization_name', v_org.name,
    'organization_slug', v_org.slug,
    'role', v_invite.role,
    'email', v_invite.email,
    'expires_at', v_invite.expires_at
  );
end;
$$;

revoke all on function public.preview_organization_invite(text) from public;
revoke all on function public.preview_organization_invite(text) from anon;
grant execute on function public.preview_organization_invite(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 3. accept
-- ---------------------------------------------------------------------------
create or replace function public.accept_organization_invite(
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_invite public.organization_invites%rowtype;
  v_org public.organizations%rowtype;
  v_member public.organization_members%rowtype;
  v_email text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if p_token is null or btrim(p_token) = '' then
    raise exception 'invite_not_found' using errcode = 'P0002';
  end if;

  select * into v_invite
  from public.organization_invites i
  where i.token_hash = md5(p_token)
  for update;

  if not found then
    raise exception 'invite_not_found' using errcode = 'P0002';
  end if;

  if v_invite.revoked_at is not null then
    raise exception 'invite_revoked' using errcode = 'P0001';
  end if;

  if v_invite.expires_at <= now() then
    raise exception 'invite_expired' using errcode = 'P0001';
  end if;

  if v_invite.uses >= v_invite.max_uses then
    raise exception 'invite_exhausted' using errcode = 'P0001';
  end if;

  select * into v_org
  from public.organizations o
  where o.id = v_invite.organization_id;

  if not found or v_org.status <> 'active' then
    raise exception 'org_unavailable' using errcode = 'P0001';
  end if;

  if v_invite.email is not null then
    select lower(p.email) into v_email
    from public.profiles p
    where p.id = v_uid;

    if v_email is distinct from v_invite.email then
      raise exception 'invite_email_mismatch' using errcode = 'P0001';
    end if;
  end if;

  select * into v_member
  from public.organization_members m
  where m.organization_id = v_invite.organization_id
    and m.user_id = v_uid;

  if found and v_member.status = 'active' then
    -- Idempotent: a second click (or an already-active member) is not an error.
    return jsonb_build_object(
      'slug', v_org.slug,
      'organization_id', v_org.id
    );
  end if;

  if found then
    update public.organization_members
    set status = 'active',
        role = case
          when v_member.status = 'invited' then v_invite.role
          else v_member.role
        end,
        joined_at = coalesce(v_member.joined_at, now())
    where organization_id = v_invite.organization_id
      and user_id = v_uid;
  else
    begin
      insert into public.organization_members (
        organization_id,
        user_id,
        role,
        status,
        employee_code,
        joined_at,
        invited_by
      )
      values (
        v_invite.organization_id,
        v_uid,
        v_invite.role,
        'active',
        v_invite.employee_code,
        now(),
        v_invite.created_by
      );
    exception
      when unique_violation then
        raise exception 'employee_code_taken' using errcode = 'P0001';
    end;
  end if;

  update public.organization_invites
  set uses = uses + 1
  where id = v_invite.id;

  return jsonb_build_object(
    'slug', v_org.slug,
    'organization_id', v_org.id
  );
end;
$$;

revoke all on function public.accept_organization_invite(text) from public;
revoke all on function public.accept_organization_invite(text) from anon;
grant execute on function public.accept_organization_invite(text)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 4. revoke
-- ---------------------------------------------------------------------------
create or replace function public.revoke_organization_invite(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := public.current_organization_id();
begin
  if (select auth.uid()) is null or v_org is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.has_full_capability('org.members.invite') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.organization_invites
  set revoked_at = now()
  where id = p_id
    and organization_id = v_org
    and revoked_at is null;

  if not found then
    raise exception 'invite_not_found' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.revoke_organization_invite(uuid) from public;
revoke all on function public.revoke_organization_invite(uuid) from anon;
grant execute on function public.revoke_organization_invite(uuid)
  to authenticated;

-- ---------------------------------------------------------------------------
-- 5. profiles: member managers can see the people in their org
-- ---------------------------------------------------------------------------
-- `profiles` is global (no organization_id), so the tenant boundary comes from
-- the membership row. Permissive alongside `profiles_select_scoped`.
drop policy if exists "profiles_select_org_members" on public.profiles;
create policy "profiles_select_org_members"
on public.profiles for select to authenticated
using (
  (select public.has_full_capability('org.members.manage'))
  and exists (
    select 1
    from public.organization_members m
    where m.user_id = public.profiles.id
      and m.organization_id = public.current_organization_id()
  )
);

-- ---------------------------------------------------------------------------
-- 6. verification
-- ---------------------------------------------------------------------------
--   -- from an `org.members.invite` session (or the service role + header):
--   select public.create_organization_invite(
--     'abcdefghijklmnopqrstuvwxyz0123456789ABCD'
--   );
--   select public.preview_organization_invite(
--     'abcdefghijklmnopqrstuvwxyz0123456789ABCD'
--   );                                                     -- status=valid
--   select token_hash from public.organization_invites;    -- md5 digest only
