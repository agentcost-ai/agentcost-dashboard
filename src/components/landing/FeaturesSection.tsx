"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollStatement } from "./ScrollStatement";

const EASE = [0.22, 1, 0.36, 1] as const;

/* ─────────────────────────────────────────────
   Capabilities, as the questions people arrive
   with. Each card shows the real product screen
   that answers it: captures of the demo project
   (public/landing/*), so a visitor who opens
   /demo finds the same numbers.

   Re-capture when those pages change: shots are
   2x, 1440 wide, demo mode, tour dismissed.
   ───────────────────────────────────────────── */

type Shot = { src: string; w: number; h: number; alt: string; display: string };

type Question = {
  tag: string;
  q: string;
  a: string;
  span: string;
  link: { href: string; label: string };
  shot: Shot;
  wide?: boolean;
};

const QUESTIONS: Question[] = [
  {
    tag: "Attribution",
    q: "Which agent spiked the bill?",
    a: "Every call priced and tied to the agent, model, workflow and developer that made it, even with twenty running at once. The one that moved is the one that's flagged.",
    span: "lg:col-span-12",
    link: { href: "/demo?src=features_agents", label: "See it in the demo" },
    shot: {
      src: "/landing/agents-cards.webp",
      w: 1800,
      h: 583,
      alt: "Overview page: the three agents behind the bill. claude-code is up 19.6% on the previous window; support-triage-agent re-ran an identical call in 278 runs.",
      display: "w-[620px] sm:w-[880px]",
    },
    wide: true,
  },
  {
    tag: "Tracing",
    q: "Which runs are the expensive ones?",
    a: "Every run priced, not just the average. The 478 runs that cost 4.5× the typical one, and the step looping inside them.",
    span: "lg:col-span-7",
    link: { href: "/docs/sdk#workflows", label: "Tracing runs" },
    shot: {
      src: "/landing/run-costs.webp",
      w: 1640,
      h: 812,
      alt: "Workflows page: distribution of what one run costs, median $0.035, with the most expensive 5% (478 runs) highlighted.",
      display: "w-[560px] sm:w-[760px]",
    },
  },
  {
    tag: "Model fit",
    q: "Did that call need that model?",
    a: "Calls that only ever classify, on a model priced to reason. Spotted from token counts alone, with the switch and what it saves.",
    span: "lg:col-span-5",
    link: { href: "/docs/models", label: "Browse model prices" },
    shot: {
      src: "/landing/model-fit.webp",
      w: 1640,
      h: 962,
      alt: "Optimizations: sentiment-classifier looks like classification, not generation; max output 14 tokens; $135.30 a month to save.",
      display: "w-[560px] sm:w-[760px]",
    },
  },
  {
    tag: "Guardrails",
    q: "Can it stop before it spends?",
    a: "Declare which tools, models and cost per run each agent may use. On Claude Code and Codex, a call that breaks the rule is refused before it runs.",
    span: "lg:col-span-5",
    link: { href: "/docs/coding-agents#enforce", label: "How enforcement works" },
    shot: {
      src: "/landing/guardrails.webp",
      w: 1640,
      h: 1007,
      alt: "Guardrails page: 119 breaching calls, 24 runs over a limit; email-drafter breached its read-only boundary 119 times.",
      display: "w-[560px] sm:w-[760px]",
    },
  },
  {
    tag: "Optimizations",
    q: "What can we cut this month?",
    a: "Each saving as a slice of the bill, with the change to make. Derived from your own usage. No model calls, no prompt content.",
    span: "lg:col-span-7",
    link: { href: "/demo?src=features_optimizations", label: "Open the suggestions" },
    shot: {
      src: "/landing/savings.webp",
      w: 1640,
      h: 632,
      alt: "Optimizations page: $1,659.05 recoverable each month, 45.6% of a $3,640.70 bill, split into five changes.",
      display: "w-[760px] sm:w-[1000px]",
    },
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="relative pt-28 pb-24 sm:pt-40 sm:pb-32">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="flex justify-center">
          <span className="rounded-full border border-white/10 px-3.5 py-1 text-[12.5px] text-neutral-400">Capabilities</span>
        </div>
        <ScrollStatement
          className="mx-auto mt-8 max-w-[22ch] text-center text-[2rem] font-medium leading-[1.08] tracking-[-0.035em] sm:text-[3rem] lg:text-[3.9rem]"
          text="Your invoice says what you spent. AgentCost answers who spent it, on what, and whether it had to."
        />

        <div className="mt-20 grid grid-cols-1 gap-4 sm:mt-28 lg:grid-cols-12">
          {QUESTIONS.map((item, i) => (
            <Card key={item.q} item={item} index={i} />
          ))}
        </div>

        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Priced before it ships", "agentcost analyze prices the next version locally, and fails CI on a high finding."],
            ["New models, same week", "Prices for 3,500+ models, synced daily."],
            ["Python and TypeScript", "OpenAI, Anthropic, Gemini, LangChain, AI SDK. Streaming included."],
            ["Metadata only", "Token counts and timings. Never your prompts."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-[22px] border border-white/8 bg-[#111113] px-6 py-6">
              <p className="text-[15px] font-medium text-white">{t}</p>
              <p className="mt-1.5 text-[14px] leading-6 text-neutral-500">{d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Card({ item, index }: { item: Question; index: number }) {
  const reduced = useReducedMotion();
  const { shot } = item;
  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.8, ease: EASE, delay: (index % 2) * 0.08 }}
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-white/8 bg-[#111113] transition-colors hover:border-white/14",
        item.span,
        item.wide && "lg:grid lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]",
      )}
    >
      <div className={cn("flex flex-col p-7 sm:p-9", item.wide && "lg:p-12")}>
        <div className="flex items-start justify-between gap-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.05] px-3 py-1 text-[12px] text-neutral-300">
            <span className="size-1.5 rounded-full bg-brand" />
            {item.tag}
          </span>
          <Link
            href={item.link.href}
            aria-label={item.link.label}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-white/10 text-neutral-400 transition-colors hover:border-white/30 hover:text-white"
          >
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
        <h3
          className={cn(
            "font-display mt-7 max-w-[18ch] text-[1.75rem] font-medium leading-[1.05] tracking-[-0.035em] text-white sm:text-[2.1rem]",
            item.wide && "lg:text-[2.75rem]",
          )}
        >
          {item.q}
        </h3>
        <p className="mt-4 max-w-[46ch] text-[15px] leading-6 text-neutral-400">{item.a}</p>
        {item.wide && (
          <Link
            href={item.link.href}
            className="mt-auto hidden items-center gap-1.5 pt-10 text-[14px] font-medium text-white lg:inline-flex"
          >
            {item.link.label}
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>

      {/* The real screen, set at a readable scale and allowed to run off the
          card's right and bottom edges rather than shrink to fit. */}
      <div className={cn("mt-auto min-w-0 overflow-hidden pl-7 sm:pl-9", item.wide ? "lg:mt-12 lg:pl-0" : "h-[260px] sm:h-[360px]")}>
        <div className="h-full overflow-hidden rounded-tl-2xl border-l border-t border-white/10 bg-[#0b0b0d] p-1.5 pb-0 pr-0 shadow-[0_-20px_60px_-30px_rgba(0,0,0,0.9)]">
          <img
            src={shot.src}
            width={shot.w}
            height={shot.h}
            alt={shot.alt}
            loading="lazy"
            decoding="async"
            className={cn("block h-auto max-w-none rounded-tl-[11px]", shot.display)}
          />
        </div>
      </div>
    </motion.article>
  );
}
