"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, Copy } from "lucide-react";
import { track } from "@/lib/analytics";

const EASE = [0.22, 1, 0.36, 1] as const;

// ";" rather than "&&", which Windows PowerShell 5.1 rejects.
const TRY_COMMAND = "pip install agentcost; agentcost pr";

/* What the pill announces. The shutdown leads until the day itself; the page
   is prerendered, so the visitor's own clock decides, not the build's. */
const SHUTDOWN_DAY = Date.UTC(2027, 0, 15);
const ANNOUNCEMENTS = {
  shutdown: {
    feature: "gpt_4o_shutdown",
    href: "/gpt-4o-shutdown",
    tag: "Jan 14",
    short: "GPT-4o leaves the API",
    long: "GPT-4o and GPT-4.1 leave OpenAI's API. Check your code",
  },
  pr: {
    feature: "pr_cost",
    href: "/ai-cost-per-pull-request",
    tag: "New",
    short: "AI cost on every PR",
    long: "See what each pull request cost in AI",
  },
} as const;

const noSubscription = () => () => {};

function TryCommand() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(TRY_COMMAND);
      setCopied(true);
      track("sdk_install_started", { location: "hero_pr" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard refused (permissions, insecure context): the text is selectable.
    }
  };
  return (
    <div className="mt-7 flex flex-col items-center gap-2.5">
      <p className="text-[13px] text-neutral-500">
        Or see what your last branch cost in Claude Code and Codex, without an account:
      </p>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : `Copy: ${TRY_COMMAND}`}
        className="group inline-flex max-w-full items-center gap-3 rounded-full border border-white/10 bg-black/40 py-2 pl-4 pr-3 font-mono text-[11px] text-neutral-200 transition-colors hover:border-white/25 sm:text-[13px]"
      >
        <span className="overflow-x-auto whitespace-nowrap [scrollbar-width:none]">
          <span className="select-none text-neutral-600">$ </span>
          {TRY_COMMAND}
        </span>
        {copied ? (
          <Check className="size-3.5 shrink-0 text-emerald-400" aria-hidden />
        ) : (
          <Copy className="size-3.5 shrink-0 text-neutral-500 group-hover:text-neutral-300" aria-hidden />
        )}
      </button>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Hero. The headline asks; the product answers.
   The real Agents page (public/hero/*) sits in
   perspective and flattens as you scroll; the
   widgets around it are read from the same demo
   week, so every number is one /demo shows.
   ───────────────────────────────────────────── */
export function HeroSection() {
  const reduced = useReducedMotion();
  const news = useSyncExternalStore(
    noSubscription,
    () => (Date.now() < SHUTDOWN_DAY ? ANNOUNCEMENTS.shutdown : ANNOUNCEMENTS.pr),
    () => ANNOUNCEMENTS.pr,
  );
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "start 0.2"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [reduced ? 0 : 24, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [reduced ? 1 : 0.9, 1]);

  const rise = (delay: number, y = 16) => ({
    initial: { opacity: 0, y: reduced ? 0 : y },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : 0.9, delay: reduced ? 0 : delay, ease: EASE },
  });

  return (
    <section id="hero" className="relative pt-32 lg:pt-40">
      {/* One soft light from above, nothing else. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(ellipse_42%_60%_at_50%_0%,rgba(255,255,255,0.09),transparent_70%)]"
      />

      <div className="relative mx-auto w-full max-w-7xl px-5 text-center sm:px-6 lg:px-8">
        <motion.div {...rise(0)}>
          <Link
            href={news.href}
            onClick={() => track("announcement_clicked", { feature: news.feature, location: "hero" })}
            className="group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3.5 text-[13px] text-neutral-300 transition-colors hover:border-white/20 hover:text-white"
          >
            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-ink">{news.tag}</span>
            <span className="sm:hidden">{news.short}</span>
            <span className="hidden sm:inline">{news.long}</span>
            <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
        </motion.div>

        <h1 className="font-display mx-auto mt-8 max-w-[16ch] text-[2.75rem] font-medium leading-[0.98] tracking-[-0.045em] text-white sm:text-[4.25rem] lg:text-[5.75rem]">
          <motion.span {...rise(0.06)} className="block">
            Your AI bill spiked.
          </motion.span>
          <motion.span {...rise(0.14)} className="block text-neutral-500">
            Which agent did it?
          </motion.span>
        </h1>

        <motion.div {...rise(0.36, 10)} className="mt-10 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/auth/register"
            onClick={() => track("click_signup", { location: "hero" })}
            className="inline-flex items-center rounded-full bg-brand px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-[#7dd3fc]"
          >
            Start free
          </Link>
          <Link
            href="/demo?src=hero"
            className="group inline-flex items-center gap-1.5 rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
          >
            Open the live demo
            <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-px group-hover:translate-x-px" aria-hidden />
          </Link>
        </motion.div>

        <motion.div {...rise(0.42, 10)}>
          <TryCommand />
        </motion.div>
      </div>

      {/* Stage: the product, tilted back, flattening as you scroll. */}
      <div ref={stage} className="relative mx-auto mt-16 w-full max-w-[1320px] px-5 sm:px-6 lg:mt-24 lg:px-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-[15%] top-10 h-[60%] rounded-full bg-brand/10 blur-[120px]"
        />
        <div style={{ perspective: 1800 }}>
          <motion.div
            {...rise(0.45, 40)}
            style={{ rotateX, scale, transformOrigin: "center top" }}
            className="relative mx-auto max-w-[1180px]"
          >
            <div className="overflow-hidden rounded-[14px] border border-white/10 bg-[#0b0b0d] p-1.5 shadow-[0_60px_120px_-40px_rgba(0,0,0,0.9)] sm:rounded-[20px] sm:p-2">
              <div className="max-h-[420px] overflow-hidden rounded-[10px] sm:max-h-[520px] sm:rounded-[14px] lg:max-h-[620px]">
                <img
                  src="/hero/agents-1600.webp"
                  srcSet="/hero/agents-1600.webp 1600w, /hero/agents-3200.webp 3200w"
                  sizes="(min-width: 1280px) 1180px, 100vw"
                  width={1600}
                  height={750}
                  alt="AgentCost Agents page: nine agents ranked by spend over the last 7 days, support-triage-agent first and Claude Code second"
                  fetchPriority="high"
                  decoding="async"
                  className="hidden w-full sm:block"
                />
                <img
                  src="/hero/agents-mobile.webp"
                  width={358}
                  height={810}
                  alt="AgentCost Agents page: nine agents ranked by spend, including Claude Code and Codex"
                  fetchPriority="high"
                  decoding="async"
                  className="w-full sm:hidden"
                />
              </div>
            </div>
          </motion.div>
        </div>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-linear-to-t from-[#0a0a0b] via-[#0a0a0b]/80 to-transparent"
        />
      </div>
    </section>
  );
}
