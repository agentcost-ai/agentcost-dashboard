"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { SectionHead } from "./SectionHead";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ─────────────────────────────────────────────
   How it works. Pick your stack; three step
   cards: the exact code as a diff (+ lines are
   the ones AgentCost adds), then the real
   dashboard page it lands in.
   ───────────────────────────────────────────── */

type Line = { t: string; add?: boolean };
type Visual =
  | { kind: "code"; file: string; lines: Line[] }
  | { kind: "screen"; src: string; w: number; h: number; alt: string };
type Step = { title: string; body: string; visual: Visual };
type StackId = "python" | "typescript" | "coding";

const STACKS: { id: StackId; label: string; install: string }[] = [
  { id: "python", label: "Python", install: "pip install agentcost" },
  { id: "typescript", label: "TypeScript", install: "npm install @agentcost/sdk" },
  { id: "coding", label: "Claude Code · Codex", install: "pip install agentcost" },
];

const STEPS: Record<StackId, Step[]> = {
  python: [
    {
      title: "Install, then init once",
      body: "Call init before your clients are created. OpenAI, Anthropic, Gemini and LangChain calls are priced from then on. Your code, and what it returns, stays the same.",
      visual: {
        kind: "code",
        file: "agent.py",
        lines: [
          { t: "from agentcost import track_costs", add: true },
          { t: "from openai import OpenAI" },
          { t: "" },
          { t: 'track_costs.init(api_key="sk_...", project_id="your-project-id")', add: true },
          { t: "" },
          { t: "client = OpenAI()" },
          { t: "client.chat.completions.create(" },
          { t: '    model="gpt-5.5",' },
          { t: '    messages=[{"role": "user", "content": ticket}],' },
          { t: ")" },
          { t: "# priced and sent in the background" },
        ],
      },
    },
    {
      title: "Name the work",
      body: "Wrap a run to get its cost per run, per step and per tool, and to see loops. Optional: an unnamed call is still priced, just not attributed.",
      visual: {
        kind: "code",
        file: "agent.py",
        lines: [
          { t: 'with track_costs.agent("support-triage-agent"):', add: true },
          { t: '    with track_costs.workflow("support-triage"):', add: true },
          { t: "" },
          { t: '        with track_costs.step("classify"):', add: true },
          { t: "            queue = classify(ticket)" },
          { t: "" },
          { t: '        with track_costs.tool("search_docs"):', add: true },
          { t: "            docs = search_docs(ticket)" },
          { t: "" },
          { t: '        with track_costs.step("draft_reply"):', add: true },
          { t: "            reply = draft(ticket, docs)" },
        ],
      },
    },
    {
      title: "See where it went",
      body: "Spend by agent, model, workflow and step, what moved, and what to change. Also as a weekly PDF for finance, or ask from Claude or Cursor through the MCP server.",
      visual: {
        kind: "screen",
        src: "/landing/overview-week.webp",
        w: 1640,
        h: 849,
        alt: "The demo project's Overview: $880.25 spent in 7 days, up 5.6%, and $1,659.05 a month of recoverable spend.",
      },
    },
  ],
  typescript: [
    {
      title: "Install, then wrap each client",
      body: "Init once and wrap the clients you want tracked: OpenAI, Anthropic, Gemini, LangChain or the Vercel AI SDK. Calls, streams and errors behave exactly as before.",
      visual: {
        kind: "code",
        file: "agent.ts",
        lines: [
          { t: 'import OpenAI from "openai";' },
          { t: 'import * as agentcost from "@agentcost/sdk";', add: true },
          { t: "" },
          { t: "// reads AGENTCOST_API_KEY and AGENTCOST_PROJECT_ID", add: true },
          { t: "agentcost.init();", add: true },
          { t: "" },
          { t: "const client = agentcost.instrumentOpenAI(new OpenAI());", add: true },
          { t: "" },
          { t: "await client.chat.completions.create({" },
          { t: '  model: "gpt-5.5",' },
          { t: '  messages: [{ role: "user", content: ticket }],' },
          { t: "});" },
        ],
      },
    },
    {
      title: "Name the work",
      body: "Wrap a run to get its cost per run, per step and per tool. Context follows async calls, so concurrent requests never share attribution.",
      visual: {
        kind: "code",
        file: "agent.ts",
        lines: [
          { t: 'await agentcost.agent("support-triage-agent", () =>', add: true },
          { t: '  agentcost.workflow("support-triage", async () => {', add: true },
          { t: '    const queue = await agentcost.step("classify", () =>', add: true },
          { t: "      classify(ticket));" },
          { t: '    const docs = await agentcost.tool("search_docs", () =>', add: true },
          { t: "      searchDocs(ticket));" },
          { t: '    await agentcost.step("draft_reply", () =>', add: true },
          { t: "      draft(ticket, docs));" },
          { t: "  }),", add: true },
          { t: ");", add: true },
        ],
      },
    },
    {
      title: "See where it went",
      body: "Spend by agent, model, workflow and step, what moved, and what to change. Serverless? Call agentcost.flush() before the function returns.",
      visual: {
        kind: "screen",
        src: "/landing/overview-week.webp",
        w: 1640,
        h: 849,
        alt: "The demo project's Overview: $880.25 spent in 7 days, up 5.6%, and $1,659.05 a month of recoverable spend.",
      },
    },
  ],
  coding: [
    {
      title: "Look first",
      body: "A dry run prices the last 30 days from the logs Claude Code, Codex and Antigravity already keep. No key, no account, nothing sent.",
      visual: {
        kind: "code",
        file: "terminal",
        lines: [
          { t: "$ pip install agentcost", add: true },
          { t: "$ agentcost sync --dry-run", add: true },
          { t: "" },
          { t: "Claude Code: would send 2,418 calls from 41 session(s),", },
          { t: "  96,412,880 tokens, $312.46 at API rates" },
          { t: "    $    241.80   1,604 calls  claude-opus-5" },
          { t: "    $     70.66     814 calls  claude-sonnet-5-5" },
        ],
      },
    },
    {
      title: "Connect once per machine",
      body: "Imports the last 30 days and installs a hook, so every finished turn arrives as it happens: terminal, IDE extension or desktop app. Prefer OpenTelemetry? Point it at us instead.",
      visual: {
        kind: "code",
        file: "terminal",
        lines: [
          { t: "$ agentcost connect claude-code --api-key sk_...", add: true },
          { t: "$ agentcost connect codex", add: true },
          { t: "$ agentcost connect antigravity", add: true },
          { t: "" },
          { t: "# sessions, models, tools, subagents and developers," },
          { t: "# next to the rest of your LLM spend" },
        ],
      },
    },
    {
      title: "Set the limits",
      body: "Turn on enforcement and your guardrails stop a call before it runs, instead of reporting it afterwards.",
      visual: {
        kind: "screen",
        src: "/landing/guardrails.webp",
        w: 1640,
        h: 1007,
        alt: "Guardrails page: 119 breaching calls and 24 runs over a limit; email-drafter broke its read-only boundary 119 times.",
      },
    },
  ],
};

