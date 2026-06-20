"use client";

export default function Spinner({ label }: { label?: string }) {
  return (
    <div
      className="flex items-center justify-center gap-2 py-6 text-sm text-muted"
      role="status"
    >
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-brand"
        aria-hidden="true"
      />
      <span>{label ?? "Looking up nutrition..."}</span>
    </div>
  );
}
