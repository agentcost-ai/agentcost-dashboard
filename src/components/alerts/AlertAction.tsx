"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { PriceWatchError, confirmPriceWatch, unsubscribePriceWatch } from "@/lib/price-watch";

type Mode = "confirm" | "unsubscribe";

const COPY: Record<Mode, { title: string; body: string; button: string }> = {
  confirm: {
    title: "Confirm your model alerts",
    body: "Press the button and AgentCost will email you when a model you picked changes price or gets a retirement date.",
    button: "Confirm alerts",
  },
  unsubscribe: {
    title: "Stop model alerts",
    body: "Press the button and you won't get another price or retirement email from AgentCost.",
    button: "Unsubscribe",
  },
};

/* An explicit button, not an action on page load: mail scanners open links,
   and a confirm or unsubscribe must be the reader's own click. */
export function AlertAction({ mode }: { mode: Mode }) {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<
    { kind: "idle" } | { kind: "busy" } | { kind: "done"; models?: string[] } | { kind: "error"; message: string }
  >({ kind: "idle" });
  const copy = COPY[mode];

  const run = async () => {
    setState({ kind: "busy" });
    try {
      if (mode === "confirm") {
        const r = await confirmPriceWatch(token);
        setState({ kind: "done", models: r?.models });
      } else {
        await unsubscribePriceWatch(token);
        setState({ kind: "done" });
      }
    } catch (e) {
      setState({ kind: "error", message: e instanceof PriceWatchError ? e.message : "Something went wrong." });
    }
  };

  if (!token) {
    return (
      <Shell title="This link is incomplete">
        <p>Open the link from the email again, or copy the whole address into your browser.</p>
      </Shell>
    );
  }

  if (state.kind === "done") {
    return (
      <Shell title={mode === "confirm" ? "You're watching" : "You're unsubscribed"} done>
        {mode === "confirm" && state.models?.length ? (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {state.models.map((m) => (
              <li key={m} className="rounded-full bg-white px-2.5 py-1 font-mono text-[12px] text-ink">
                {m}
              </li>
            ))}
          </ul>
        ) : (
          <p>No more alerts will be sent to this address.</p>
        )}
        <Link href="/docs/models" className="mt-8 inline-block text-sm text-white underline underline-offset-4">
          See today&apos;s model prices →
        </Link>
      </Shell>
    );
  }

  return (
    <Shell title={copy.title}>
      <p>{copy.body}</p>
      <button
        type="button"
        onClick={run}
        disabled={state.kind === "busy"}
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-ink transition-colors hover:bg-neutral-200 disabled:opacity-60"
      >
        {state.kind === "busy" && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {copy.button}
      </button>
      {state.kind === "error" && (
        <p role="alert" className="mt-4 text-[14px] text-red-400">
          {state.message}
        </p>
      )}
    </Shell>
  );
}

function Shell({ title, done, children }: { title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-xl rounded-[28px] bg-[#141416] p-8 ring-1 ring-white/8 sm:p-12">
      {done && (
        <span className="mb-6 inline-flex size-10 items-center justify-center rounded-full bg-white text-ink">
          <Check className="size-5" aria-hidden />
        </span>
      )}
      <h1 className="font-display text-[2.2rem] leading-[1.05] tracking-[-0.015em] text-white">{title}</h1>
      <div className="mt-4 text-[15px] leading-6 text-neutral-400">{children}</div>
    </div>
  );
}