export function IntegrationSection() {
  const [stack, setStack] = useState<StackId>("python");
  const steps = STEPS[stack];
  const pickStack = (id: StackId) => {
    setStack(id);
    track("integration_stack_selected", { stack: id });
  };

  return (
    <section id="integration" className="relative py-28 sm:py-36">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHead label="How it works" title="Two lines to add." muted="Every call after, priced and named.">
          <div className="mt-10 flex justify-center">
            <StackSwitch value={stack} onChange={pickStack} />
          </div>
        </SectionHead>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={stack}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="mt-14 grid grid-cols-1 gap-4 lg:mt-20 lg:grid-cols-2"
          >
            {steps.map((s, i) => (
              <StepCard key={s.title} step={s} index={i} stack={stack} wide={s.visual.kind === "screen"} />
            ))}
          </motion.div>
        </AnimatePresence>

        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Never in the way", "Events are batched and sent in the background. Tracking never blocks a call."],
            ["Metadata only", "Token counts, timings and cost. Prompts and responses never leave your process."],
            ["Hosted, or yours", "Free cloud at agentcost.tech, or the same MIT-licensed stack on your servers."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-[22px] border border-white/8 bg-[#111113] px-6 py-6">
              <dt className="text-[15px] font-medium text-white">{t}</dt>
              <dd className="mt-1.5 text-[14px] leading-6 text-neutral-500">{d}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/auth/register"
            onClick={() => track("click_signup", { location: "integration" })}
            className="inline-flex items-center rounded-full bg-white px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
          >
            Get your API key
          </Link>
          <Link
            href={stack === "python" ? "/docs/sdk" : stack === "typescript" ? "/docs/typescript" : "/docs/coding-agents"}
            className="group inline-flex items-center gap-1.5 rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
          >
            Read the {stack === "python" ? "Python" : stack === "typescript" ? "TypeScript" : "coding agents"} docs
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── Pieces ─────────────────────────────────────────────────────────── */

function StepCard({ step, index, stack, wide }: { step: Step; index: number; stack: StackId; wide: boolean }) {
  return (
    <article
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-white/8 bg-[#111113]",
        wide && "lg:col-span-2 lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]",
      )}
    >
      <div className={cn("flex flex-col p-7 sm:p-9", wide && "lg:p-12")}>
        <span className="inline-flex w-fit items-center rounded-full border border-white/10 px-3 py-1 text-[12px] text-neutral-400">
          Step {index + 1}
        </span>
        <h3 className="font-display mt-6 text-[1.75rem] font-medium leading-[1.06] tracking-[-0.035em] text-white sm:text-[2.1rem]">
          {step.title}
        </h3>
        <p className="mt-4 max-w-[46ch] text-[15px] leading-6 text-neutral-400">{step.body}</p>
        {index === 0 && <InstallLine command={STACKS.find((x) => x.id === stack)!.install} stack={stack} />}
      </div>

      <div className={cn("mt-auto min-w-0 pl-7 sm:pl-9", wide && "lg:mt-12 lg:pl-0")}>
        <div className="overflow-hidden rounded-tl-2xl border-l border-t border-white/10 bg-[#0a0a0b]">
          {step.visual.kind === "code" ? (
            <Code file={step.visual.file} lines={step.visual.lines} />
          ) : (
            <Screen src={step.visual.src} w={step.visual.w} h={step.visual.h} alt={step.visual.alt} />
          )}
        </div>
      </div>
    </article>
  );
}

function StackSwitch({ value, onChange }: { value: StackId; onChange: (id: StackId) => void }) {
  return (
    <div role="group" aria-label="Your stack" className="inline-flex rounded-full border border-white/10 bg-white/[0.03] p-1">
      {STACKS.map((s) => {
        const on = s.id === value;
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(s.id)}
            className={cn(
              "relative whitespace-nowrap rounded-full px-3 py-2 text-[12.5px] font-medium transition-colors sm:px-5 sm:text-[14px]",
              on ? "text-ink" : "text-neutral-400 hover:text-white",
            )}
          >
            {on && (
              <motion.span
                layoutId="stack-pill"
                className="absolute inset-0 rounded-full bg-white"
                transition={{ duration: 0.4, ease: EASE }}
                aria-hidden
              />
            )}
            <span className="relative">{s.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function InstallLine({ command, stack }: { command: string; stack: StackId }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      track("sdk_install_started", { location: `integration_${stack}` });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard refused: the command is still selectable.
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="group mt-6 inline-flex max-w-full items-center gap-3 self-start rounded-full border border-white/10 bg-black/40 py-2 pl-4 pr-3 font-mono text-[13px] text-neutral-200 transition-colors hover:border-white/20"
    >
      <span className="select-none text-neutral-600">$</span>
      <span className="truncate">{command}</span>
      {copied ? (
        <Check className="size-3.5 shrink-0 text-emerald-400" aria-label="Copied" />
      ) : (
        <Copy className="size-3.5 shrink-0 text-neutral-500 group-hover:text-white" aria-label="Copy" />
      )}
    </button>
  );
}

/* A deliberately small highlighter: comments, strings, everything else. */
function Highlighted({ text }: { text: string }) {
  const comment = text.match(/^(\s*)(#|\/\/)(.*)$/);
  if (comment && !text.trimStart().startsWith("#!")) {
    return <span className="text-neutral-600">{text}</span>;
  }
  const parts = text.split(/("[^"]*")/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('"') ? (
          <span key={i} className="text-[#bae6fd]">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/* The exact code, as a diff: + lines are the ones AgentCost adds. */
function Code({ file, lines }: { file: string; lines: Line[] }) {
  const added = lines.filter((l) => l.add).length;
  return (
    <div>
      <div className="flex items-center justify-between gap-4 border-b border-white/8 px-5 py-3">
        <span className="font-mono text-[12px] text-neutral-400">{file}</span>
        <span className="pr-1 text-[11.5px] text-neutral-500">
          +{added} line{added === 1 ? "" : "s"}
        </span>
      </div>
      <div className="overflow-x-auto py-4">
        <div className="w-max min-w-full font-mono text-[12.5px] leading-[1.85]">
          {lines.map((l, i) => (
            <div key={i} className={cn("flex pr-6", l.add ? "bg-brand/[0.07] text-white" : "text-neutral-500")}>
              <span className={cn("w-8 shrink-0 select-none text-center", l.add ? "text-brand" : "text-transparent")} aria-hidden>
                +
              </span>
              <span className="whitespace-pre">{l.t ? <Highlighted text={l.t} /> : " "}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* A real dashboard page from the demo project (public/landing/*). */
function Screen({ src, w, h, alt }: { src: string; w: number; h: number; alt: string }) {
  return (
    <div className="h-[260px] overflow-hidden p-1.5 pb-0 pr-0 sm:h-[400px]">
      <img
        src={src}
        width={w}
        height={h}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="block h-auto w-[620px] max-w-none rounded-tl-[11px] sm:w-[860px]"
      />
    </div>
  );
}
