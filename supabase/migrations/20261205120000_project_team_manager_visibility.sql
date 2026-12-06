-- Department managers must see their team's project analytics even when their
-- account role is `employee`. `seed_team_manager_grants()` already copies the
-- manager role grants for future departments; this backfills existing ones.
--
-- `projects.view = team` also extends project visibility to projects that
-- involve the managed team, which is the same rule the manager role uses.

insert into public.access_grants (
  organization_id, subject_type, department_id, capability, mode, scope
)
select
  d.organization_id,
  'team_manager',
  d.id,
  'projects.view',
  'grant',
  'team'
from public.departments d
on conflict do nothing;
