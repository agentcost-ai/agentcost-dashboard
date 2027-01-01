"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { PriceWatchError, requestPriceWatch } from "@/lib/price-watch";
import { FEATURED_MODELS } from "@/lib/agent-cost";

const EASE = [0.22, 1, 0.36, 1] as const;
const MAX_MODELS = 20;
const DEFAULT_PICKS = ["claude-sonnet-5-5", "gpt-5.5"];

/* ─────────────────────────────────────────────
   The close. Two ways out of the page, side by
   side: start now, or, if not yet, leave an
   address and hear only when a model you use
   changes price or gets a retirement date.
   ───────────────────────────────────────────── */
export function CTASection({ models = FEATURED_MODELS }: { models?: string[] }) {
  return (
    <section id="start" className="relative py-24 sm:py-32">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="relative grid overflow-hidden rounded-[32px] border border-white/8 bg-[#111113] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div
            aria-hidden
            className="pointer-events-none absolute -left-40 -top-40 size-[34rem] rounded-full bg-brand/20 blur-[120px]"
          />
          <div className="relative flex flex-col p-8 sm:p-12 lg:p-16">
            <span className="inline-flex w-fit items-center rounded-full border border-white/10 px-3.5 py-1 text-[12.5px] text-neutral-400">
              Ready now
            </span>
            <h2 className="font-display mt-7 max-w-[15ch] text-[2.6rem] font-medium leading-[0.98] tracking-[-0.045em] text-white sm:text-[4rem] lg:text-[4.75rem]">
              Start with the agent that costs the most.
            </h2>
            <p className="mt-6 max-w-[40ch] text-[17px] leading-7 text-neutral-400">
              Free hosted cloud, or the same MIT-licensed stack on your servers.
              Two minutes to the first priced call. No card.
            </p>
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-12">
              <Link
                href="/auth/register"
                onClick={() => track("click_signup", { location: "cta_section" })}
                className="group inline-flex items-center gap-2 rounded-full bg-brand px-7 py-3.5 text-[14px] font-medium text-ink transition-colors hover:bg-[#7dd3fc]"
              >
                Create a free account
                <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <a
                href="https://github.com/agentcost-ai/agentcost-sdk"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("github_clicked", { location: "cta_section" })}
                className="inline-flex items-center gap-2 rounded-full border border-white/12 px-7 py-3.5 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
              >
                Read the source on GitHub
              </a>
            </div>
          </div>

          <WatchForm models={models} />
        </div>
      </div>
    </section>
  );
}

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string };

/** `alone`: outside the homepage's closing card, where "Not yet?" answers nothing. */
export function WatchForm({ models, alone = false }: { models: string[]; alone?: boolean }) {
  const [picked, setPicked] = useState<string[]>(() => DEFAULT_PICKS.filter((m) => models.includes(m)));
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  const toggle = (m: string) =>
    setPicked((p) => (p.includes(m) ? p.filter((x) => x !== m) : p.length < MAX_MODELS ? [...p, m] : p));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!picked.length) {
      setState({ kind: "error", message: "Pick at least one model to watch." });
      return;
    }
    setState({ kind: "sending" });
    try {
      await requestPriceWatch(email.trim(), picked);
      track("price_watch_requested", { models: picked.length });
      setState({ kind: "sent", email: email.trim() });
    } catch (err) {
      setState({
        kind: "error",
        message: err instanceof PriceWatchError ? err.message : "Something went wrong. Try again in a minute.",
      });
    }
  };

  return (
    <div
      className={cn(
        "relative flex flex-col rounded-[24px] border border-white/8 bg-[#0a0a0b] p-7 text-white sm:p-10",
        !alone && "m-3 sm:m-4",
      )}
    >
      {!alone && (
        <span className="mb-7 inline-flex w-fit items-center rounded-full border border-white/10 px-3.5 py-1 text-[12.5px] text-neutral-400">
          Not yet?
        </span>
      )}
      <h3 className="font-display text-[2rem] font-medium leading-[1.04] tracking-[-0.035em] sm:text-[2.4rem]">
        Watch the models you pay for.
      </h3>
      <p className="mt-4 text-[15px] leading-6 text-neutral-400">
        One email when one of them changes price or gets a retirement date.
        Nothing else, and one click to stop.
      </p>

      <AnimatePresence mode="wait" initial={false}>
        {state.kind === "sent" ? (
          <motion.div
            key="sent"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: EASE }}
            className="mt-10 rounded-2xl bg-white p-6 text-ink"
            role="status"
          >
            <Check className="size-5" aria-hidden />
            <p className="mt-3 text-[17px] font-medium">Check your inbox.</p>
            <p className="mt-1.5 text-[14px] leading-6 text-ink/70">
              We sent a confirmation link to {state.email}. Nothing is watched until you press it.
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            onSubmit={submit}
            initial={false}
            exit={{ opacity: 0, y: -6 }}
            className="mt-8 flex flex-1 flex-col"
          >
            <fieldset>
              <legend className="text-[12px] text-neutral-500">
                Models · {picked.length} picked
              </legend>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {models.map((m) => {
                  const on = picked.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(m)}
                      className={cn(
                        "rounded-full px-2.5 py-1 font-mono text-[11.5px] transition-colors",
                        on ? "bg-white text-ink" : "bg-white/6 text-neutral-400 hover:bg-white/10 hover:text-white",
                      )}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-auto pt-8">
              <label htmlFor="watch-email" className="sr-only">
                Email address
              </label>
              <div className="flex rounded-full bg-white/6 p-1 ring-1 ring-white/10 focus-within:ring-white/40">
                <input
                  id="watch-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent px-4 text-[14px] text-white outline-none placeholder:text-neutral-600"
                />
                <button
                  type="submit"
                  disabled={state.kind === "sending"}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-[#7dd3fc] disabled:opacity-60"
                >
                  {state.kind === "sending" && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                  Watch
                </button>
              </div>
              {state.kind === "error" && (
                <p role="alert" className="mt-3 text-[13px] text-red-400">
                  {state.message}
                </p>
              )}
              <p className="mt-3 text-[12px] text-neutral-600">
                Used only for these alerts. See the{" "}
                <Link href="/privacy" className="underline underline-offset-2 hover:text-neutral-400">
                  privacy policy
                </Link>
                .
              </p>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
