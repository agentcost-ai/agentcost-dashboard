"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

type Prefs = { email: string; product_emails: boolean };

type State =
  | { kind: "loading" }
  | { kind: "ready"; prefs: Prefs; changed: boolean }
  | { kind: "busy"; prefs: Prefs }
  | { kind: "invalid" }
  | { kind: "error"; prefs?: Prefs; message: string };

const API = process.env.NEXT_PUBLIC_API_URL;

/* Reading the state happens on load; changing it is always the reader's own
   click. Mail scanners open links, and must not unsubscribe anyone. Mail
   clients that support one-click unsubscribe call the API directly. */
function Preferences() {
  const params = useSearchParams();
  const u = params.get("u") ?? "";
  const t = params.get("t") ?? "";
  const query = `u=${encodeURIComponent(u)}&t=${encodeURIComponent(t)}`;
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!u || !t) {
      setState({ kind: "invalid" });
      return;
    }
    fetch(`${API}/v1/email-preferences?${query}`)
      .then(async (r) => {
        if (r.status === 404) return setState({ kind: "invalid" });
        if (!r.ok) throw new Error();
        setState({ kind: "ready", prefs: await r.json(), changed: false });
      })
      .catch(() =>
        setState({
          kind: "error",
          message: "We couldn't load your preferences. Please try again shortly.",
        }),
      );
  }, [u, t, query]);

  const change = async (prefs: Prefs) => {
    setState({ kind: "busy", prefs });
    const action = prefs.product_emails ? "unsubscribe" : "resubscribe";
    try {
      const r = await fetch(`${API}/v1/email-preferences/${action}?${query}`, {
        method: "POST",
      });
      if (!r.ok) throw new Error();
      setState({ kind: "ready", prefs: await r.json(), changed: true });
    } catch {
      setState({
        kind: "error",
        prefs,
        message: "That didn't go through. Please try again.",
      });
    }
  };

  if (state.kind === "loading") {
    return (
      <Card title="Email preferences">
        <p className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
        </p>
      </Card>
    );
  }

  if (state.kind === "invalid") {
    return (
      <Card title="This link isn't valid">
        <p>
          Open the link from the email again, or copy the whole address into
          your browser. If it still doesn&apos;t work, sign in and contact us
          from your account.
        </p>
      </Card>
    );
  }

  const prefs = "prefs" in state ? state.prefs : undefined;
  if (!prefs) {
    return (
      <Card title="Email preferences">
        <p role="alert" className="text-red-400">
          {state.kind === "error" ? state.message : null}
        </p>
      </Card>
    );
  }

  const subscribed = prefs.product_emails;
  const busy = state.kind === "busy";
  const justChanged = state.kind === "ready" && state.changed;

  return (
    <Card
      title={
        justChanged
          ? subscribed
            ? "You're subscribed again"
            : "You're unsubscribed"
          : "Product emails from AgentCost"
      }
    >
      <p>
        {subscribed ? (
          <>
            <span className="text-white">{prefs.email}</span> receives
            occasional product emails: help getting started, check-ins, and
            notes when an account has been quiet for a while.
          </>
        ) : (
          <>
            <span className="text-white">{prefs.email}</span> won&apos;t
            receive product emails from AgentCost.
          </>
        )}
      </p>
      <p className="mt-3">
        Emails about your account, such as sign-in links, security notices and
        the budget alerts you set up, are sent either way.
      </p>

      <button
        type="button"
        onClick={() => change(prefs)}
        disabled={busy}
        className={
          subscribed
            ? "mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-ink transition-colors hover:bg-neutral-200 disabled:opacity-60"
            : "mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium text-white ring-1 ring-white/20 transition-colors hover:ring-white/40 disabled:opacity-60"
        }
      >
        {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {subscribed ? "Unsubscribe from product emails" : "Subscribe again"}
      </button>

      {state.kind === "error" && (
        <p role="alert" className="mt-4 text-[14px] text-red-400">
          {state.message}
        </p>
      )}

      <Link
        href="/dashboard"
        className="mt-10 block text-sm text-neutral-400 underline underline-offset-4 hover:text-white"
      >
        Go to your dashboard
      </Link>
    </Card>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-xl rounded-[28px] bg-[#141416] p-8 ring-1 ring-white/8 sm:p-12">
      <h1 className="font-display text-[2.2rem] leading-[1.05] tracking-[-0.015em] text-white">
        {title}
      </h1>
      <div className="mt-4 text-[15px] leading-6 text-neutral-400">{children}</div>
    </div>
  );
}

export default function EmailPreferencesPage() {
  return (
    <Suspense>
      <Preferences />
    </Suspense>
  );
}
