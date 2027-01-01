"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Bot,
  Check,
  CircleSlash,
  Cpu,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { SURFACE } from "@/components/dashboard/OverviewPanels";
import { useAuth } from "@/contexts/AuthContext";
import { usePersonal } from "@/contexts/PersonalContext";
import { api } from "@/lib/api";
import {
  briefEyebrow,
  briefFootnote,
  briefHeadline,
  firstName,
  itemText,
  whenLabel,
  whyLabel,
  type Brief,
  type BriefItem,
  type BriefKind,
} from "@/lib/personal";
import { cn } from "@/lib/utils";

const ICONS: Record<BriefKind, [LucideIcon, string]> = {
  budget: [Wallet, "text-amber-300"],
  alert: [Bell, "text-amber-300"],
  failing: [TriangleAlert, "text-red-300"],
  up: [TrendingUp, "text-red-300"],
  down: [TrendingDown, "text-emerald-300"],
  quiet: [CircleSlash, "text-neutral-400"],
  new_agent: [Bot, "text-indigo-300"],
  new_model: [Cpu, "text-indigo-300"],
  new_developer: [UserPlus, "text-indigo-300"],
};

/** Now as a bar, with a tick where it usually is. */
function AgainstUsual({ cost, usual }: { cost: number; usual: number }) {
  const top = Math.max(cost, usual);
  if (top <= 0) return null;
  return (
    <span aria-hidden className="relative hidden h-1.5 w-28 shrink-0 rounded-full bg-white/6 lg:block">
      <span
        className={cn("absolute inset-y-0 left-0 rounded-full", cost > usual ? "bg-red-300/70" : "bg-emerald-300/70")}
        style={{ width: `${(100 * cost) / top}%` }}
      />
      <span
        className="absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-white"
        style={{ left: `${Math.min((100 * usual) / top, 99)}%` }}
      />
    </span>
  );
}

function Item({ item }: { item: BriefItem }) {
  const [Icon, tone] = ICONS[item.kind];
  const { subject, text } = itemText(item);
  const why = whyLabel(item);
  const compared = (item.kind === "up" || item.kind === "down") && item.usual !== null && item.cost !== null;
  const body = (
    <>
      <Icon size={16} strokeWidth={1.75} aria-hidden className={cn("mt-0.5 shrink-0 sm:mt-0", tone)} />
      <span className="min-w-0 flex-1 text-[14px] leading-6 text-neutral-400">
        {subject && <span className="break-words font-medium text-white">{subject}</span>} {text}
        {item.detail && <span className="block text-[12.5px] leading-5 text-neutral-500">{item.detail}</span>}
        {why && <span className="block text-[12px] leading-5 text-neutral-500 sm:hidden">{why}</span>}
      </span>
      {compared && <AgainstUsual cost={item.cost!} usual={item.usual!} />}
      <span className="hidden w-32 shrink-0 text-right text-[12px] text-neutral-500 sm:block">{why}</span>
    </>
  );
  const row = "flex items-start gap-3 px-5 py-3 sm:items-center sm:px-7";
  return (
    <li>
      {item.link ? (
        <Link href={item.link} className={cn(row, "transition-colors hover:bg-white/3")}>
          {body}
        </Link>
      ) : (
        <div className={row}>{body}</div>
      )}
    </li>
  );
}

/**
 * What changed since this person was last here, against what is normal for
 * those hours. The window is theirs, not a preset, so it needs no selector.
 */
export function SinceLastVisit() {
  const { user, isDemo } = useAuth();
  const { state, followed, caughtUp } = usePersonal();
  const [brief, setBrief] = useState<Brief | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);

  const projectId = state?.project_id;
  const since = state?.since ?? null;
  const follows = followed.join("\n");

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    api
      .getBrief(projectId)
      .then((next) => {
        if (!cancelled) setBrief(next?.until ? next : null);
      })
      // The rest of the page stands on its own.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId, since, follows]);

  if (!state || !brief) return null;
  // A project with no calls has its own first steps on the page.
  if (brief.calls === 0 && brief.usual === null && brief.items.length === 0) return null;

  if (doneAt && doneAt === since) {
    return (
      <p role="status" className="flex items-center gap-2 text-[13px] text-neutral-500">
        <Check size={14} aria-hidden className="text-emerald-300" />
        You&apos;re caught up. Next time, this starts from {whenLabel(doneAt)}.
      </p>
    );
  }

  const name = isDemo ? null : firstName(user?.name);

  return (
    <section aria-label="Since your last visit" className={cn(SURFACE, "overflow-hidden")}>
      <div className="flex flex-col gap-4 px-5 pb-5 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-7 sm:pb-6 sm:pt-6">
        <div className="min-w-0">
          <p className="text-[13.5px] text-neutral-400">{briefEyebrow(brief, name)}</p>
          <h2 className="mt-1.5 max-w-[46ch] text-[1.35rem] font-light leading-snug tracking-tight text-white sm:text-[1.6rem]">
            {briefHeadline(brief)}
          </h2>
        </div>
        {brief.basis !== "first_visit" && (
          <button
            type="button"
            onClick={async () => setDoneAt(await caughtUp())}
            className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 self-start rounded-lg border border-white/10 px-3 text-[13px] font-medium text-neutral-300 transition-colors hover:border-white/20 hover:text-white sm:min-h-9"
          >
            <Check size={14} aria-hidden />
            Caught up
          </button>
        )}
      </div>
      {brief.items.length > 0 && (
        <ul className="divide-y divide-white/5 border-t border-white/6">
          {brief.items.map((item) => (
            <Item key={`${item.kind}:${item.subject}`} item={item} />
          ))}
        </ul>
      )}
      <p className="border-t border-white/6 px-5 py-3 text-[12px] leading-5 text-neutral-500 sm:px-7">
        {brief.more > 0 && `${brief.more} more not shown. `}
        {brief.items.length === 0 && brief.usual !== null && brief.calls > 0 && "No agent moved enough to mention. "}
        {briefFootnote(brief)}
      </p>
    </section>
  );
}
