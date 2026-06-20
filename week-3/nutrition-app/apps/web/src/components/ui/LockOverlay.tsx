"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";
import { LockIcon, SparklesIcon } from "./icons";
import { cn } from "./cn";

/**
 * Wraps premium content and, when `locked`, dims + blurs it behind a tasteful
 * "Sign up to unlock" overlay so guests are enticed rather than blocked.
 */
export function LockOverlay({
  locked,
  title = "A premium feature",
  description,
  ctaLabel = "Create a free account",
  onUpgrade,
  children,
  className,
}: {
  locked: boolean;
  title?: string;
  description?: string;
  ctaLabel?: string;
  onUpgrade?: () => void;
  children: ReactNode;
  className?: string;
}) {
  if (!locked) return <>{children}</>;

  return (
    <div className={cn("relative overflow-hidden rounded-2xl", className)}>
      <div
        aria-hidden="true"
        className="pointer-events-none select-none blur-[6px] saturate-[0.5] opacity-20"
      >
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-canvas/95 p-6 text-center backdrop-blur-md">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand/15 text-brand-fg ring-1 ring-brand/30">
          <LockIcon className="h-5 w-5" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {description && (
            <p className="mx-auto max-w-xs text-xs leading-relaxed text-muted">
              {description}
            </p>
          )}
        </div>
        {onUpgrade && (
          <Button size="sm" onClick={onUpgrade}>
            <SparklesIcon className="h-4 w-4" />
            {ctaLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
