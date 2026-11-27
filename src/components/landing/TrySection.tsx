"use client";

import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import {
  SCENARIOS,
  formatUsd,
  monthlyCost,
  runCost,
  runTokens,
  type ModelRates,
} from "@/lib/agent-cost";
import { SectionHead } from "./SectionHead";

const EASE = [0.22, 1, 0.36, 1] as const;

export type TeamAgent = {
  name: string;
  cost: number;
  change: number | null;
  note: string | null;
};

export type TeamSnapshot = {
  total: number;
  change: number | null;
  agents: TeamAgent[];
};

type RoleId = "coding" | "agent" | "owner";

const ROLES: { id: RoleId; tab: string; title: string; line: string; tag: string }[] = [
  {
    id: "coding",
    tab: "I use Claude Code or Codex",
    title: "What were your sessions worth?",
    line: "Priced from the logs Claude Code, Codex and Antigravity already keep on your machine. No key, nothing sent.",
    tag: "No account",
  },
  {
    id: "agent",
    tab: "I’m building an agent",
    title: "What will a run cost a month?",
    line: "Today’s rates for your kind of agent, and the same run on the models that would cost less.",
    tag: "Live prices",
  },
  {
    id: "owner",
    tab: "I own the AI bill",
    title: "What does a team see in a week?",
    line: "Spend by agent, what moved, and what to fix first, on a real demo project you can click through.",
    tag: "Live demo",
  },
];

/* ─────────────────────────────────────────────
   Try it on your numbers. Three visitors, three
   answers, none of them behind a signup. A pill
   switch picks who you are; one card answers.
   ───────────────────────────────────────────── */
