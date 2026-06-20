"use client";

import { useState } from "react";
import Image from "next/image";
import {
  checkEmail,
  checkPassword,
  type PublicUser,
} from "@calorie/core";
import {
  Button,
  Card,
  Input,
  LeafIcon,
  Tabs,
  type TabItem,
} from "@/components/ui";
import { useAuth } from "./AuthProvider";

type Mode = "login" | "signup";

const MODE_TABS: TabItem<Mode>[] = [
  { key: "login", label: "Log in" },
  { key: "signup", label: "Sign up" },
];

// ---------------------------------------------------------------------------
// Provider mark icons (kept inline; the shared icon set is monochrome line art)
// ---------------------------------------------------------------------------

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z"
      />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.78c.02 2.55 2.23 3.4 2.26 3.41-.02.06-.35 1.21-1.16 2.4-.7 1.03-1.43 2.05-2.58 2.07-1.13.02-1.49-.67-2.78-.67-1.29 0-1.69.65-2.76.69-1.11.04-1.95-1.11-2.66-2.14-1.45-2.1-2.56-5.95-1.07-8.54a4.13 4.13 0 0 1 3.49-2.13c1.09-.02 2.12.74 2.78.74.67 0 1.92-.91 3.24-.78.55.03 2.1.22 3.1 1.68-.08.05-1.85 1.08-1.83 3.22M14.23 4.5c.59-.71.99-1.7.88-2.69-.85.04-1.88.57-2.49 1.28-.55.63-1.03 1.64-.9 2.6.95.08 1.92-.48 2.51-1.19" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Shared field error helper
// ---------------------------------------------------------------------------

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs text-danger">{message}</p>;
}

function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
    >
      {message}
    </p>
  );
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

