import { ActivityIcon } from "lucide-react";

export default function NotAvalableData({
  message = "گزارش فعالیت در دسترس نیست",
  subMessage,
  code,
}: {
  message: string;
  subMessage?: string;
  code?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed bg-muted/20 p-8 text-center">
      <ActivityIcon className="mx-auto size-8 text-muted-foreground" />
      <h2 className="mt-3 text-sm font-semibold">{message}</h2>
      <p className="mt-1 text-[10px] leading-5 text-muted-foreground">
        {subMessage}
        <code>{code}</code> را اعمال کنید.
      </p>
    </div>
  );
}
