"use client";

import { useState, useTransition } from "react";
import { AlertTriangleIcon, ShieldAlertIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminFormState } from "@/lib/admin/types";
import { deleteOrganization } from "@/app/[org]/admin/settings/actions";

/**
 * Two-step, creator-only organization deletion: opening the danger zone is the
 * first confirmation, typing the org slug plus the acknowledgement is the second.
 */
export function OrgDangerZone({
  slug,
  orgName,
  canDelete,
}: {
  slug: string;
  orgName: string;
  canDelete: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [typedSlug, setTypedSlug] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const ready = typedSlug.trim().toLowerCase() === slug && acknowledged;

  function submit() {
    if (!ready) {
      return;
    }
    if (
      !window.confirm(
        `سازمان «${orgName}» برای همه اعضا پنهان می‌شود. این کار قابل بازگشت از پنل نیست. ادامه می‌دهید؟`,
      )
    ) {
      return;
    }

    setError(null);
    startTransition(async () => {
      const result: AdminFormState = await deleteOrganization({
        slug: typedSlug.trim(),
        acknowledge: acknowledged,
      });
      if (result?.error) {
        setError(result.error);
        toast.error(result.error);
      }
    });
  }

  if (!canDelete) {
    return (
      <section className="rounded-xl border bg-card p-4">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold">
          <ShieldAlertIcon className="size-4 text-muted-foreground" />
          حذف سازمان
        </h2>
        <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
          فقط حسابی که این سازمان را ساخته است می‌تواند آن را حذف کند. شما
          مدیر این سازمان هستید اما سازنده آن نیستید.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-destructive">
            <AlertTriangleIcon className="size-4" />
            منطقه خطر
          </h2>
          <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
            حذف سازمان، آن را برای همه اعضا پنهان می‌کند: نشانی
            <code dir="ltr" className="mx-1">
              /{slug}
            </code>
            دیگر باز نمی‌شود و از فهرست سازمان‌ها حذف می‌شود. داده‌ها در
            پایگاه‌داده باقی می‌مانند و توسط پشتیبانی قابل بازگردانی است؛
            همچنین این نشانی آزاد می‌شود و می‌توانید سازمان تازه‌ای با همان
            نامک بسازید.
          </p>
        </div>
        {open ? null : (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setOpen(true)}
            className="border-destructive/50 text-destructive hover:bg-destructive/10"
          >
            حذف سازمان
          </Button>
        )}
      </div>

      {open ? (
        <div className="space-y-3 rounded-lg border border-destructive/40 bg-background/70 p-3">
          <p className="text-[11px] font-medium text-destructive">
            برای تأیید، نامک سازمان را دقیقاً وارد کنید و کادر زیر را علامت
            بزنید.
          </p>

          <label className="block space-y-1 text-xs">
            <span className="text-muted-foreground">
              نامک سازمان (
              <code dir="ltr">{slug}</code>)
            </span>
            <Input
              dir="ltr"
              value={typedSlug}
              onChange={(event) => setTypedSlug(event.target.value)}
              placeholder={slug}
              className="text-left"
              autoComplete="off"
              spellCheck={false}
            />
          </label>

          <label className="flex items-start gap-2 text-[11px] leading-5">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
              className="mt-0.5 size-4 accent-destructive"
            />
            <span className="text-muted-foreground">
              می‌دانم با حذف سازمان، همه بخش‌ها، اعضا و داده‌های آن برای
              اعضا غیرقابل‌دسترس می‌شود.
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!ready || pending}
              onClick={submit}
            >
              {pending ? "در حال حذف…" : "حذف نهایی سازمان"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => {
                setOpen(false);
                setTypedSlug("");
                setAcknowledged(false);
                setError(null);
              }}
            >
              انصراف
            </Button>
            {error ? (
              <span className="text-xs text-destructive">{error}</span>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
