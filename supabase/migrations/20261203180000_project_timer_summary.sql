create index if not exists project_task_time_project_idx
  on public.project_task_time_entries (organization_id, project_id);

create or replace function public.get_project_task_time_summary(
  p_project_id uuid
)
returns table (
  total_seconds bigint,
  active_timer_count bigint,
  calculated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with timer_clock as (
    select statement_timestamp() as calculated_at
  )
  select
    coalesce(
      sum(
        case
          when e.stopped_at is null then greatest(
            0,
            floor(
              extract(epoch from (timer_clock.calculated_at - e.started_at))
            )::bigint
          )
          else e.elapsed_seconds
        end
      ),
      0
    )::bigint,
    count(*) filter (where e.stopped_at is null),
    coalesce(max(timer_clock.calculated_at), statement_timestamp())
  from public.project_task_time_entries e
  cross join timer_clock
  where e.organization_id = public.current_organization_id()
    and e.project_id = p_project_id
    and p_project_id is not null
    and public.can_view_project(p_project_id);
$$;

revoke all on function public.get_project_task_time_summary(uuid) from public;
revoke all on function public.get_project_task_time_summary(uuid) from anon;
grant execute on function public.get_project_task_time_summary(uuid)
  to authenticated;
