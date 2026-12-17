"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";

type ResendState = "idle" | "sending" | "sent" | "limited" | "error";

/** Whether the signed-in account is past its confirmation deadline. */
export function useConfirmationRequired(): boolean {
  const { user, token } = useAuth();
  // The cached profile can be minutes old; the deadline itself is not. A
  // ticking clock also brings the screen up the moment a deadline passes in
  // an open tab, without waiting for the next profile refresh.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  if (!user || !token || user.email_verified !== false) return false;
  if (user.verification_required) return true;
  const deadline = user.verification_deadline
    ? Date.parse(user.verification_deadline)
    : NaN;
  return Number.isFinite(deadline) && now >= deadline;
}

/**
 * Shown in place of the dashboard once an unconfirmed account passes the
 * deadline set by AgentCost's confirmation policy. Calm by design: nothing
 * has been lost, nothing has stopped, one click resolves it.
 */
export function EmailConfirmationGate() {
  const { user, logout, refreshUser } = useAuth();
  const [resend, setResend] = useState<ResendState>("idle");
  const [checking, setChecking] = useState(false);
  const [stillPending, setStillPending] = useState(false);
  const refreshed = useRef(false);

  // The cached profile may predate a confirmation made in another tab or
  // device; check once so nobody is shown this screen by mistake.
  useEffect(() => {
    if (refreshed.current) return;
    refreshed.current = true;
    refreshUser();
  }, [refreshUser]);

  if (!user) return null;

  const handleResend = async () => {
    if (resend === "sending") return;
    setResend("sending");
    try {
      await api.resendVerification(user.email);
      setResend("sent");
    } catch (err) {
      const limited = err instanceof Error && err.message.includes(" 429 ");
      setResend(limited ? "limited" : "error");
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    setStillPending(false);
    await refreshUser();
    setChecking(false);
    // If confirmed, the shell re-renders without this screen; if we are
    // still mounted afterwards, the address is still unconfirmed.
    setStillPending(true);
  };

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center py-12">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-neutral-500">
        Email confirmation
      </p>
      <h1 className="text-2xl font-semibold text-white">
        Confirm your email address to continue
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-neutral-400">
        We sent a confirmation link to{" "}
        <span className="break-all text-white">{user.email}</span>. Open it on
        any device and you&apos;ll be back in your dashboard straight away.
      </p>

      <div className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900/50 px-4 py-3.5 text-sm leading-relaxed text-neutral-400">
        Your projects, API keys and history are unchanged, and data sent from
        the SDK is still being recorded.
      </div>

      <div className="mt-8 space-y-3">
        <button
          type="button"
          onClick={handleResend}
          disabled={resend === "sending" || resend === "sent" || resend === "limited"}
          className="flex w-full items-center justify-center rounded-xl bg-white py-3 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:bg-white/40"
        >
          {resend === "sending" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : resend === "sent" || resend === "limited" ? (
            "Link sent"
          ) : (
            "Send a new link"
          )}
        </button>
        <button
          type="button"
          onClick={handleCheck}
          disabled={checking}
          className="flex w-full items-center justify-center rounded-xl border border-neutral-800 py-3 text-sm font-medium text-neutral-300 transition-colors hover:border-neutral-700 hover:text-white disabled:opacity-60"
        >
          {checking ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            "I've confirmed, continue"
          )}
        </button>
      </div>

      <div className="mt-4 min-h-5 text-center text-sm" aria-live="polite">
        {resend === "sent" && (
          <span className="text-neutral-400">
            Sent. It should arrive within a minute; check spam if not.
          </span>
        )}
        {resend === "limited" && (
          <span className="text-neutral-400">
            We&apos;ve sent several links recently. Use the newest one, or try
            again in an hour.
          </span>
        )}
        {resend === "error" && (
          <span className="text-red-400">
            We couldn&apos;t send the link. Please try again.
          </span>
        )}
        {stillPending && resend === "idle" && (
          <span className="text-neutral-400">
            Your address isn&apos;t confirmed yet. Use the link in the email,
            or send a new one.
          </span>
        )}
      </div>

      <p className="mt-10 text-center text-sm text-neutral-500">
        Wrong address or signed in to the wrong account?{" "}
        <button
          type="button"
          onClick={() => logout()}
          className="text-neutral-300 underline underline-offset-4 hover:text-white"
        >
          Sign out
        </button>
      </p>
    </div>
  );
}
