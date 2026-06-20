import type { HTMLAttributes } from "react";
import { cn } from "./cn";

type Tone =
  | "brand"
  | "info"
  | "neutral"
  | "danger"
  | "success"
  | "warning";

const tones: Record<Tone, string> = {
  brand: "bg-brand/15 text-brand-fg",
  info: "bg-info/15 text-info",
  neutral: "bg-surface-hover text-muted",
  danger: "bg-danger/15 text-danger-fg",
  success: "bg-success/15 text-success-fg",
  warning: "bg-warning/15 text-warning-fg",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold uppercase tracking-wide",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}
