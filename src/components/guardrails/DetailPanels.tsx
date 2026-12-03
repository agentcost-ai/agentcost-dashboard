"use client";

import { ShieldAlert } from "lucide-react";
import type { AgentCompliance, RunStats } from "@/lib/api";
import { formatNumber, formatCurrency, cn } from "@/lib/utils";
import { BREACH_COPY, RUN_KINDS, relTime, shortDay } from "./shared";

/* What an agent actually used in the window: tools, models, run sizes and
   every breach. Shown under an agent card on demand. */

export function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">{children}</p>;
}

function UsageBar({ pct, bad }: { pct: number; bad?: boolean }) {
  return (
    <span className="block h-1 w-full overflow-hidden rounded-full bg-white/8">
      <span
        className={cn("block h-full rounded-full", bad ? "bg-red-400" : "bg-neutral-300")}
        style={{ width: `${Math.max(2, Math.min(100, pct))}%` }}
      />
    </span>
  );
}

export function ToolsPanel({ agent }: { agent: AgentCompliance }) {
  const max = Math.max(1, ...agent.tool_usage.map((t) => t.calls));
  if (agent.tool_usage.length === 0) {
    return (
      <div>
        <Label>Tools</Label>
        <p className="mt-2 text-[13px] text-neutral-500">
          No instrumented tool calls. Wrap calls in <code className="text-neutral-400">track_costs.tool()</code> to
          judge a tool boundary.
        </p>
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>Tools</Label>
        <span className="text-[11.5px] text-neutral-600">{formatNumber(agent.tracked_tool_calls)} instrumented calls</span>
      </div>
      <ul className="mt-2 space-y-2">
        {agent.tool_usage.map((t) => (
          <li key={t.tool_name} className="text-[12.5px]">
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2">
                <span className={cn("truncate font-mono", t.breach_kind ? "text-red-300" : "text-neutral-200")}>
                  {t.tool_name}
                </span>
                {t.access && <span className="shrink-0 text-[11px] text-neutral-600">{t.access}</span>}
                {agent.read_only && !t.access && !t.breach_kind && (
                  <span className="shrink-0 text-[11px] text-neutral-600">untagged</span>
                )}
              </span>
              <span className="shrink-0 tabular-nums text-neutral-400">
                {formatNumber(t.calls)}
                <span className="text-neutral-600"> · {relTime(t.last_seen)}</span>
              </span>
            </div>
            <div className="mt-1">
              <UsageBar pct={(t.calls / max) * 100} bad={Boolean(t.breach_kind)} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ModelsPanel({ agent }: { agent: AgentCompliance }) {
  const totalCost = Math.max(1e-9, agent.model_usage.reduce((s, m) => s + m.cost, 0));
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>Models</Label>
        <span className="text-[11.5px] text-neutral-600">{formatCurrency(agent.total_cost)} in window</span>
      </div>
      {agent.model_usage.length === 0 ? (
        <p className="mt-2 text-[13px] text-neutral-500">No calls in this window.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {agent.model_usage.map((m) => (
            <li key={m.model} className="text-[12.5px]">
              <div className="flex items-center justify-between gap-3">
                <span className={cn("truncate font-mono", m.permitted ? "text-neutral-200" : "text-red-300")}>
                  {m.model}
                </span>
                <span className="shrink-0 tabular-nums text-neutral-400">
                  {formatCurrency(m.cost)}
                  <span className="text-neutral-600"> · {formatNumber(m.calls)} calls</span>
                </span>
              </div>
              <div className="mt-1">
                <UsageBar pct={(m.cost / totalCost) * 100} bad={!m.permitted} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function RunsPanel({
  agent,
  onSuggest,
}: {
  agent: AgentCompliance;
  onSuggest: (stats: RunStats) => void;
}) {
  const s = agent.run_stats;
  if (!s) {
    return (
      <div>
        <Label>Per run</Label>
        <p className="mt-2 text-[13px] text-neutral-500">
          No runs seen. Wrap a run in <code className="text-neutral-400">track_costs.workflow()</code> to judge
          per-run limits.
        </p>
      </div>
    );
  }
  const rows: { label: string; p50: string; p95: string; max: string; limit: string | null; over: boolean }[] = [
    {
      label: "Tool calls",
      p50: String(s.p50_tool_calls),
      p95: String(s.p95_tool_calls),
      max: String(s.max_tool_calls),
      limit: agent.max_tool_calls_per_run !== null ? String(agent.max_tool_calls_per_run) : null,
      over: agent.max_tool_calls_per_run !== null && s.max_tool_calls > agent.max_tool_calls_per_run,
    },
    {
      label: "Cost",
      p50: formatCurrency(s.p50_cost),
      p95: formatCurrency(s.p95_cost),
      max: formatCurrency(s.max_cost),
      limit: agent.max_cost_per_run_usd !== null ? formatCurrency(agent.max_cost_per_run_usd) : null,
      over: agent.max_cost_per_run_usd !== null && s.max_cost > agent.max_cost_per_run_usd,
    },
  ];
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>Per run</Label>
        <span className="text-[11.5px] text-neutral-600">{formatNumber(s.runs)} runs</span>
      </div>
      <table className="mt-2 w-full text-[12.5px] tabular-nums">
        <thead>
          <tr className="text-[11px] text-neutral-600">
            <th className="pb-1 text-left font-normal"></th>
            <th className="pb-1 text-right font-normal">p50</th>
            <th className="pb-1 text-right font-normal">p95</th>
            <th className="pb-1 text-right font-normal">max</th>
            <th className="pb-1 text-right font-normal">limit</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} className="border-t border-white/6">
              <td className="py-1.5 text-neutral-400">{r.label}</td>
              <td className="py-1.5 text-right text-neutral-300">{r.p50}</td>
              <td className="py-1.5 text-right text-neutral-300">{r.p95}</td>
              <td className={cn("py-1.5 text-right", r.over ? "text-red-300" : "text-neutral-200")}>{r.max}</td>
              <td className="py-1.5 text-right text-neutral-200">{r.limit ?? <span className="text-neutral-600">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(agent.max_tool_calls_per_run === null || agent.max_cost_per_run_usd === null) && (
        <button
          type="button"
          onClick={() => onSuggest(s)}
          className="mt-2 cursor-pointer text-[12px] text-neutral-400 underline decoration-white/20 underline-offset-2 hover:text-white"
        >
          Set limits from p95
        </button>
      )}
    </div>
  );
}

export function BreachSeries({ agent }: { agent: AgentCompliance }) {
  if (agent.breach_series.length === 0) return null;
  const max = Math.max(1, ...agent.breach_series.map((d) => d.count));
  const total = agent.breach_series.reduce((s, d) => s + d.count, 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <Label>Breaches by day</Label>
        <span className="text-[11.5px] text-neutral-600">{formatNumber(total)} in window</span>
      </div>
      <div className="mt-3 flex h-12 items-end gap-1" role="img" aria-label="Breaching calls per day">
        {agent.breach_series.map((d) => (
          <span
            key={d.day}
            title={`${shortDay(d.day)}: ${formatNumber(d.count)}`}
            className="flex-1 rounded-sm bg-red-400/80"
            style={{ height: `${Math.max(6, (d.count / max) * 100)}%` }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-neutral-600">
        <span>{shortDay(agent.breach_series[0].day)}</span>
        <span>{shortDay(agent.breach_series[agent.breach_series.length - 1].day)}</span>
      </div>
    </div>
  );
}

export function BreachList({ agent }: { agent: AgentCompliance }) {
  if (agent.breaches.length === 0) return null;
  return (
    <ul className="divide-y divide-red-900/30 overflow-hidden rounded-lg border border-red-900/40">
      {agent.breaches.map((b) => (
        <li
          key={`${b.kind}-${b.subject}`}
          className="flex flex-col gap-1 bg-red-950/15 px-4 py-2.5 text-[13px] sm:flex-row sm:items-center sm:gap-4"
        >
          <ShieldAlert size={14} className="hidden shrink-0 text-red-400 sm:block" aria-hidden />
          <span className="text-red-200">{BREACH_COPY[b.kind]}</span>
          <span className="font-mono text-[12.5px] text-red-300/90">
            {RUN_KINDS.has(b.kind)
              ? `worst run ${b.subject.slice(0, 8)}… · ${
                  b.kind === "run_cost_over_limit" ? formatCurrency(b.observed ?? 0) : `${b.observed} calls`
                } vs limit ${b.kind === "run_cost_over_limit" ? formatCurrency(b.limit ?? 0) : b.limit}`
              : b.subject}
          </span>
          <span className="tabular-nums text-neutral-400 sm:ml-auto">
            {formatNumber(b.count)} {RUN_KINDS.has(b.kind) ? `run${b.count === 1 ? "" : "s"}` : `call${b.count === 1 ? "" : "s"}`}
            {b.last_seen && <span className="text-neutral-600"> · {relTime(b.last_seen)}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
