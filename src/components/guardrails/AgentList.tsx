"use client";

import { Pause, Play } from "lucide-react";
import type { AgentCompliance } from "@/lib/api";
import { formatNumber, formatCurrency, cn } from "@/lib/utils";
import {
  type AgentOutcome,
  type Protection,
  breachTotals,
  plural,
  protectionOf,
  reachOf,
  ruleChips,
} from "./shared";

/* ─────────────────────────────────────────────
   The agents as one list: each row answers, in
   order, who it is, whether it is protected,
   what its limits are, and what happened. One
   action per row; the row opens the editor.
   ───────────────────────────────────────────── */

const STATUS: Record<Protection, { label: string; dot: string; text: string }> = {
  paused: { label: "Paused", dot: "bg-red-400", text: "text-red-300" },
  protected: { label: "Protected", dot: "bg-emerald-400", text: "text-neutral-100" },
  warning: { label: "Warns only", dot: "bg-amber-300", text: "text-neutral-100" },
  watching: { label: "Watching", dot: "bg-amber-300", text: "text-neutral-100" },
  none: { label: "No limits", dot: "bg-neutral-600", text: "text-neutral-400" },
};

const REACH_LABEL = { sdk: "SDK", coding: "--enforce", unhooked: "Not stoppable" } as const;

function consequence(agent: AgentCompliance, p: Protection): string {
  if (p === "paused") return "Every call refused";
  if (p === "none") return "Anything goes";
  if (agent.mode === "downgrade") return agent.fallback_model ? `Switches to ${agent.fallback_model}` : "Switches model";
  if (agent.mode === "block") return "Stops the call";
  if (agent.mode === "warn") return "Lets it run, warns";
  return "Lets it run, records";
}

interface RowProps {
  agent: AgentCompliance;
  outcome: AgentOutcome;
  canEdit: boolean;
  busy: boolean;
  onOpen: () => void;
  onTogglePause: () => void;
  onEnforce: () => void;
}

