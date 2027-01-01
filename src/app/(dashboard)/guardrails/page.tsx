"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { Plus, ChevronDown } from "lucide-react";
import { TimeRangeSelector } from "@/components/layout/TimeRangeSelector";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { Segmented, buttonPrimary, buttonSecondary } from "@/components/ui/Panels";
import {
  api,
  AgentCompliance,
  GuardrailComplianceResponse,
  LimitDecisionSummary,
  LimitsSettings,
} from "@/lib/api";
import { formatNumber, formatCurrency, parseApiError, cn } from "@/lib/utils";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import { useApiConfiguration, OnboardingScreen, LoadingSpinner } from "@/hooks/useApiConfiguration";
import { usePageRange } from "@/contexts/PersonalContext";
import { AgentList } from "@/components/guardrails/AgentList";
import { RuleEditor, type EditorSeed } from "@/components/guardrails/RuleEditor";
import { breachTotals, outcomeFor, payloadFrom, plural, protectionOf, reachOf } from "@/components/guardrails/shared";

/* ─────────────────────────────────────────────
   Guardrails: what each agent may use and spend,
   and what happens when it tries more. A summary
   of what the limits did, then one list of agents.
   Details and editing live in the side sheet.
   ───────────────────────────────────────────── */

const RANGE_LABEL: Record<string, string> = {
  "1h": "Last hour",
  "24h": "Last 24 hours",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
};

const RANGE_SHORT: Record<string, string> = {
  "1h": "this hour",
  "24h": "today",
  "7d": "this week",
  "30d": "this month",
  "90d": "in 90 days",
};

/** Paused first, then rules that let breaches through, then agents with no
 *  limits, then the rest; by spend within each. */
function priority(agent: AgentCompliance): number {
  const p = protectionOf(agent);
  if (p === "paused") return 0;
  const { calls, runs } = breachTotals(agent);
  if ((p === "watching" || p === "warning") && calls + runs > 0) return 1;
  if (p === "none") return 2;
  return 3;
}

type Pending = { kind: "pause" | "resume" | "enforce"; agent: AgentCompliance };

