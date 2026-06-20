"use client";

import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "./cn";

const fieldBase =
  "w-full rounded-xl border border-border bg-surface-2 text-sm text-foreground placeholder:text-subtle transition-colors duration-150 focus:border-brand focus:bg-surface hover:border-border-strong disabled:opacity-50";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Optional leading icon node rendered inside the field. */
  leading?: ReactNode;
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, leading, invalid, ...props },
  ref
) {
  if (leading) {
    return (
      <div className="relative">
        <span
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-subtle"
          aria-hidden="true"
        >
          {leading}
        </span>
        <input
          ref={ref}
          className={cn(
            fieldBase,
            "h-10 pl-10 pr-3",
            invalid && "border-danger focus:border-danger",
            className
          )}
          {...props}
        />
      </div>
    );
  }
  return (
    <input
      ref={ref}
      className={cn(
        fieldBase,
        "h-10 px-3",
        invalid && "border-danger focus:border-danger",
        className
      )}
      {...props}
    />
  );
});

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      className={cn(
        fieldBase,
        "resize-none px-3 py-2.5 leading-relaxed",
        invalid && "border-danger focus:border-danger",
        className
      )}
      {...props}
    />
  );
});
