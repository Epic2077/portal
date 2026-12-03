import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowRightIcon } from "lucide-react";

import { FormPrintSheet } from "@/components/forms/print-sheet";
import { PrintButton } from "@/components/forms/print-button";
import { buttonVariants } from "@/components/ui/button";
import { getActiveOrganization } from "@/lib/auth/active-org";
import { getFormSubmission } from "@/lib/data/forms";
import { cn } from "@/lib/utils";

export const instant = false;

export default async function FormPrintPage({
  params,
}: {
  params: Promise<{ org: string; id: string }>;
}) {
  await connection();
  const { org: slug, id } = await params;

  const [detail, org] = await Promise.all([
    getFormSubmission(id),
    getActiveOrganization(slug),
  ]);

  if (!detail || !org) {
    notFound();
  }

  const printedAt = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date());

  return (
    <div>
      <div className="print-toolbar">
        <Link
          href={`/${slug}/forms/${id}`}
          className={cn(buttonVariants({ variant: "outline" }))}
        >
          <ArrowRightIcon className="size-3.5" />
          بازگشت به فرم
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-muted-foreground">
            برای ذخیره PDF، در پنجره چاپ «Save as PDF» را انتخاب کنید.
          </span>
          <PrintButton />
        </div>
      </div>

      <FormPrintSheet
        detail={detail}
        org={{
          name: org.name,
          logoUrl: org.logoUrl,
          logoBackground: org.logoBackground,
          tagline: org.tagline,
        }}
        printedAt={printedAt}
      />
    </div>
  );
}
