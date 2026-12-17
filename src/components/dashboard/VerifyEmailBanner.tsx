"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";

const DISMISS_KEY = "agentcost_verify_banner_dismissed";

type ResendState = "idle" | "sending" | "sent" | "limited" | "error";

/**
 * Dismissible reminder shown across dashboard pages while the signed-in
 * user's email is unverified. Unverified users keep full use of their own
 * projects; verification is what lets them act on anything addressed to
 * their email, such as team invitations. The copy says so, so the request
 * reads as a reason rather than a chore.
 *
 * Mounted once in the dashboard shell. Dismissal lasts for the session.
 */
export function VerifyEmailBanner() {
  const { user, token } = useAuth();
  // Lazy init keeps sessionStorage out of SSR; the banner only ever renders
  // client-side anyway (the auth user resolves after hydration).
  const [dismissed, setDismissed] = useState(
    () =>
      typeof window !== "undefined" &&
      sessionStorage.getItem(DISMISS_KEY) === "true",
  );
  const [resendState, setResendState] = useState<ResendState>("idle");

  // Real session only (the demo's synthetic user has no token) and only while
  // the backend explicitly reports the email as unverified.
  if (!user || !token || user.email_verified !== false || dismissed) {
    return null;
  }

  const handleResend = async () => {
    if (resendState === "sending") return;
    setResendState("sending");
    try {
      await api.resendVerification(user.email);
      setResendState("sent");
    } catch (err) {
      // The API allows three links per address per hour.
      const limited = err instanceof Error && err.message.includes(" 429 ");
      setResendState(limited ? "limited" : "error");
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, "true");
    setDismissed(true);
  };

  const status: Partial<Record<ResendState, { text: string; tone: string }>> = {
    sent: { text: "New link sent", tone: "text-emerald-400" },
    limited: {
      text: "Link already sent. Check your inbox, or try again in an hour",
      tone: "text-neutral-400",
    },
    error: { text: "Couldn't send. Try again", tone: "text-red-400" },
  };
  const note = status[resendState];

  // Present while AgentCost's confirmation policy gives this account a
  // deadline. Formatted in the reader's own locale and time zone.
  const deadline = user.verification_deadline
    ? new Date(user.verification_deadline).toLocaleDateString(undefined, {
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <div
      role="status"
      className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-neutral-800 bg-neutral-900/60 px-4 py-2.5 print:hidden"
    >
      <span
        aria-hidden
        className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400"
      />
      <p className="min-w-0 flex-1 text-[13px] leading-relaxed text-neutral-400">
        <span className="text-neutral-200">
          {deadline
            ? `Please confirm your email address by ${deadline}.`
            : "Confirm your email address."}
        </span>{" "}
        We sent a link to{" "}
        <span className="break-all text-neutral-200">{user.email}</span>.
        {deadline
          ? " After that date, we'll ask you to confirm before you continue to the dashboard."
          : " Confirming lets you join projects your team invites you to."}
      </p>
      <div className="flex items-center gap-3">
        {note ? (
          <span className={`text-[13px] ${note.tone}`}>{note.text}</span>
        ) : null}
        {resendState !== "sent" && resendState !== "limited" && (
          <button
            type="button"
            onClick={handleResend}
            disabled={resendState === "sending"}
            className="text-[13px] font-medium text-white underline decoration-neutral-600 underline-offset-4 transition-colors hover:decoration-white disabled:opacity-50"
          >
            {resendState === "sending" ? "Sending…" : "Resend link"}
          </button>
        )}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="rounded p-1 text-neutral-500 transition-colors hover:text-white"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