function LoginForm({
  onSuccess,
  onNeedsVerification,
}: {
  onSuccess: (user: PublicUser) => void;
  onNeedsVerification: (email: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailCheck = checkEmail(email);
  const pwEmpty = password.length === 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (!emailCheck.ok || pwEmpty) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (res.status === 403 && data.needsVerification) {
        onNeedsVerification(data.email ?? email);
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Could not log in.");
        return;
      }
      onSuccess(data.user as PublicUser);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="login-email" className="text-sm font-medium text-foreground">
          Email
        </label>
        <Input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          invalid={touched && !emailCheck.ok}
          onChange={(e) => setEmail(e.target.value)}
        />
        {touched && <FieldError message={emailCheck.message} />}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-password" className="text-sm font-medium text-foreground">
          Password
        </label>
        <Input
          id="login-password"
          type="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          invalid={touched && pwEmpty}
          onChange={(e) => setPassword(e.target.value)}
        />
        {touched && pwEmpty && <FieldError message="Password is required." />}
      </div>

      <FormError message={error} />

      <Button type="submit" fullWidth loading={submitting}>
        Log in
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Signup
// ---------------------------------------------------------------------------

function SignupForm({
  onNeedsVerification,
}: {
  onNeedsVerification: (email: string, devCode?: string) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailCheck = checkEmail(email);
  const pwCheck = checkPassword(password);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    setError(null);
    if (!emailCheck.ok || !pwCheck.ok) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name: name || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.error ??
          data.errors?.email ??
          data.errors?.password ??
          "Could not create account.";
        setError(msg);
        return;
      }
      onNeedsVerification(data.email ?? email, data.devCode);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label htmlFor="signup-name" className="text-sm font-medium text-foreground">
          Name <span className="text-subtle">(optional)</span>
        </label>
        <Input
          id="signup-name"
          type="text"
          autoComplete="name"
          placeholder="Jordan"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="signup-email" className="text-sm font-medium text-foreground">
          Email
        </label>
        <Input
          id="signup-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          invalid={touched && !emailCheck.ok}
          onChange={(e) => setEmail(e.target.value)}
        />
        {touched && <FieldError message={emailCheck.message} />}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="signup-password" className="text-sm font-medium text-foreground">
          Password
        </label>
        <Input
          id="signup-password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          invalid={touched && !pwCheck.ok}
          onChange={(e) => setPassword(e.target.value)}
        />
        {touched ? (
          <FieldError message={pwCheck.message} />
        ) : (
          <p className="text-xs text-subtle">
            Use 8+ characters with a letter and a number.
          </p>
        )}
      </div>

      <FormError message={error} />

      <Button type="submit" fullWidth loading={submitting}>
        Create account
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Verify
// ---------------------------------------------------------------------------

function VerifyForm({
  email,
  devCode,
  onSuccess,
  onBack,
}: {
  email: string;
  devCode?: string;
  onSuccess: (user: PublicUser) => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [shownDevCode, setShownDevCode] = useState(devCode);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (code.trim().length < 6) {
      setError("Enter the 6-digit code.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not verify.");
        return;
      }
      onSuccess(data.user as PublicUser);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resend() {
    setResending(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch("/api/auth/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (data.devCode) setShownDevCode(data.devCode);
      setInfo("A new code is on its way.");
    } catch {
      setError("Could not resend the code.");
    } finally {
      setResending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <p className="text-sm text-muted">
        We sent a 6-digit code to{" "}
        <span className="font-medium text-foreground">{email}</span>. Enter it
        below to finish.
      </p>

      {shownDevCode && (
        <p className="rounded-xl border border-info/40 bg-info/10 px-3 py-2 text-sm text-info">
          Dev code: <span className="font-bold tracking-widest">{shownDevCode}</span>
        </p>
      )}

      <div className="space-y-1.5">
        <label htmlFor="verify-code" className="text-sm font-medium text-foreground">
          Verification code
        </label>
        <Input
          id="verify-code"
          inputMode="numeric"
          maxLength={6}
          autoComplete="one-time-code"
          placeholder="123456"
          className="tracking-[0.5em] text-center"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
      </div>

      <FormError message={error} />
      {info && (
        <p className="rounded-xl border border-info/40 bg-info/10 px-3 py-2 text-sm text-info">
          {info}
        </p>
      )}

      <Button type="submit" fullWidth loading={submitting}>
        Verify & continue
      </Button>

      <div className="flex items-center justify-between text-sm">
        <button
          type="button"
          onClick={onBack}
          className="text-muted transition-colors hover:text-foreground"
        >
          Back
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={resending}
          className="font-medium text-brand-fg transition-colors hover:underline disabled:opacity-50"
        >
          {resending ? "Sending…" : "Resend code"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function AuthScreen() {
  const { refresh } = useAuth();
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<"form" | "verify">("form");
  const [verifyEmail, setVerifyEmail] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [guestLoading, setGuestLoading] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  async function handleAuthed() {
    // The session cookie is set server-side; re-fetch to update context, which
    // swaps this screen out for the app.
    await refresh();
  }

  async function continueAsGuest() {
    setGuestLoading(true);
    setGuestError(null);
    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (!res.ok) throw new Error("guest_failed");
      await refresh();
    } catch {
      setGuestError("Could not start a guest session. Please try again.");
      setGuestLoading(false);
    }
  }

  function startVerification(email: string, code?: string) {
    setVerifyEmail(email);
    setDevCode(code);
    setStep("verify");
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="overflow-hidden rounded-2xl border border-border shadow-card">
          <Image
            src="https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=640&q=70"
            alt="A colorful spread of fresh, healthy food"
            width={640}
            height={240}
            className="h-36 w-full object-cover"
            priority
            unoptimized
          />
        </div>
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/15 text-brand-fg">
            <LeafIcon className="h-7 w-7" />
          </span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              NutriTrack
            </h1>
            <p className="mt-1 text-sm text-muted">
              {step === "verify"
                ? "Verify your email to continue"
                : "Track calories, macros & meal prep"}
            </p>
          </div>
        </div>

        <Card className="p-6">
          {step === "verify" ? (
            <VerifyForm
              email={verifyEmail}
              devCode={devCode}
              onSuccess={handleAuthed}
              onBack={() => setStep("form")}
            />
          ) : (
            <div className="space-y-5">
              <Tabs
                aria-label="Authentication mode"
                items={MODE_TABS}
                value={mode}
                onChange={setMode}
              />

              {mode === "login" ? (
                <LoginForm
                  onSuccess={handleAuthed}
                  onNeedsVerification={(email) => startVerification(email)}
                />
              ) : (
                <SignupForm onNeedsVerification={startVerification} />
              )}

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="text-xs font-medium uppercase tracking-wide text-subtle">
                  or
                </span>
                <span className="h-px flex-1 bg-border" />
              </div>

              <div className="space-y-2">
                <a href="/api/auth/google" className="block">
                  <Button variant="secondary" fullWidth type="button">
                    <GoogleMark />
                    Continue with Google
                  </Button>
                </a>
                <a href="/api/auth/apple" className="block">
                  <Button variant="secondary" fullWidth type="button">
                    <AppleMark />
                    Continue with Apple
                  </Button>
                </a>
              </div>

              <div className="space-y-2 border-t border-border pt-4">
                <Button
                  variant="soft"
                  fullWidth
                  type="button"
                  loading={guestLoading}
                  onClick={continueAsGuest}
                >
                  Continue as guest
                </Button>
                <p className="text-center text-2xs text-subtle">
                  Try quick-add &amp; daily logging — no account needed.
                </p>
                {guestError && <FormError message={guestError} />}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
