import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangleIcon, Building2Icon, CheckCircle2Icon } from "lucide-react";

import { AdminForm } from "@/components/admin/admin-form";
import { ROLE_LABELS, toAppRole } from "@/lib/auth/roles";
import { getClaims } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

import { acceptInvite } from "../actions";

export const instant = false;

type InvitePreview = {
  status?: string;
  organization_name?: string;
  organization_slug?: string;
  role?: string;
  email?: string | null;
};

const FAILURE_MESSAGES: Record<string, string> = {
  not_found: "این لینک دعوت معتبر نیست.",
  revoked: "این لینک دعوت لغو شده است.",
  expired: "اعتبار این لینک دعوت تمام شده است.",
  exhausted: "این لینک دعوت به حد مجاز استفاده رسیده است.",
  org_unavailable: "این سازمان در دسترس نیست.",
  email_mismatch: "این لینک برای ایمیل حساب شما صادر نشده است.",
  error: "بررسی لینک دعوت ممکن نشد. دوباره تلاش کنید.",
};

export default async function JoinPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();

  const { token } = await params;

  const claims = await getClaims();
  if (!claims) {
    redirect(`/login?next=${encodeURIComponent(`/join/${token}`)}`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_organization_invite", {
    p_token: token,
  });

  const preview = (error ? { status: "error" } : (data ?? {})) as InvitePreview;
  const status = preview.status ?? "not_found";
  const orgPath = preview.organization_slug
    ? `/${preview.organization_slug}`
    : "/orgs";

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-md space-y-5 rounded-2xl border bg-background p-6 shadow-sm sm:p-8">
        <div className="space-y-1 text-center">
          <p className="text-lg font-bold text-primary">پورتال سازمانی</p>
          <h1 className="text-base font-semibold">پیوستن به سازمان</h1>
        </div>

        {status === "valid" ? (
          <>
            <div className="flex items-center gap-3 rounded-xl border bg-muted/20 p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Building2Icon className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {preview.organization_name}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  نقش پیشنهادی:{" "}
                  {ROLE_LABELS[toAppRole(preview.role ?? "employee")]}
                </p>
              </div>
            </div>

            {preview.email ? (
              <p className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-[11px] text-amber-700">
                این دعوت به ایمیل <span dir="ltr">{preview.email}</span> تعلق
                دارد؛ فقط با همان حساب می‌توانید عضو شوید.
              </p>
            ) : null}

            <AdminForm
              action={acceptInvite}
              submitLabel="پیوستن به سازمان"
              className="space-y-3"
            >
              <input type="hidden" name="token" value={token} />
            </AdminForm>
          </>
        ) : status === "already_member" ? (
          <>
            <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
              <CheckCircle2Icon className="size-4 shrink-0" />
              شما از قبل عضو {preview.organization_name} هستید.
            </p>
            <Link
              href={orgPath}
              className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              ورود به سازمان
            </Link>
          </>
        ) : (
          <>
            <p className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertTriangleIcon className="size-4 shrink-0" />
              {FAILURE_MESSAGES[status] ?? "این لینک دعوت قابل استفاده نیست."}
            </p>
            <Link
              href="/orgs"
              className="inline-flex h-9 w-full items-center justify-center rounded-lg border text-sm font-medium hover:bg-muted"
            >
              بازگشت به سازمان‌های من
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