export default function GuardrailsPage() {
  const { isConfigured } = useApiConfiguration();
  const { activeProject } = useActiveProject();
  const [timeRange, setTimeRange] = usePageRange();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<GuardrailComplianceResponse | null>(null);
  const [decisions, setDecisions] = useState<LimitDecisionSummary | null>(null);
  const [settings, setSettings] = useState<LimitsSettings | null>(null);
  const [seed, setSeed] = useState<EditorSeed | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [link, setLink] = useState<{ agent: string; action: string } | null>(null);

  const projectId = activeProject?.id;
  const canEdit = Boolean(projectId);

  const fetchData = useCallback(async () => {
    if (!api.hasProjectAccess()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [compliance, limits, limitSettings] = await Promise.all([
        api.getGuardrailCompliance(timeRange),
        // Older backends have neither endpoint: the page works without them.
        api.getLimitDecisions(timeRange).catch(() => null),
        api.getLimitsSettings().catch(() => null),
      ]);
      setData(compliance);
      setDecisions(limits);
      setSettings(limitSettings);
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setLoading(false);
    }
  }, [timeRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Alerts (Slack, email, in-app) link here with ?agent=…&do=pause|enforce|edit.
  // Nothing happens without a click: the link only opens the confirmation.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const agent = params.get("agent");
    const action = params.get("do");
    if (agent && action) setLink({ agent, action });
    if (agent || action) window.history.replaceState(null, "", window.location.pathname + window.location.hash);
  }, []);

  const agents = useMemo(
    () => [...(data?.agents ?? [])].sort((a, b) => priority(a) - priority(b) || b.total_cost - a.total_cost),
    [data],
  );

  useEffect(() => {
    if (!link || !data) return;
    const agent = agents.find((a) => a.agent_name === link.agent);
    setLink(null);
    if (!agent) {
      if (link.action === "edit") setSeed({ name: link.agent });
      return;
    }
    if (link.action === "edit") setSeed({ agent });
    else if (link.action === "pause") setPending({ kind: agent.paused ? "resume" : "pause", agent });
    else if (link.action === "enforce" && agent.status !== "no_guardrail") setPending({ kind: "enforce", agent });
    else setSeed({ agent });
  }, [link, data, agents]);

  const toolNames = useMemo(
    () =>
      [
        ...new Set([
          ...agents.flatMap((a) => a.observed_tools),
          ...agents.flatMap((a) => a.known_tools ?? []),
          ...(data?.tool_tags ?? []).map((t) => t.tool_name),
        ]),
      ].sort(),
    [agents, data],
  );

  if (isConfigured === null) return <LoadingSpinner />;
  if (isConfigured === false) return <OnboardingScreen />;

  const counts = { protected: 0, watching: 0, none: 0, paused: 0 };
  let ranAnyway = 0;
  for (const a of agents) {
    const p = protectionOf(a);
    if (p === "protected") counts.protected += 1;
    else if (p === "watching" || p === "warning") counts.watching += 1;
    else if (p === "none") counts.none += 1;
    else counts.paused += 1;
    const { calls, runs } = breachTotals(a);
    if ((p === "watching" || p === "warning") && reachOf(a.agent_name) !== "unhooked") ranAnyway += calls + runs;
  }
  const stopped = decisions?.blocked ?? 0;
  const switched = decisions?.downgraded ?? 0;
  const saved = decisions?.cost_avoided_usd ?? 0;
  const tagged = new Set((data?.tool_tags ?? []).map((t) => t.tool_name));

  async function run(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setError(null);
    try {
      await action();
      await fetchData();
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setBusy(null);
    }
  }

  function confirm() {
    if (!pending || !projectId) return;
    const { kind, agent } = pending;
    setPending(null);
    run(agent.agent_name, () =>
      kind === "enforce"
        ? api.upsertGuardrail(projectId, payloadFrom(agent, "block"))
        : api.setAgentPaused(projectId, agent.agent_name, kind === "pause"),
    );
  }

  const tagFor = (tool: string): "read" | "write" | null =>
    data?.tool_tags.find((t) => t.tool_name === tool)?.access ?? null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Guardrails</h1>
          <p className="mt-1 text-sm text-neutral-400">
            What each agent may use and spend, enforced before the call reaches the provider.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <TimeRangeSelector value={timeRange} onChange={setTimeRange} />
          <button
            type="button"
            onClick={() => setSeed({})}
            disabled={!canEdit}
            className={buttonPrimary}
            title={canEdit ? undefined : "Sign in with a member account to set limits"}
          >
            <Plus size={14} />
            Set limits
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-900/40 bg-red-950/20 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {/* What the limits did */}
      {!loading && data && (
        <div className="grid overflow-hidden rounded-xl border border-white/8 bg-[#0f0f12] md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="px-6 py-5">
            <p className="text-[12px] text-neutral-500">Not spent {RANGE_SHORT[timeRange] ?? "in this window"}</p>
            <p className="mt-1 text-[2rem] font-semibold leading-none tracking-tight text-white tabular-nums">
              {formatCurrency(saved)}
            </p>
            <p className="mt-2.5 text-[13px] text-neutral-400">
              {stopped + switched === 0 ? (
                "No call has been stopped or switched yet."
              ) : (
                <>
                  <span className="text-neutral-100">{formatNumber(stopped)}</span> {plural(stopped, "call")} stopped before
                  reaching the provider, <span className="text-neutral-100">{formatNumber(switched)}</span> switched to a
                  cheaper model.
                </>
              )}
            </p>
          </div>
          <div className="grid grid-cols-3 border-t border-white/6 md:border-l md:border-t-0">
            {[
              { n: counts.protected, label: "Protected", dot: "bg-emerald-400" },
              { n: counts.watching, label: "Watching", dot: "bg-amber-300" },
              { n: counts.none + counts.paused, label: counts.paused ? "Unlimited or paused" : "No limits", dot: "bg-neutral-600" },
            ].map((c) => (
              <div key={c.label} className="flex flex-col justify-center px-5 py-5">
                <p className="text-[1.5rem] font-semibold leading-none text-white tabular-nums">{c.n}</p>
                <p className="mt-2 flex items-center gap-1.5 text-[12px] text-neutral-500">
                  <span className={cn("h-1.5 w-1.5 rounded-full", c.dot)} aria-hidden />
                  {c.label}
                </p>
              </div>
            ))}
          </div>
          {ranAnyway > 0 && (
            <p className="border-t border-white/6 px-6 py-3 text-[12.5px] text-amber-200/90 md:col-span-2">
              {formatNumber(ranAnyway)} {plural(ranAnyway, "breach", "breaches")} ran because the rule only watches.
              Press <span className="font-medium text-amber-100">Enforce</span> on the agent to stop them.
            </p>
          )}
        </div>
      )}

      {/* Agents */}
      <section id="tour-guardrails">
        {loading ? (
          <div className="rounded-xl border border-white/8 p-6">
            <TableSkeleton rows={5} />
          </div>
        ) : agents.length === 0 ? (
          <div className="rounded-xl border border-white/8 px-6 py-14 text-center">
            <h3 className="text-[15px] font-semibold text-white">No agent activity in this window</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-neutral-500">
              Agents appear once they report calls. You can set limits for one before its first call.
            </p>
          </div>
        ) : (
          <AgentList
            agents={agents}
            outcomeOf={(a) => outcomeFor(a.agent_name, decisions)}
            canEdit={canEdit}
            busy={busy}
            rangeLabel={RANGE_LABEL[timeRange] ?? "This window"}
            onOpen={(agent) => setSeed({ agent })}
            onTogglePause={(agent) => setPending({ kind: agent.paused ? "resume" : "pause", agent })}
            onEnforce={(agent) => setPending({ kind: "enforce", agent })}
          />
        )}
      </section>

      {/* Tool access and settings, out of the way until needed */}
      <div className="grid gap-4 lg:grid-cols-2">
        <details className="group rounded-xl border border-white/8 bg-[#0f0f12]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4">
            <span>
              <span className="block text-[14px] font-medium text-white">Tool access</span>
              <span className="mt-0.5 block text-[12.5px] text-neutral-500">
                {toolNames.length === 0
                  ? "No tools seen yet."
                  : `${tagged.size} of ${toolNames.length} tools tagged. Read-only agents are refused tools that write.`}
              </span>
            </span>
            <ChevronDown size={15} className="shrink-0 text-neutral-500 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          {toolNames.length > 0 && (
            <div className="divide-y divide-white/5 border-t border-white/6">
              {toolNames.map((tool) => (
                <div key={tool} className="flex items-center justify-between gap-3 px-5 py-2">
                  <span className="truncate font-mono text-[12.5px] text-neutral-200">{tool}</span>
                  <Segmented<"read" | "write" | null>
                    label={`Access for ${tool}`}
                    value={tagFor(tool)}
                    onChange={(v) =>
                      projectId &&
                      v !== tagFor(tool) &&
                      run(`tag:${tool}`, () =>
                        v === null
                          ? api.deleteToolTag(projectId, tool)
                          : api.upsertToolTag(projectId, { tool_name: tool, access: v }),
                      )
                    }
                    options={[
                      { value: null, label: "Untagged" },
                      { value: "read", label: "Reads" },
                      { value: "write", label: "Writes" },
                    ]}
                  />
                </div>
              ))}
            </div>
          )}
        </details>

        <div className="rounded-xl border border-white/8 bg-[#0f0f12] px-5 py-4">
          <p className="text-[14px] font-medium text-white">Where limits act</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">
            Before the call in the Python SDK 0.4+ and TypeScript SDK 0.2+, and in Claude Code and Codex connected with{" "}
            <code className="text-neutral-400">--enforce</code>. Anything else is judged after the call and alerts you.{" "}
            <Link href="/docs/sdk#runtime-limits" className="text-neutral-300 underline decoration-white/20 underline-offset-2 hover:text-white">
              How it works
            </Link>
          </p>
          {settings && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/6 pt-4">
              <p className="text-[12.5px] text-neutral-400">When an SDK has no current limits</p>
              <Segmented<"open" | "closed">
                label="When limits are unavailable"
                value={settings.fail_mode}
                onChange={(fail_mode) =>
                  projectId &&
                  fail_mode !== settings.fail_mode &&
                  run("settings", () => api.updateLimitsSettings(projectId, { ...settings, fail_mode }))
                }
                options={[
                  { value: "open", label: "Let calls run" },
                  { value: "closed", label: "Stop calls" },
                ]}
              />
            </div>
          )}
        </div>
      </div>

      {pending && (
        <div className="fixed inset-0 z-70 flex items-center justify-center p-4">
          <button type="button" aria-label="Cancel" onClick={() => setPending(null)} className="absolute inset-0 cursor-default bg-black/60" />
          <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="relative w-full max-w-md rounded-xl border border-white/10 bg-[#111114] p-6 shadow-2xl">
            <h2 id="confirm-title" className="text-[15px] font-semibold text-white">
              {pending.kind === "pause" && <>Pause <span className="font-mono">{pending.agent.agent_name}</span>?</>}
              {pending.kind === "resume" && <>Resume <span className="font-mono">{pending.agent.agent_name}</span>?</>}
              {pending.kind === "enforce" && <>Stop <span className="font-mono">{pending.agent.agent_name}</span> at its limits?</>}
            </h2>
            <p className="mt-2 text-[13px] leading-relaxed text-neutral-400">
              {pending.kind === "pause" &&
                (reachOf(pending.agent.agent_name) === "coding"
                  ? "Its next prompt or tool is refused on every machine connected with --enforce, until you resume it."
                  : "Every SDK refuses its calls within about a minute, until you resume it. Your code receives a LimitReached error.")}
              {pending.kind === "resume" && "Its calls are allowed again within about a minute, subject to its limits."}
              {pending.kind === "enforce" &&
                `Its limits stay the same. From now on a call that breaks them is refused before it is sent, instead of only being recorded. ${(() => {
                  const { calls, runs } = breachTotals(pending.agent);
                  return calls + runs > 0 ? `In this window that would have been ${formatNumber(calls + runs)} ${plural(calls + runs, "breach", "breaches")}.` : "";
                })()}`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPending(null)} className={buttonSecondary}>
                Cancel
              </button>
              <button type="button" onClick={confirm} className={buttonPrimary} autoFocus>
                {pending.kind === "pause" ? "Pause" : pending.kind === "resume" ? "Resume" : "Enforce"}
              </button>
            </div>
          </div>
        </div>
      )}

      {seed && (
        <RuleEditor
          seed={seed}
          agents={agents}
          toolTags={data?.tool_tags ?? []}
          projectId={projectId}
          onClose={() => setSeed(null)}
          onSaved={() => {
            setSeed(null);
            fetchData();
          }}
        />
      )}
    </div>
  );
}
