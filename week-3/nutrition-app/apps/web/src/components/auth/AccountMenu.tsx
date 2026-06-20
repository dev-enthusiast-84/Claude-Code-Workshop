"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import SettingsPanel from "@/components/SettingsPanel";
import { useAuth } from "./AuthProvider";

/** Header account control: shows the signed-in email and a log-out action. */
export default function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!user) return null;

  const initial = (user.name || user.email).charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-8 w-8 items-center justify-center rounded-full bg-brand/15 text-sm font-semibold text-brand-fg transition-colors hover:bg-brand/25"
        title={user.email}
      >
        {initial}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-xl border border-border bg-surface p-3 shadow-elevated"
        >
          <div className="mb-3 space-y-0.5 px-1">
            {user.name && (
              <p className="truncate text-sm font-semibold text-foreground">
                {user.name}
              </p>
            )}
            <p className="truncate text-xs text-muted">{user.email}</p>
            <p className="text-xs text-subtle capitalize">
              {user.provider} account
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            className="mb-2"
            onClick={() => {
              setOpen(false);
              setSettingsOpen(true);
            }}
          >
            Profile &amp; settings
          </Button>
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            Log out
          </Button>
        </div>
      )}

      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
