"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem<T extends string> {
  key: T;
  label: string;
  icon?: ReactNode;
}

/**
 * Segmented tab control with roving-tabindex keyboard support and proper
 * `tablist`/`tab` ARIA roles. Purely presentational selection state is owned
 * by the parent (controlled).
 */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  size = "md",
  "aria-label": ariaLabel,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (key: T) => void;
  size?: "sm" | "md";
  "aria-label": string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKey(e: React.KeyboardEvent, index: number) {
    let next = index;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (index + 1) % items.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
      next = (index - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    else return;
    e.preventDefault();
    onChange(items[next].key);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex gap-1 rounded-xl border border-border bg-surface p-1"
    >
      {items.map((item, i) => {
        const active = item.key === value;
        return (
          <button
            key={item.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.key)}
            onKeyDown={(e) => handleKey(e, i)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150",
              size === "sm" ? "px-3 py-1.5 text-xs" : "px-3 py-2 text-sm",
              active
                ? "bg-brand text-white shadow-card"
                : "text-muted hover:bg-surface-hover hover:text-foreground"
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
