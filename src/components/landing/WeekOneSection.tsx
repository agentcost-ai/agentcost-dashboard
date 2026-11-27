"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";
import { SectionHead } from "./SectionHead";

export type Finding = {
  /** The headline figure, already formatted: "$1,659", "278", "3.4%". */
  figure: string;
  /** What the figure is, in one sentence. */
  caption: string;
  /** Agent or scope it was found on. */
  where: string;
  /** Which part of AgentCost surfaced it. */
  by: string;
};

const EASE = [0.22, 1, 0.36, 1] as const;

/* Where each agent's row sits in public/landing/agents-table.webp (the demo
   Agents page, 7 days), as % of the image height. Re-measure when the image
   is re-captured. "whole project" points at the summary strip on top. */
const ROWS: Record<string, { top: number; height: number }> = {
  "whole project": { top: 0.6, height: 13.2 },
  "support-triage-agent": { top: 31.9, height: 6.9 },
  "claude-code": { top: 38.8, height: 6.9 },
  "research-agent": { top: 45.7, height: 6.9 },
  "report-writer": { top: 52.6, height: 8.3 },
  "code-review-agent": { top: 60.9, height: 8.5 },
  "faq-bot": { top: 69.4, height: 6.8 },
  codex: { top: 76.2, height: 6.9 },
  "sentiment-classifier": { top: 83.1, height: 8.4 },
  "email-drafter": { top: 91.5, height: 8.5 },
};

/* ─────────────────────────────────────────────
   Week one. The findings a team gets, each one
   pointing at the row of the real Agents page it
   came from. Scroll the list; the screen stays
   and marks where that number lives. Every
   figure is from the demo project.
   ───────────────────────────────────────────── */
export function WeekOneSection({ findings }: { findings: Finding[] }) {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [findings.length]);

  const row = ROWS[findings[active]?.where ?? ""];

  return (
    <section id="week-one" className="relative py-28 sm:py-40">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHead
          label="Week one"
          title="What a team finds"
          muted="in its first seven days."
          sub="Not a forecast. Each of these was raised on the NovaDesk demo project this week, on the row you see marked."
        />

        <div className="mt-16 grid grid-cols-1 gap-10 lg:mt-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
          <ol className="order-2 lg:order-1">
            {findings.map((f, i) => (
              <li
                key={f.caption}
                ref={(el) => {
                  items.current[i] = el;
                }}
                data-index={i}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  "border-t border-white/8 py-8 transition-opacity duration-500 first:border-t-0 lg:flex lg:min-h-[46vh] lg:flex-col lg:justify-center lg:border-t-0 lg:py-0",
                  i === active ? "lg:opacity-100" : "lg:opacity-30",
                )}
              >
                <div className="flex items-center gap-3 text-[12.5px]">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-neutral-300">
                    <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                    {f.by}
                  </span>
                  <span className="truncate font-mono text-neutral-500">{f.where}</span>
                </div>
                <p className="font-display mt-6 text-[3.75rem] font-medium leading-[0.95] tracking-[-0.05em] text-white tabular-nums sm:text-[4.75rem]">
                  {f.figure}
                </p>
                <p className="mt-4 max-w-[38ch] text-[16px] leading-7 text-neutral-400">{f.caption}</p>
              </li>
            ))}
          </ol>

          <div className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-[calc(50vh-17rem)]">
              <Screen row={row} />
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/demo?src=week_one"
            className="group inline-flex items-center gap-1.5 rounded-full bg-white px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
          >
            Check them in the demo
            <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
          <Link
            href="/auth/register"
            onClick={() => track("click_signup", { location: "week_one" })}
            className="inline-flex items-center rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
          >
            Find yours, free
          </Link>
        </div>
      </div>
    </section>
  );
}

function Screen({ row }: { row?: { top: number; height: number } }) {
  const reduced = useReducedMotion();
  return (
    <div className="rounded-[28px] border border-white/8 bg-[#111113] p-3 sm:p-4">
      <div className="relative overflow-hidden rounded-[18px] border border-white/10 bg-[#0a0a0b]">
        <img
          src="/landing/agents-table.webp"
          width={1600}
          height={1293}
          alt="The demo project's Agents page: nine agents ranked by spend over 7 days, with the signal AgentCost raised on each."
          loading="lazy"
          decoding="async"
          className="block h-auto w-full"
        />
        {/* Dim everything but the row the current finding came from. */}
        {row && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-x-1.5 rounded-xl ring-1 ring-brand/70 shadow-[0_0_0_100vmax_rgba(10,10,11,0.55)]"
            initial={false}
            animate={{ top: `${row.top}%`, height: `${row.height}%` }}
            transition={{ duration: reduced ? 0 : 0.55, ease: EASE }}
          />
        )}
      </div>
    </div>
  );
}
