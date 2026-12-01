-- Same-day lunch bookings are a manager tool. People with lunch.manage may
-- still add a meal for today until 11:00 Tehran; after that today closes and
-- everyone books from tomorrow onward (min_lead_days).

create or replace function public.before_lunch_cutoff()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Tehran')::time < time '11:00';
$$;

revoke all on function public.before_lunch_cutoff() from public;
revoke all on function public.before_lunch_cutoff() from anon;
grant execute on function public.before_lunch_cutoff() to authenticated;

-- Managers may book today only while the kitchen is still taking orders.
create or replace function public.can_manage_reservation_day(p_service_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  with cfg as (
    select coalesce(
      (select max_advance_days from public.app_settings where id = 1),
      14
    ) as max_advance_days
  )
  select
    p_service_date is not null
    and p_service_date >= public.today_tehran()
    and (
      p_service_date > public.today_tehran()
      or public.before_lunch_cutoff()
    )
    and p_service_date <= public.today_tehran() + (select max_advance_days from cfg)
    and public.service_weekday(p_service_date) <> 6
    and public.can_view_category(
      'lunch.view',
      public.lunch_day_category(p_service_date)
    )
    and not exists (
      select 1
      from public.menu_overrides o
      where o.service_date = p_service_date
        and o.is_closed
    )
    and (
      exists (
        select 1
        from public.menu_overrides o
        where o.service_date = p_service_date
      )
      or exists (
        select 1
        from public.weekly_menu w
        where w.weekday = public.service_weekday(p_service_date)
          and w.is_enabled
      )
    );
$$;

revoke all on function public.can_manage_reservation_day(date) from public;
revoke all on function public.can_manage_reservation_day(date) from anon;
grant execute on function public.can_manage_reservation_day(date) to authenticated;

-- The manager path wins for self-bookings too, so they can still add their own
-- meal for today before the cutoff. Everyone else keeps min_lead_days.
create or replace function public.set_reservation_price()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.has_full_capability('lunch.manage') then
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

-- Managers may also book their own reservation for today before the cutoff.
drop policy if exists "reservations_insert_self" on public.lunch_reservations;
create policy "reservations_insert_self"
on public.lunch_reservations for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (
    public.can_reserve(service_date)
    or (
      public.has_full_capability('lunch.manage')
      and public.can_manage_reservation_day(service_date)
    )
  )
);

-- Adding a guest for today is a same-day reservation, so it shares the cutoff.
drop policy if exists "lunch_guests_insert_staff" on public.lunch_guests;
create policy "lunch_guests_insert_staff"
on public.lunch_guests for insert to authenticated
with check (
  public.has_full_capability('lunch.manage')
  and public.can_view_category('lunch.view', public.lunch_day_category(service_date))
  and service_date >= public.today_tehran()
  and (service_date > public.today_tehran() or public.before_lunch_cutoff())
  and service_date <= public.today_tehran() + coalesce(
    (select max_advance_days from public.app_settings where id = 1),
    14
  )
  and public.service_weekday(service_date) <> 6
  and not exists (
    select 1
    from public.menu_overrides o
    where o.service_date = lunch_guests.service_date
      and o.is_closed
  )
);
