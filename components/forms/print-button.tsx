"use client";

import { PrinterIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} className="gap-1.5">
      <PrinterIcon className="size-3.5" />
      چاپ / ذخیره PDF
    </Button>
  );
}
