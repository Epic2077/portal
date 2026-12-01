-- /admin/daily is the reservation console: anyone who can open it
-- (reports.lunch) may add or cancel meals for the people in their scope, using
-- the same manager window (today until 11:00, then tomorrow onward).
-- lunch.manage keeps its full-organization rights; guests stay manager-only.

create or replace function public.set_reservation_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.has_full_capability('lunch.manage')
    or public.has_capability('reports.lunch') then
    if not public.can_manage_reservation_day(new.service_date) then
      raise exception 'reservation_not_allowed'
        using errcode = 'P0001',
              hint = 'The date is outside the booking window or unavailable.';
    end if;
  elsif new.user_id = (select auth.uid()) then
    if not public.can_reserve(new.service_date) then
      raise exception 'reservation_not_allowed'
        using errcode = 'P0001',
              hint = 'The date is outside the booking window or unavailable.';
    end if;
  end if;

  if new.price_irt is null or new.price_irt = 0 then
    new.price_irt := coalesce(
      (select price_per_day_irt from public.app_settings where id = 1),
      100000
    );
  end if;

  return new;
end;
$$;

revoke all on function public.set_reservation_price() from public;
revoke all on function public.set_reservation_price() from anon;
revoke all on function public.set_reservation_price() from authenticated;

-- Scoped staff inserts: only for people the actor can see under reports.lunch,
-- and only inside the manager booking window.
drop policy if exists "reservations_insert_scoped_staff" on public.lunch_reservations;
create policy "reservations_insert_scoped_staff"
on public.lunch_reservations for insert to authenticated
with check (
  (
    public.has_full_capability('lunch.manage')
    or public.has_capability('reports.lunch')
  )
  and public.can_view_user(user_id, 'reports.lunch')
  and public.can_manage_reservation_day(service_date)
);

-- Matching cancel permission for the same scope.
drop policy if exists "reservations_delete_scoped_staff" on public.lunch_reservations;
create policy "reservations_delete_scoped_staff"
on public.lunch_reservations for delete to authenticated
using (
  public.has_capability('reports.lunch')
  and public.can_view_user(user_id, 'reports.lunch')
);
