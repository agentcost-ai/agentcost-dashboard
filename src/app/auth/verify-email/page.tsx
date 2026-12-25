"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { track } from "@/lib/analytics";

type Status = "verifying" | "confirmed" | "already" | "failed";
type ResendState = "idle" | "sending" | "sent" | "limited" | "error";

// How long the confirmation stays on screen before moving on. Long enough to
// read one line, short enough that nobody reaches for the button.
const CONTINUE_AFTER_MS = 1800;

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const {
    user,
    token: sessionToken,
    isLoading: authLoading,
    refreshUser,
  } = useAuth();
  const token = searchParams.get("token");

  const [status, setStatus] = useState<Status>("verifying");
  const [invitations, setInvitations] = useState(0);
  const [resend, setResend] = useState<ResendState>("idle");
  // Verification tokens are single-use: never let a re-render (or the auth
  // state resolving) trigger a second POST with the same token.
  const started = useRef(false);
  const hasSession = !!sessionToken;

  // Where "continue" leads: invitations are the usual reason someone was
  // asked to confirm, so a waiting one takes priority over the dashboard.
  const next = !hasSession
    ? "/auth/login?verified=true"
    : invitations > 0
      ? "/settings/team"
      : "/dashboard";

  useEffect(() => {
    // Wait for the stored session so we know where to send the user.
    if (authLoading || started.current) return;
    started.current = true;

    // Captured before the request: a used link opened by someone already
    // confirmed is not a failure worth alarming them about.
    const alreadyConfirmed = user?.email_verified === true;

    if (!token) {
      setStatus(alreadyConfirmed ? "already" : "failed");
      return;
    }

    const run = async () => {
      let ok = false;
      let setPasswordToken: string | null = null;
      try {
        // The session tells the server this browser created the account. Without
        // it, whoever chose the password may not own the inbox, so the server
        // clears it and returns a token for the owner to choose a new one.
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/v1/auth/verify-email`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
            },
            body: JSON.stringify({ token }),
          },
        );
        ok = response.ok;
        if (ok) {
          const body = await response.json().catch(() => null);
          setPasswordToken = body?.set_password_token ?? null;
        }
      } catch {
        ok = false;
      }

      if (!ok) {
        setStatus(alreadyConfirmed ? "already" : "failed");
        return;
      }

      track("email_verified");
      if (setPasswordToken) {
        router.replace(
          `/auth/reset-password?token=${encodeURIComponent(setPasswordToken)}&confirmed=1`,
        );
        return;
      }
      let waiting = 0;
      if (sessionToken) {
        // Sync the cached user so the dashboard notice disappears, and look
        // for invitations the user can now accept.
        await refreshUser();
        try {
          waiting = (await api.getPendingInvitations()).length;
        } catch {
          waiting = 0;
        }
      }
      setInvitations(waiting);
      setStatus("confirmed");
    };

    run();
    // refreshUser and user are read once by design; the ref guard above makes
    // re-runs a no-op anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, authLoading, sessionToken]);

  // Move on by itself after a successful confirmation, unless there are
  // invitations: those deserve a deliberate click, not a page that vanishes.
  useEffect(() => {
    if (status !== "confirmed" || invitations > 0) return;
    const timer = setTimeout(() => router.push(next), CONTINUE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [status, invitations, next, router]);

  const handleResend = async () => {
    if (!user?.email || resend === "sending") return;
    setResend("sending");
    try {
      await api.resendVerification(user.email);
      setResend("sent");
    } catch (err) {
      const limited = err instanceof Error && err.message.includes(" 429 ");
      setResend(limited ? "limited" : "error");
    }
  };

  const primary =
    "flex w-full items-center justify-center rounded-xl bg-white py-3 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:bg-white/40";
  const secondary =
    "flex w-full items-center justify-center rounded-xl border border-neutral-800 py-3 text-sm font-medium text-neutral-300 transition-colors hover:border-neutral-700 hover:text-white";

  return (
    <div className="w-full max-w-sm px-4 py-8" aria-live="polite">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-neutral-500">
        Email confirmation
      </p>

      {status === "verifying" && (
        <>
          <h1 className="text-2xl font-semibold text-white">
            Confirming your address
          </h1>
          <p className="mt-3 flex items-center gap-2 text-sm text-neutral-400">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            This only takes a moment.
          </p>
        </>
      )}

      {status === "confirmed" && (
        <>
          <h1 className="text-2xl font-semibold text-white">
            Your email is confirmed
          </h1>
          {invitations > 0 ? (
            <>
              <p className="mt-3 text-sm leading-relaxed text-neutral-400">
                {invitations === 1
                  ? "A project invitation is waiting for you."
                  : `${invitations} project invitations are waiting for you.`}{" "}
                You can accept now.
              </p>
              <div className="mt-8 space-y-3">
                <Link href="/settings/team" className={primary}>
                  Review {invitations === 1 ? "invitation" : "invitations"}
                </Link>
                <Link href="/dashboard" className={secondary}>
                  Go to dashboard
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="mt-3 text-sm leading-relaxed text-neutral-400">
                {hasSession
                  ? "Taking you back to your dashboard."
                  : "Sign in to continue."}
              </p>
              <div className="mt-8">
                <Link href={next} className={primary}>
                  {hasSession ? "Continue" : "Sign in"}
                </Link>
              </div>
            </>
          )}
        </>
      )}

      {status === "already" && (
        <>
          <h1 className="text-2xl font-semibold text-white">
            Already confirmed
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            Your email address was confirmed earlier, so this link is no
            longer needed.
          </p>
          <div className="mt-8">
            <Link href="/dashboard" className={primary}>
              Go to dashboard
            </Link>
          </div>
        </>
      )}

      {status === "failed" && (
        <>
          <h1 className="text-2xl font-semibold text-white">
            This link no longer works
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            Confirmation links work once, and only the most recent one is
            valid. {hasSession ? "Request a new link below." : "Sign in and we'll send you a new one."}
          </p>

          <div className="mt-8 space-y-3">
            {hasSession && user?.email ? (
              <>
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resend !== "idle" && resend !== "error"}
                  className={primary}
                >
                  {resend === "sending" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  ) : resend === "sent" || resend === "limited" ? (
                    "Link sent"
                  ) : (
                    "Send a new link"
                  )}
                </button>
                <ResendNote state={resend} email={user.email} />
                <Link href="/dashboard" className={secondary}>
                  Go to dashboard
                </Link>
              </>
            ) : (
              <Link href="/auth/login" className={primary}>
                Sign in
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function ResendNote({ state, email }: { state: ResendState; email: string }) {
  if (state === "sent") {
    return (
      <p className="text-center text-sm text-neutral-400">
        Sent to <span className="break-all text-white">{email}</span>. It
        should arrive within a minute.
      </p>
    );
  }
  if (state === "limited") {
    return (
      <p className="text-center text-sm text-neutral-400">
        We&apos;ve already sent several links to{" "}
        <span className="break-all text-white">{email}</span>. Use the newest
        one, or try again in an hour.
      </p>
    );
  }
  if (state === "error") {
    return (
      <p className="text-center text-sm text-red-400">
        We couldn&apos;t send the link. Please try again.
      </p>
    );
  }
  return null;
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-500" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
