-- Self-service accounts from an invite link.
--
-- An invite link is the only way to get an account without an admin creating
-- one first. A signed-out visitor must be able to see which organization the
-- token belongs to before they have a session, so this RPC runs as definer and
-- is granted to `anon`. It never returns the invited email, the employee code
-- or any tenant row: only the public invitation facts.
--
-- The account itself is created by the server action with the service role
-- (`admin.auth.admin.createUser`), then signed in and joined through the
-- existing `accept_organization_invite(token)` RPC, which stays the
-- authoritative check (revoked / expired / exhausted / email mismatch).

create or replace function public.preview_organization_invite_public(
  p_token text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_invite public.organization_invites%rowtype;
  v_org public.organizations%rowtype;
  v_status text;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{32,128}$' then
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
  end if;

  return jsonb_build_object(
    'status', coalesce(v_status, 'valid'),
    'organization_name', v_org.name,
    'organization_slug', v_org.slug,
    'role', v_invite.role,
    -- Email-bound invites require the account to use that exact address; the
    -- address itself stays hidden until the caller is signed in.
    'requires_email', v_invite.email is not null
  );
end;
$$;

revoke all on function public.preview_organization_invite_public(text)
  from public;
grant execute on function public.preview_organization_invite_public(text)
  to anon;
grant execute on function public.preview_organization_invite_public(text)
  to authenticated;

-- Verification:
--   select public.preview_organization_invite_public('<token>');
--   -- { status: "valid", organization_name: "…", requires_email: false, … }
