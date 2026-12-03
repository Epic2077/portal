"use client";

import { useActionState } from "react";
import { CheckCircle2Icon, Loader2Icon, XCircleIcon } from "lucide-react";

import { SignatureField } from "@/components/forms/signature-field";
import { Button } from "@/components/ui/button";
import type { AdminFormState } from "@/lib/admin/types";
import {
  FORM_TARGET_ROLES,
  FORM_TARGET_ROLE_LABELS,
  type FormTargetRole,
} from "@/lib/forms/types";

export function DecisionForm({
  action,
  id,
  defaultTargetRole,
  defaultSignerName,
  showTargetRole,
  title,
  description,
}: {
  action: (
    state: AdminFormState,
    formData: FormData,
  ) => Promise<AdminFormState>;
  id: string;
  defaultTargetRole: FormTargetRole;
  defaultSignerName: string;
  showTargetRole: boolean;
  title: string;
  description: string;
}) {
  const [state, formAction, pending] = useActionState<
    AdminFormState,
    FormData
  >(action, undefined);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div>
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
          {description}
        </p>
      </div>

      {showTargetRole ? (
        <div className="space-y-1">
          <label htmlFor="target_role" className="text-xs font-medium">
            مقصد ارجاع
          </label>
          <select
            id="target_role"
            name="target_role"
            defaultValue={defaultTargetRole}
            className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {FORM_TARGET_ROLES.map((role) => (
              <option key={role} value={role}>
                {FORM_TARGET_ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="space-y-1">
        <label htmlFor="note" className="text-xs font-medium">
          توضیح تصمیم (اختیاری)
        </label>
        <textarea
          id="note"
          name="note"
          rows={2}
          maxLength={2000}
          placeholder="توضیح کوتاه برای درخواست‌دهنده…"
          className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-6 outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </div>

      <SignatureField
        nameField="signature_name"
        dataField="signature_data"
        defaultName={defaultSignerName}
        label="امضای تصمیم‌گیرنده"
      />

      {state?.error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-2.5 py-1.5 text-[11px] text-destructive">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p className="rounded-lg border border-emerald-300/50 bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
          {state.ok}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending}
          className="gap-1.5"
        >
          {pending ? (
            <Loader2Icon className="size-3.5 animate-spin" />
          ) : (
            <CheckCircle2Icon className="size-3.5" />
          )}
          تأیید
        </Button>
        <Button
          type="submit"
          name="decision"
          value="reject"
          variant="destructive"
          disabled={pending}
          className="gap-1.5"
        >
          <XCircleIcon className="size-3.5" />
          رد
        </Button>
      </div>
    </form>
  );
}