export function TrySection({ models, team }: { models: ModelRates[]; team: TeamSnapshot }) {
  const [role, setRole] = useState<RoleId>("coding");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = ROLES.find((r) => r.id === role)!;

  const choose = (id: RoleId) => {
    if (id === role) return;
    setRole(id);
    track("try_role_selected", { role: id });
  };

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (i + delta + ROLES.length) % ROLES.length;
    choose(ROLES[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <section id="try" className="relative py-28 sm:py-36">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHead
          label="Try it on your numbers"
          title="Before you sign up,"
          muted="see what you’d find."
          sub="Pick the one that sounds like you. Every answer uses live model prices or runs on your own machine."
        />

        <div className="mt-12 flex justify-center">
          <div
            role="tablist"
            aria-label="Who are you?"
            className="inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-white/10 bg-white/[0.03] p-1"
          >
            {ROLES.map((r, i) => {
              const on = r.id === role;
              return (
                <button
                  key={r.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  role="tab"
                  id={`try-tab-${r.id}`}
                  aria-selected={on}
                  aria-controls="try-panel"
                  tabIndex={on ? 0 : -1}
                  onClick={() => choose(r.id)}
                  onKeyDown={(e) => onKey(e, i)}
                  className={cn(
                    "relative shrink-0 whitespace-nowrap rounded-full px-4 py-2.5 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/40 sm:px-5 sm:text-[14px]",
                    on ? "text-ink" : "text-neutral-400 hover:text-white",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="try-pill"
                      className="absolute inset-0 rounded-full bg-white"
                      transition={{ duration: 0.45, ease: EASE }}
                      aria-hidden
                    />
                  )}
                  <span className="relative">{r.tab}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="try-panel"
          role="tabpanel"
          aria-labelledby={`try-tab-${role}`}
          className="mx-auto mt-8 max-w-6xl overflow-hidden rounded-[28px] border border-white/8 bg-[#111113]"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={role}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
            >
              <div className="flex flex-col p-7 sm:p-10">
                <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/[0.05] px-3 py-1 text-[12px] text-neutral-300">
                  <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                  {current.tag}
                </span>
                <h3 className="font-display mt-7 max-w-[16ch] text-[1.9rem] font-medium leading-[1.05] tracking-[-0.035em] text-white sm:text-[2.4rem]">
                  {current.title}
                </h3>
                <p className="mt-4 max-w-[40ch] text-[15px] leading-6 text-neutral-400">{current.line}</p>
                <div className="mt-auto pt-10">
                  {role === "coding" && (
                    <Actions
                      primary={{ href: "/auth/register", label: "Track every session, free", loc: "try_coding" }}
                      secondary={{ href: "/docs/coding-agents", label: "Guardrails that block" }}
                    />
                  )}
                  {role === "agent" && (
                    <Actions
                      primary={{ href: "/auth/register", label: "Measure the real number", loc: "try_agent" }}
                      secondary={{ href: "/ai-agent-cost-calculator", label: "Tune every assumption" }}
                    />
                  )}
                  {role === "owner" && (
                    <Actions
                      primary={{ href: "/demo?src=try_owner", label: "Open the live demo" }}
                      secondary={{ href: "/auth/register", label: "Start with your data", loc: "try_owner" }}
                    />
                  )}
                </div>
              </div>

              <div className="min-w-0 border-t border-white/8 lg:border-l lg:border-t-0">
                {role === "coding" && <CodingPanel />}
                {role === "agent" && <AgentPanel models={models} />}
                {role === "owner" && <OwnerPanel team={team} />}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/* ── Shared ─────────────────────────────────────────────────────────── */

type Act = { href: string; label: string; loc?: string };

function Actions({ primary, secondary }: { primary: Act; secondary: Act }) {
  const signup = (a: Act) => (a.loc ? () => track("click_signup", { location: a.loc! }) : undefined);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Link
        href={primary.href}
        onClick={signup(primary)}
        className="inline-flex items-center rounded-full bg-white px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
      >
        {primary.label}
      </Link>
      <Link
        href={secondary.href}
        onClick={signup(secondary)}
        className="group inline-flex items-center gap-1 rounded-full border border-white/12 px-5 py-2.5 text-[14px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
      >
        {secondary.label}
        <ArrowUpRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-[12px] text-neutral-500", className)}>{children}</p>;
}

/* ── 01 · Coding agents: what the dry run reports ───────────────────── */

const DRY_RUN = "pip install agentcost && agentcost sync --dry-run";

/* The figures agentcost sync --dry-run prints (agentcost-sdk/agentcost/cli.py,
   _print_sync), laid out as a result rather than a terminal. Example numbers;
   keep the fields in step with the CLI. */
const EXAMPLE = {
  total: 370.58,
  sources: [
    { name: "Claude Code", sessions: 41, calls: 2418, cost: 312.46, models: [["claude-opus-5", 241.8], ["claude-sonnet-5-5", 70.66]] },
    { name: "Codex", sessions: 12, calls: 655, cost: 58.12, models: [["gpt-5.5", 58.12]] },
  ] as { name: string; sessions: number; calls: number; cost: number; models: [string, number][] }[],
};

function CodingPanel() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(DRY_RUN);
      setCopied(true);
      track("sdk_install_started", { location: "try_coding" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard refused (permissions, insecure context): the text is selectable.
    }
  };

  return (
    <div className="flex h-full flex-col p-7 sm:p-10">
      <button
        type="button"
        onClick={copy}
        className="group flex w-full items-center justify-between gap-4 rounded-full border border-white/10 bg-black/40 py-2 pl-5 pr-2 text-left transition-colors hover:border-white/20"
      >
        <span className="min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[12.5px] text-neutral-200 sm:text-[13px]">
          <span className="select-none text-neutral-600">$ </span>
          {DRY_RUN}
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-[12px] text-neutral-300 group-hover:bg-white/12">
          {copied ? <Check className="size-3.5 text-emerald-400" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy"}
        </span>
      </button>

      <Label className="mt-9">Example: last 30 days, at API rates</Label>
      <p className="font-display mt-2 text-[3.5rem] font-medium leading-none tracking-[-0.045em] text-white tabular-nums sm:text-[4.25rem]">
        {formatUsd(EXAMPLE.total)}
      </p>

      <div className="mt-8 divide-y divide-white/8 border-y border-white/8">
        {EXAMPLE.sources.map((s) => (
          <div key={s.name} className="py-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-[14px] font-medium text-white">{s.name}</span>
              <span className="text-[14px] text-white tabular-nums">{formatUsd(s.cost)}</span>
            </div>
            <p className="mt-0.5 text-[12.5px] text-neutral-500 tabular-nums">
              {s.calls.toLocaleString("en-US")} calls · {s.sessions} sessions
            </p>
            <ul className="mt-2.5 space-y-1">
              {s.models.map(([m, c]) => (
                <li key={m} className="flex justify-between gap-4 font-mono text-[12px] text-neutral-400">
                  <span className="truncate">{m}</span>
                  <span className="tabular-nums">{formatUsd(c)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[12.5px] leading-5 text-neutral-500">
        On a subscription, this is what the usage is worth, not a bill.
      </p>
    </div>
  );
}

/* ── 02 · Building an agent: the calculator, in place ───────────────── */

const VOLUMES = [100, 1_000, 10_000, 50_000];
const volumeLabel = (n: number) => (n >= 1000 ? `${n / 1000}k` : String(n));

function pickDefault(models: ModelRates[]): string {
  return models.find((m) => m.model_name === "claude-sonnet-5-5")?.model_name ?? models[0]?.model_name ?? "";
}

const money = (n: number) => (Math.abs(n) >= 100 ? `$${Math.round(Math.abs(n)).toLocaleString("en-US")}` : formatUsd(Math.abs(n)));

function AgentPanel({ models }: { models: ModelRates[] }) {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[1].id);
  const [modelName, setModelName] = useState(() => pickDefault(models));
  const [volume, setVolume] = useState(1_000);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const selected = models.find((m) => m.model_name === modelName) ?? models[0];

  const result = useMemo(() => {
    if (!selected) return null;
    const priced = models
      .map((m) => {
        const perRun = runCost(scenario.workload, m).total;
        return { model: m, perRun, month: monthlyCost(perRun, volume) };
      })
      .sort((a, b) => b.month - a.month);
    const mine = priced.find((p) => p.model.model_name === selected.model_name)!;
    const cheaper = priced.filter((p) => p.month < mine.month);
    const others = (cheaper.length ? cheaper : priced.filter((p) => p !== mine)).slice(0, 4);
    const tokens = runTokens(scenario.workload);
    const growthShare = tokens.input ? Math.round((tokens.growthInput / tokens.input) * 100) : 0;
    return { mine, others, growthShare };
  }, [models, scenario, selected, volume]);

  if (!selected || !result) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-10 text-center">
        <p className="text-neutral-300">Prices are refreshing.</p>
        <Link href="/ai-agent-cost-calculator" className="rounded-full bg-white px-5 py-2.5 text-[14px] font-medium text-ink">
          Open the calculator
        </Link>
      </div>
    );
  }

  const { mine, others, growthShare } = result;

  return (
    <div className="flex h-full flex-col p-7 sm:p-10">
      <div className="flex flex-wrap gap-2">
        <Pills
          options={SCENARIOS.map((s) => ({ id: s.id, label: s.name.replace(" agent", "") }))}
          value={scenarioId}
          onChange={(id) => {
            setScenarioId(id);
            track("try_agent_scenario", { scenario: id });
          }}
        />
        <Pills
          options={VOLUMES.map((v) => ({ id: String(v), label: `${volumeLabel(v)}/day` }))}
          value={String(volume)}
          onChange={(v) => setVolume(Number(v))}
        />
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Model</span>
        <select
          value={selected.model_name}
          onChange={(e) => {
            setModelName(e.target.value);
            track("try_agent_model", { model: e.target.value });
          }}
          className="h-10 w-full rounded-full border border-white/10 bg-black/40 px-4 font-mono text-[13px] text-neutral-100 outline-none transition-colors hover:border-white/20 focus-visible:border-white/40"
        >
          {models.map((m) => (
            <option key={m.model_name} value={m.model_name}>
              {m.model_name}
            </option>
          ))}
        </select>
      </label>

      <Label className="mt-9">{scenario.description}</Label>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
        <span className="font-display text-[3.5rem] font-medium leading-none tracking-[-0.045em] text-white tabular-nums sm:text-[4.25rem]">
          {formatUsd(mine.month)}
        </span>
        <span className="text-[15px] text-neutral-500">a month</span>
      </p>
      <p className="mt-2 text-[12.5px] text-neutral-500 tabular-nums">
        {formatUsd(mine.perRun)} a run · {volume.toLocaleString("en-US")} runs a day
      </p>

      <ul className="mt-8 divide-y divide-white/8 border-y border-white/8">
        {others.map((r) => {
          const diff = r.month - mine.month;
          return (
            <li key={r.model.model_name} className="flex items-center justify-between gap-4 py-3">
              <span className="truncate font-mono text-[12.5px] text-neutral-300">{r.model.model_name}</span>
              <span className="flex shrink-0 items-center gap-3 tabular-nums">
                <span className="text-[13px] text-neutral-500">{money(r.month)}</span>
                <span
                  className={cn(
                    "min-w-[4.5rem] rounded-full px-2.5 py-0.5 text-center text-[12px] font-medium",
                    diff < 0 ? "bg-brand/12 text-brand" : "bg-white/6 text-neutral-400",
                  )}
                >
                  {diff < 0 ? "−" : "+"}
                  {money(diff)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[12.5px] leading-5 text-neutral-500">
        {growthShare}% of this run’s input is earlier steps re-sent as context. A cheaper model is not always an
        equal one; your real calls show which steps can move.
      </p>
    </div>
  );
}

function Pills({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-full border border-white/10 bg-black/40 p-0.5">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12.5px] transition-colors",
              on ? "bg-white text-ink" : "text-neutral-400 hover:text-white",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── 03 · Owns the bill: the demo project's real Overview ───────────── */

function OwnerPanel({ team }: { team: TeamSnapshot }) {
  const flagged = team.agents.find((a) => a.note);
  return (
    <div className="flex h-full flex-col">
      <div className="min-w-0 overflow-hidden pl-7 pt-7 sm:pl-10 sm:pt-10">
        <div className="overflow-hidden rounded-tl-2xl border-l border-t border-white/10 bg-[#0b0b0d] p-1.5 pb-0 pr-0">
          <img
            src="/landing/overview-week.webp"
            width={1640}
            height={849}
            alt="Demo Overview page: $880.25 spent in the last 7 days, up 5.6%, and $1,659.05 a month of recoverable spend across 5 optimizations."
            loading="lazy"
            decoding="async"
            className="block h-auto w-[720px] max-w-none rounded-tl-[11px] sm:w-[900px]"
          />
        </div>
      </div>
      {flagged && (
        <div className="border-t border-white/8 px-7 py-5 sm:px-10">
          <p className="flex items-center gap-2 text-[12px] text-brand">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden />
            Worth a look this week
          </p>
          <p className="mt-1.5 text-[14px] leading-6 text-neutral-300">
            <span className="font-mono text-[13px] text-white">{flagged.name}</span>: {flagged.note}
          </p>
        </div>
      )}
    </div>
  );
}
