import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Ban, Eye } from "lucide-react";
import { SectionHead } from "./SectionHead";

/* ─────────────────────────────────────────────
   Runtime limits: what a guardrail does before
   the call. The three outcomes are the demo
   project's own week (demoLimitDecisions and the
   demo guardrails in lib/demo/demoData.ts), so a
   visitor who opens the demo's Guardrails page finds them.
   Keep the numbers in step with that file.
   ───────────────────────────────────────────── */

const OUTCOMES = [
  {
    icon: ArrowDownRight,
    verb: "Switched",
    agent: "support-triage-agent",
    rule: "Up to $0.05 a run, then switch model",
    what: "212 runs reached their limit. Each one finished on gpt-4o-mini instead of failing.",
    figure: "$6.84",
    figureNote: "not spent",
    tone: "text-brand",
  },
  {
    icon: Ban,
    verb: "Stopped",
    agent: "research-agent",
    rule: "Up to 8 tool calls a run, then stop",
    what: "24 runs looped past eight searches. The next call was refused before it reached the provider.",
    figure: "$3.12",
    figureNote: "not spent",
    tone: "text-white",
  },
  {
    icon: Eye,
    verb: "Watched",
    agent: "email-drafter",
    rule: "Read-only, set to record first",
    what: "Called send_email 119 times on a read-only rule. Every call is on record; one click turns watching into stopping.",
    figure: "119",
    figureNote: "breaches recorded",
    tone: "text-neutral-300",
  },
];

const HOW: Array<[string, string]> = [
  [
    "Decided in your process",
    "The Python and TypeScript SDKs hold your limits in memory and check each call before it is sent. No call waits on AgentCost.",
  ],
  [
    "Claude Code and Codex too",
    "Connect a machine with --enforce and a prompt or tool that breaks a limit is refused before it runs.",
  ],
  [
    "Try a rule before it bites",
    "Check any limit against the last seven days first, start it in record-only mode, and pause an agent in one click.",
  ],
];

export function LimitsSection() {
  return (
    <section id="limits" className="relative py-28 sm:py-36">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHead
          label="Runtime limits"
          title="Limits that act before the call."
          muted="Not an alert after the bill."
          sub="Set which models and tools each agent may use, and what one run may cost. When an agent tries more, the call is stopped or switched to a cheaper model before it reaches the provider."
        />

        <div className="mt-16 grid grid-cols-1 gap-4 lg:mt-20 lg:grid-cols-12">
          <figure className="min-w-0 overflow-hidden rounded-[28px] border border-white/8 bg-[#111113] lg:col-span-7">
            <figcaption className="flex items-center justify-between gap-4 px-7 pt-7 sm:px-9 sm:pt-9">
              <span>
                <span className="block text-[15px] font-medium text-white">One week, three agents</span>
                <span className="mt-1 block text-[14px] text-neutral-500">What their limits did in the demo project.</span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-[12px] text-neutral-300">
                <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                Guardrails page
              </span>
            </figcaption>

            <ol className="mt-7 divide-y divide-white/6 border-t border-white/6">
              {OUTCOMES.map(({ icon: Icon, verb, agent, rule, what, figure, figureNote, tone }) => (
                <li key={agent} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 px-7 py-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:px-9">
                  <span className="flex size-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03]">
                    <Icon size={17} className={tone} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-baseline gap-x-2.5">
                      <span className={`text-[15px] font-medium ${tone}`}>{verb}</span>
                      <span className="font-mono text-[13.5px] text-neutral-300">{agent}</span>
                    </p>
                    <p className="mt-1 text-[13px] text-neutral-500">{rule}</p>
                    <p className="mt-2.5 text-[14px] leading-6 text-neutral-400">{what}</p>
                  </div>
                  <p className="col-start-2 sm:col-start-3 sm:text-right">
                    <span className="font-display block text-[1.75rem] font-medium leading-none tracking-[-0.03em] text-white tabular-nums">
                      {figure}
                    </span>
                    <span className="mt-1 block text-[12.5px] text-neutral-500">{figureNote}</span>
                  </p>
                </li>
              ))}
            </ol>
          </figure>

          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            {HOW.map(([title, body]) => (
              <div key={title} className="flex-1 rounded-[22px] border border-white/8 bg-[#111113] px-7 py-6">
                <p className="text-[15px] font-medium text-white">{title}</p>
                <p className="mt-1.5 text-[14px] leading-6 text-neutral-500">{body}</p>
              </div>
            ))}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/demo?src=limits&to=/guardrails"
                className="inline-flex items-center rounded-full bg-white px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
              >
                See it in the demo
              </Link>
              <Link
                href="/docs/sdk#runtime-limits"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
              >
                How limits work
                <ArrowUpRight size={15} aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
