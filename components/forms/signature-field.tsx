"use client";

import { useRef, useState } from "react";
import { EraserIcon, PenLineIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SignatureFieldProps = {
  nameField: string;
  dataField: string;
  defaultName?: string;
  label?: string;
  /** Renders a red accent for the reject decision. */
  tone?: "default" | "danger";
  className?: string;
};

/**
 * Signature pad: a typed name plus a freehand PNG stored as a data URL.
 * The canvas keeps a white background so the ink survives dark mode and print.
 */
export function SignatureField({
  nameField,
  dataField,
  defaultName = "",
  label = "امضا",
  tone = "default",
  className,
}: SignatureFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [data, setData] = useState("");
  const [hasInk, setHasInk] = useState(false);

  function pointOf(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    drawing.current = true;

    const point = pointOf(event);
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 5;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#12303f";
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return;

    const point = pointOf(event);
    context.lineTo(point.x, point.y);
    context.stroke();
  }

  function finish(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || !drawing.current) return;

    drawing.current = false;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    setData(canvas.toDataURL("image/png"));
    setHasInk(true);
  }

  function clear() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) {
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    setData("");
    setHasInk(false);
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="space-y-1">
        <label
          className="text-xs font-medium text-foreground"
          htmlFor={`${nameField}-name`}
        >
          نام و نام خانوادگی امضاکننده
        </label>
        <Input
          id={`${nameField}-name`}
          name={nameField}
          defaultValue={defaultName}
          placeholder="نام کامل"
          maxLength={120}
          required
        />
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium">
            <PenLineIcon className="size-3.5 text-muted-foreground" />
            {label}
          </span>
          <button
            type="button"
            onClick={clear}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <EraserIcon className="size-3" />
            پاک کردن
          </button>
        </div>

        <div
          className={cn(
            "relative overflow-hidden rounded-xl border-2 border-dashed bg-white",
            tone === "danger" ? "border-rose-200" : "border-border",
          )}
        >
          <canvas
            ref={canvasRef}
            width={900}
            height={240}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            onPointerLeave={finish}
            className="h-32 w-full touch-none select-none"
            aria-label={label}
          />
          {!hasInk ? (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
              اینجا امضا کنید (با ماوس یا انگشت)
            </span>
          ) : null}
        </div>
        <input type="hidden" name={dataField} value={data} />
        <p className="text-[11px] text-muted-foreground">
          امضا به شکل تصویر همراه فرم ذخیره و در نسخه چاپی نمایش داده می‌شود.
        </p>
      </div>
    </div>
  );
}
