-- Organization admins and owners can book otherwise-available dates at any time.
create or replace function public.can_reserve(p_service_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  with cfg as (
    select
      coalesce(
        (
          select min_lead_days
          from public.app_settings
          where id = 1
            and organization_id = public.current_organization_id()
        ),
        1
      ) as min_lead_days,
      coalesce(
        (
          select max_advance_days
          from public.app_settings
          where id = 1
            and organization_id = public.current_organization_id()
        ),
        14
      ) as max_advance_days
  )
  select
    p_service_date is not null
    and (
      public.current_app_role() in ('admin', 'owner')
      or (
        p_service_date >= public.today_tehran()
          + (select min_lead_days from cfg)
        and p_service_date <= public.today_tehran()
          + (select max_advance_days from cfg)
      )
    )
    and public.service_weekday(p_service_date) <> 6
    and public.can_view_category(
      'lunch.view',
      public.lunch_day_category(p_service_date)
    )
    and not exists (
      select 1
      from public.menu_overrides o
      where o.service_date = p_service_date
        and o.organization_id = public.current_organization_id()
        and o.is_closed
    )
    and (
      exists (
        select 1
        from public.menu_overrides o
        where o.service_date = p_service_date
          and o.organization_id = public.current_organization_id()
      )
      or exists (
        select 1
        from public.weekly_menu w
        where w.weekday = public.service_weekday(p_service_date)
          and w.is_enabled
          and w.organization_id = public.current_organization_id()
      )
    );
$$;

create or replace function public.can_manage_reservation_day(p_service_date date)
returns boolean
language sql
stable
set search_path = ''
as $$
  with cfg as (
    select coalesce(
      (
        select max_advance_days
        from public.app_settings
        where id = 1
          and organization_id = public.current_organization_id()
      ),
      14
    ) as max_advance_days
  )
  select
    p_service_date is not null
    and (
      public.current_app_role() in ('admin', 'owner')
      or (
        p_service_date >= public.today_tehran()
        and (
          p_service_date > public.today_tehran()
          or public.before_lunch_cutoff()
        )
        and p_service_date <= public.today_tehran()
          + (select max_advance_days from cfg)
      )
    )
    and public.service_weekday(p_service_date) <> 6
    and public.can_view_category(
      'lunch.view',
      public.lunch_day_category(p_service_date)
    )
    and not exists (
      select 1
      from public.menu_overrides o
      where o.service_date = p_service_date
        and o.organization_id = public.current_organization_id()
        and o.is_closed
    )
    and (
      exists (
        select 1
        from public.menu_overrides o
        where o.service_date = p_service_date
          and o.organization_id = public.current_organization_id()
      )
      or exists (
        select 1
        from public.weekly_menu w
        where w.weekday = public.service_weekday(p_service_date)
          and w.is_enabled
          and w.organization_id = public.current_organization_id()
      )
    );
$$;
