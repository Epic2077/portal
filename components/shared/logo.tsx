import { OrgSettingsData } from "@/lib/data/admin-org-settings";
import { cn } from "cn";
import Image from "next/image";

interface LogoProps {
  org: OrgSettingsData;
  logo?: string;
  title?: boolean;
  subTitle?: boolean;
  subText?: string;
  width?: number;
  height?: number;
  size?: "small" | "medium" | "large";
  className?: string;
}

export default function Logo({
  org,
  logo = "/logo/logo.png",
  title = true,
  subTitle = true,
  subText,
  width = 48,
  height = 48,
  size = "medium",
  className,
}: LogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <span
        className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted/30"
        style={
          org.logoBackground
            ? { backgroundColor: org.logoBackground }
            : undefined
        }
      >
        <Image
          src={logo}
          alt=""
          width={width}
          height={height}
          unoptimized
          className="size-11 object-contain"
        />
      </span>
      <div className="min-w-0">
        {title && (
          <p
            className={`truncate ${size === "small" ? "text-[12px]" : size === "medium" ? "text-sm" : "text-[16px]"} font-semibold`}
          >
            {org.name}
          </p>
        )}
        {subTitle && (
          <p
            className={`truncate ${size === "small" ? "text-[10px]" : size === "medium" ? "text-[11px]" : "text-[12px]"} text-muted-foreground`}
          >
            {org.tagline ?? "پورتال خدمات کارمندان"}
          </p>
        )}
        {subText && (
          <p
            className={`mt-0.5 ${size === "small" ? "text-[10px]" : size === "medium" ? "text-[11px]" : "text-[12px]"} text-muted-foreground`}
          >
            {subText}
          </p>
        )}
      </div>
    </div>
  );
}
