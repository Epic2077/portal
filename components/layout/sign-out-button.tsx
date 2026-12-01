"use client";

import { LogOutIcon } from "lucide-react";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";

/** Sign-out for pages that live outside the sidebar shell (e.g. `/orgs`). */
export function SignOutButton({
  label = "خروج",
  className,
}: {
  label?: string;
  className?: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await signOut();
        });
      }}
    >
      <LogOutIcon className="size-3.5" />
      {pending ? "در حال خروج…" : label}
    </Button>
  );
}
