"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

type Status = "ready" | "working" | "done" | "failed";

function CancelSignupContent() {
  const token = useSearchParams().get("token");
  const [status, setStatus] = useState<Status>(token ? "ready" : "failed");

  // An explicit click, never on page load: mail scanners open links in emails,
  // and deleting an account must not depend on whether one did.
  const cancel = async () => {
    if (!token || status === "working") return;
    setStatus("working");
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/v1/auth/cancel-signup`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        },
      );
      setStatus(response.ok ? "done" : "failed");
    } catch {
      setStatus("failed");
    }
  };

  const primary =
    "flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-medium text-neutral-900 transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:bg-white/40";
  const secondary =
    "flex w-full items-center justify-center rounded-xl border border-neutral-800 py-3 text-sm font-medium text-neutral-300 transition-colors hover:border-neutral-700 hover:text-white";

  return (
    <div className="w-full max-w-sm px-4 py-8" aria-live="polite">
      <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-neutral-500">
        Account sign-up
      </p>

      {(status === "ready" || status === "working") && (
        <>
          <h1 className="text-2xl font-semibold text-white">Cancel this sign-up?</h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            Someone created an AgentCost account with your email address. If it
            wasn&rsquo;t you, cancel it. The account is deleted and your address is
            free to use.
          </p>
          <div className="mt-8 space-y-3">
            <button type="button" onClick={cancel} disabled={status === "working"} className={primary}>
              {status === "working" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              Cancel the sign-up
            </button>
            <Link href="/" className={secondary}>
              Keep it
            </Link>
          </div>
        </>
      )}

      {status === "done" && (
        <>
          <h1 className="text-2xl font-semibold text-white">Sign-up cancelled</h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            The account was deleted. You won&rsquo;t receive further emails about it.
          </p>
          <div className="mt-8">
            <Link href="/" className={secondary}>
              Go to agentcost.tech
            </Link>
          </div>
        </>
      )}

      {status === "failed" && (
        <>
          <h1 className="text-2xl font-semibold text-white">This link no longer works</h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-400">
            The account may already be confirmed or removed, or a newer email
            replaced this link. If someone is using your address, use{" "}
            <Link href="/auth/forgot-password" className="text-neutral-200 underline underline-offset-2">
              Forgot password
            </Link>{" "}
            to take the account over.
          </p>
        </>
      )}
    </div>
  );
}

export default function CancelSignupPage() {
  return (
    <Suspense fallback={null}>
      <CancelSignupContent />
    </Suspense>
  );
}
