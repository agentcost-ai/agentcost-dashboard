"use client";

import { useEffect, useState } from "react";
import { SURFACE, Change, Eyebrow, Money } from "@/components/dashboard/OverviewPanels";
import { IdentityChips } from "@/components/personal/IdentityChips";
import { usePersonal } from "@/contexts/PersonalContext";
import { api } from "@/lib/api";
import { dollars, type PersonalUsage } from "@/lib/personal";
import { cn, formatNumber } from "@/lib/utils";

function Days({ daily }: { daily: PersonalUsage["daily"] }) {
  const top = Math.max(...daily.map((d) => d.cost), 0);
  if (daily.length < 2 || top === 0) return null;
  return (
    <div aria-hidden className="flex h-16 items-end gap-[3px]">
      {daily.map((d) => (
        <span
          key={d.day}
          title={`${d.day}: ${dollars(d.cost)}`}
          className="min-w-[2px] flex-1 rounded-t-[3px] bg-indigo-400/70"
          style={{ height: `${Math.max((100 * d.cost) / top, d.cost > 0 ? 4 : 1)}%` }}
        />
      ))}
    </div>
  );
}

/**
 * This person's own usage in the project. Compared with themselves only: a
 * ranking against teammates would teach people to use the tools less, not better.
 */
export function YouCard({ range, asked }: { range: string; asked: boolean }) {
  const { state, setIdentities, openPanel } = usePersonal();
  const [usage, setUsage] = useState<PersonalUsage | null>(null);
  const projectId = state?.project_id;
  const who = state ? `${state.identity_source}:${state.identities.join("\n")}` : "";

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    api
      .getMyUsage(projectId, range)
      .then((next) => {
        if (!cancelled) setUsage(next?.choices ? next : null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId, range, who]);

  if (!state || !usage) return null;

  if (usage.identities.length === 0) {
    // One name on every call is not a question worth asking on the Overview.
    const worthAsking = usage.identity_source === "none" && usage.choices.length > 1;
    if (!worthAsking && !asked) return null;
    return (
      <section aria-label="Your usage" className={cn(SURFACE, "p-5 sm:p-7")}>
        <Eyebrow>Your usage</Eyebrow>
        {usage.choices.length > 0 ? (
          <>
            <h2 className="mt-1.5 text-[1.35rem] font-light tracking-tight text-white">Which of these is you?</h2>
            <p className="mb-4 mt-1.5 max-w-xl text-[13px] leading-5 text-neutral-400">
              These names are on this project&apos;s calls. Pick yours to see your own sessions and spend here.
            </p>
            <IdentityChips choices={usage.choices} selected={[]} onChange={setIdentities} />
            {usage.identity_source === "none" && (
              <button
                type="button"
                onClick={() => setIdentities([])}
                className="mt-4 min-h-11 cursor-pointer text-[13px] text-neutral-500 underline decoration-white/20 underline-offset-4 hover:text-white sm:min-h-0"
              >
                None of these is me
              </button>
            )}
          </>
        ) : (
          <>
            <h2 className="mt-1.5 text-[1.35rem] font-light tracking-tight text-white">
              Calls in this project carry no names yet
            </h2>
            <p className="mt-1.5 max-w-xl text-[13px] leading-5 text-neutral-400">
              Connect your coding agent with your email and your own usage appears here:
            </p>
            <code className="mt-3 block overflow-x-auto rounded-lg border border-white/8 bg-black/30 px-3 py-2.5 font-mono text-[12.5px] text-neutral-200">
              agentcost connect claude-code --user you@company.com
            </code>
          </>
        )}
      </section>
    );
  }

  const planOnly = usage.cost > 0 && usage.cost - usage.plan_cost < 0.000001;
  const change =
    usage.previous_cost > 0 ? ((usage.cost - usage.previous_cost) / usage.previous_cost) * 100 : null;
  const facts: [string, string][] = [
    ["Sessions", formatNumber(usage.sessions)],
    ["Calls", formatNumber(usage.calls)],
    ["Of the project", `${usage.share_percent}%`],
    ["Most used", usage.top_model ?? "none"],
  ];

  return (
    <section aria-label="Your usage" className={cn(SURFACE, "p-5 sm:p-7")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <Eyebrow>Your usage{planOnly ? ", at API rates" : ""}</Eyebrow>
        <button
          type="button"
          onClick={openPanel}
          className="min-h-11 max-w-full cursor-pointer truncate text-[12.5px] text-neutral-500 underline decoration-white/15 underline-offset-4 hover:text-white sm:min-h-0"
        >
          {usage.identities.join(", ")}
        </button>
      </div>
      {usage.calls === 0 ? (
        <p className="mt-3 text-[14px] text-neutral-400">No calls from you in this range.</p>
      ) : (
        <div className="mt-3 grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-3">
              <Money value={usage.cost} className="text-[2.5rem] font-light leading-none tracking-[-0.03em] text-white" />
              {change !== null && <Change percent={change} />}
            </p>
            {usage.plan_cost > 0 && (
              <p className="mt-2 text-[12.5px] text-neutral-500">
                {planOnly
                  ? "Covered by a subscription, not billed."
                  : `${dollars(usage.plan_cost)} of it is covered by a subscription.`}
              </p>
            )}
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
              {facts.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-[12px] text-neutral-500">{label}</dt>
                  <dd className="mt-0.5 truncate text-[14px] tabular-nums text-neutral-100" title={value}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="flex min-w-0 flex-col justify-end gap-5">
            <Days daily={usage.daily} />
            {usage.costliest.length > 0 && (
              <div>
                <p className="mb-1 text-[12px] text-neutral-500">Your most expensive sessions</p>
                <ul className="divide-y divide-white/5">
                  {usage.costliest.map((s) => (
                    <li key={s.id} className="flex items-baseline justify-between gap-4 py-2 text-[13px]">
                      <span className="min-w-0 truncate text-neutral-200">
                        {s.name ?? `${s.agent_name} session`}
                      </span>
                      <span className="shrink-0 tabular-nums text-neutral-400">
                        {dollars(s.cost)} <span className="text-neutral-600">· {formatNumber(s.calls)} calls</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
