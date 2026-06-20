"use client";

import { isGuest } from "@calorie/core";
import { useAuth } from "@/components/auth/AuthProvider";
import AccountMenu from "@/components/auth/AccountMenu";
import { Badge, Button, LeafIcon, SparklesIcon } from "@/components/ui";

/** Pretty, long-form date label, e.g. "Friday, June 20, 2026". */
function todayLabel(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** Sticky top app bar: wordmark + today's date + account / guest CTA. */
export default function Header({ onUpgrade }: { onUpgrade?: () => void }) {
  const { user, logout } = useAuth();
  const guest = isGuest(user);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 lg:px-8">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white shadow-glow-brand">
          <LeafIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-extrabold leading-none tracking-tight text-foreground">
            NutriTrack
          </p>
          <p className="mt-0.5 hidden truncate text-xs text-muted sm:block">
            {todayLabel()}
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {guest ? (
            <>
              <Badge tone="warning" className="hidden sm:inline-flex">
                Guest
              </Badge>
              <Button size="sm" onClick={onUpgrade}>
                <SparklesIcon className="h-4 w-4" />
                <span className="hidden sm:inline">Create account</span>
                <span className="sm:hidden">Sign up</span>
              </Button>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-lg px-2 py-1 text-2xs font-medium text-subtle transition-colors hover:text-foreground"
              >
                Exit
              </button>
            </>
          ) : (
            <AccountMenu />
          )}
        </div>
      </div>
    </header>
  );
}
