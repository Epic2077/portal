import { Badge } from "@/components/ui/badge";
import { ProjectsDashboardData } from "@/lib/projects/types";
import { CheckCircle2Icon } from "lucide-react";
import Link from "next/link";
import { PersonAvatar } from "../project-badges";
import { formatDateTime } from "@/lib/utils";

export default function ProjectCard({
  project,
  orgSlug,
}: {
  project: ProjectsDashboardData["projects"][number];
  orgSlug: string;
}) {
  const progress =
    project.taskTotal > 0
      ? Math.round((project.taskDone / project.taskTotal) * 100)
      : 0;

  return (
    <Link
      href={`/${orgSlug}/projects/${project.id}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
    >
      <span
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: project.color }}
      />

      <div className="flex items-start gap-3">
        <span
          className="flex size-10 shrink-0 items-center justify-center rounded-xl text-xl"
          style={{
            backgroundColor: `${project.color}1f`,
            color: project.color,
          }}
        >
          {project.icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-semibold">{project.name}</h3>
            {project.status === "archived" ? (
              <Badge
                variant="outline"
                className="h-auto px-1.5 py-0 text-[9px] text-muted-foreground"
              >
                بایگانی
              </Badge>
            ) : null}
          </div>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {project.createdByName ? `سازنده: ${project.createdByName}` : "—"}
          </p>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 min-h-8 text-[11px] leading-5 text-muted-foreground">
        {project.description || "بدون توضیح"}
      </p>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <CheckCircle2Icon className="size-3" />
            {project.taskDone}/{project.taskTotal} کار
          </span>
          <span>{progress}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <span
            className="block h-full rounded-full bg-emerald-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
        <span className="flex items-center gap-1">
          <span className="flex -space-x-1 space-x-reverse">
            {project.people.map((person) => (
              <PersonAvatar key={person.id} name={person.fullName} />
            ))}
          </span>
          {project.memberCount > project.people.length ? (
            <span className="text-[9px] text-muted-foreground">
              +{project.memberCount - project.people.length}
            </span>
          ) : null}
          {project.teamNames.length > 0 ? (
            <span className="ms-1 flex flex-wrap gap-1">
              {project.teamNames.slice(0, 2).map((team) => (
                <span
                  key={team}
                  className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground"
                >
                  {team}
                </span>
              ))}
              {project.teamNames.length > 2 ? (
                <span className="text-[9px] text-muted-foreground">
                  +{project.teamNames.length - 2}
                </span>
              ) : null}
            </span>
          ) : null}
        </span>
        <span className="text-[9px] text-muted-foreground">
          {formatDateTime(project.updatedAt)}
        </span>
      </div>
    </Link>
  );
}