function Row({ agent, outcome, canEdit, busy, onOpen, onTogglePause, onEnforce }: RowProps) {
  const p = protectionOf(agent);
  const status = STATUS[p];
  const chips = ruleChips(agent, formatCurrency);
  const { calls, runs } = breachTotals(agent);
  const ran = calls + runs;
  const acted = outcome.blocked + outcome.downgraded;
  const reach = reachOf(agent.agent_name);
  const gap = (p === "watching" || p === "warning") && ran > 0 && reach !== "unhooked";

  let result: { text: string; tone: string };
  if (acted > 0) {
    const parts = [
      outcome.blocked > 0 && `${formatNumber(outcome.blocked)} stopped`,
      outcome.downgraded > 0 && `${formatNumber(outcome.downgraded)} switched`,
    ].filter(Boolean);
    result = {
      text: parts.join(", ") + (outcome.saved >= 0.01 ? ` · ${formatCurrency(outcome.saved)} saved` : ""),
      tone: "text-emerald-300",
    };
  } else if (gap) {
    result = { text: `${formatNumber(ran)} ${plural(ran, "breach", "breaches")} ran`, tone: "text-amber-300" };
  } else if (p === "none" || p === "paused") {
    result = { text: `${formatNumber(agent.total_calls)} ${plural(agent.total_calls, "call")}`, tone: "text-neutral-500" };
  } else {
    result = { text: "Within limits", tone: "text-neutral-500" };
  }

  const action = gap
    ? { label: "Enforce", onClick: onEnforce, strong: true, title: "Stop these calls from now on, keeping the same limits" }
    : p === "none"
      ? { label: "Set limits", onClick: onOpen, strong: false, title: undefined }
      : { label: "Edit", onClick: onOpen, strong: false, title: undefined };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        "group grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 px-5 py-4 transition-colors hover:bg-white/[0.025] focus-visible:bg-white/[0.03] focus-visible:outline-none",
        "md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_auto]",
      )}
    >
      {/* Agent */}
      <div className="min-w-0">
        <p className="truncate font-mono text-[13.5px] text-white">{agent.agent_name}</p>
        <p className="mt-0.5 text-[12px] text-neutral-500">
          {formatCurrency(agent.total_cost)}
          <span className="text-neutral-700"> · </span>
          {REACH_LABEL[reach]}
        </p>
      </div>

      {/* Protection */}
      <div className="order-3 col-span-2 min-w-0 md:order-none md:col-span-1">
        <p className={cn("flex items-center gap-2 text-[13px]", status.text)}>
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", status.dot)} aria-hidden />
          {status.label}
        </p>
        <p className="mt-0.5 truncate pl-3.5 text-[12px] text-neutral-500">{consequence(agent, p)}</p>
      </div>

      {/* Limits */}
      <div className="order-4 col-span-2 hidden min-w-0 md:order-none md:col-span-1 md:block">
        {chips.length === 0 ? (
          <span className="text-[12.5px] text-neutral-600">—</span>
        ) : (
          <p className="truncate text-[12.5px] text-neutral-300" title={chips.join(" · ")}>
            {chips.slice(0, 2).join(" · ")}
            {chips.length > 2 && <span className="text-neutral-500"> +{chips.length - 2}</span>}
          </p>
        )}
      </div>

      {/* Result */}
      <div className="order-5 col-span-2 min-w-0 md:order-none md:col-span-1">
        <p className={cn("truncate text-[13px] tabular-nums", result.tone)}>{result.text}</p>
      </div>

      {/* Actions */}
      <div className="order-2 flex items-center justify-end gap-1 md:order-none" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onTogglePause}
          disabled={!canEdit || busy || (reach === "unhooked" && !agent.paused)}
          aria-label={agent.paused ? `Resume ${agent.agent_name}` : `Pause ${agent.agent_name}`}
          title={agent.paused ? "Resume: allow its calls again" : reach === "unhooked" ? "Antigravity cannot be paused" : "Pause: refuse every call"}
          className={cn(
            "flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-neutral-500 transition-colors hover:bg-white/5 hover:text-white disabled:cursor-not-allowed disabled:opacity-30",
            agent.paused ? "text-red-300" : "opacity-60 group-hover:opacity-100",
          )}
        >
          {agent.paused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <button
          type="button"
          onClick={action.onClick}
          disabled={!canEdit || busy}
          title={action.title}
          className={cn(
            "h-8 min-w-[76px] cursor-pointer rounded-md px-3 text-[12.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            action.strong
              ? "bg-white text-neutral-900 hover:bg-neutral-200"
              : "border border-white/10 text-neutral-300 hover:border-white/20 hover:text-white",
          )}
        >
          {action.label}
        </button>
      </div>
    </div>
  );
}

interface ListProps {
  agents: AgentCompliance[];
  outcomeOf: (agent: AgentCompliance) => AgentOutcome;
  canEdit: boolean;
  busy: string | null;
  rangeLabel: string;
  onOpen: (agent: AgentCompliance) => void;
  onTogglePause: (agent: AgentCompliance) => void;
  onEnforce: (agent: AgentCompliance) => void;
}

export function AgentList({ agents, outcomeOf, canEdit, busy, rangeLabel, onOpen, onTogglePause, onEnforce }: ListProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/8 bg-[#0f0f12]">
      <div className="hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_auto] gap-x-6 border-b border-white/6 px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.1em] text-neutral-500 md:grid">
        <span>Agent</span>
        <span>Protection</span>
        <span>Limits</span>
        <span>{rangeLabel}</span>
        <span className="w-[112px]" />
      </div>
      <div className="divide-y divide-white/5">
        {agents.map((agent) => (
          <Row
            key={agent.agent_name}
            agent={agent}
            outcome={outcomeOf(agent)}
            canEdit={canEdit}
            busy={busy === agent.agent_name}
            onOpen={() => onOpen(agent)}
            onTogglePause={() => onTogglePause(agent)}
            onEnforce={() => onEnforce(agent)}
          />
        ))}
      </div>
    </div>
  );
}
