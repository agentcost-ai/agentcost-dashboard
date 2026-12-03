import type { AgentCompliance, GuardrailBreach, GuardrailPolicyInput, LimitDecisionSummary, LimitMode } from "@/lib/api";

/* ─────────────────────────────────────────────
   Guardrails vocabulary shared by the page, the
   agent cards and the editor: what a mode does,
   whether an agent is protected, and where a
   rule can actually reach.
   ───────────────────────────────────────────── */

export const BREACH_COPY: Record<GuardrailBreach["kind"], string> = {
  undeclared_tool: "Tool outside the allowed list",
  write_in_readonly: "Write tool on a read-only agent",
  undeclared_model: "Model outside the allowed list",
  tool_calls_over_limit: "Too many tool calls in one run",
  run_cost_over_limit: "Run cost over the limit",
};

export const RUN_KINDS = new Set<GuardrailBreach["kind"]>(["tool_calls_over_limit", "run_cost_over_limit"]);

export const MODE_COPY: Record<LimitMode, { label: string; short: string; help: string }> = {
  block: {
    label: "Stop the call",
    short: "Stops calls",
    help: "Refused before it reaches the provider, so it costs nothing. Your code gets a LimitReached error.",
  },
  downgrade: {
    label: "Switch to a cheaper model",
    short: "Switches model",
    help: "The call still runs, on the model you pick. A tool has no cheaper version, so a tool is stopped.",
  },
  warn: {
    label: "Let it run, warn",
    short: "Warns only",
    help: "The call runs. Your app logs a warning once per rule, and the dashboard records it.",
  },
  observe: {
    label: "Let it run, record",
    short: "Watching only",
    help: "Nothing changes for the agent. Use it to see what a rule would catch before it stops anything.",
  },
};

/** Order the editor offers them in: the protective choices first. */
export const MODES: LimitMode[] = ["block", "downgrade", "warn", "observe"];

export type Protection = "paused" | "protected" | "warning" | "watching" | "none";

export function protectionOf(agent: AgentCompliance): Protection {
  if (agent.paused) return "paused";
  if (agent.status === "no_guardrail") return "none";
  if (agent.mode === "block" || agent.mode === "downgrade") return "protected";
  if (agent.mode === "warn") return "warning";
  return "watching";
}

export const PROTECTION_COPY: Record<Protection, { label: string; tone: string; dot: string }> = {
  paused: { label: "Paused", tone: "text-red-300 bg-red-500/10 border-red-500/25", dot: "bg-red-400" },
  protected: { label: "Protected", tone: "text-emerald-300 bg-emerald-500/10 border-emerald-500/25", dot: "bg-emerald-400" },
  warning: { label: "Warns only", tone: "text-amber-200 bg-amber-500/10 border-amber-500/25", dot: "bg-amber-300" },
  watching: { label: "Watching only", tone: "text-amber-200 bg-amber-500/10 border-amber-500/25", dot: "bg-amber-300" },
  none: { label: "No limits", tone: "text-neutral-400 bg-white/[0.03] border-white/10", dot: "bg-neutral-600" },
};

/** Where a rule for this agent can act, which differs by how it reports. */
export type Reach = "sdk" | "coding" | "unhooked";

export function reachOf(agentName: string): Reach {
  const root = agentName.split("/")[0];
  if (root === "claude-code" || root === "codex") return "coding";
  if (root === "antigravity") return "unhooked";
  return "sdk";
}

export function reachNote(agentName: string): string {
  const root = agentName.split("/")[0];
  switch (reachOf(agentName)) {
    case "coding":
      return `Stops ${root === "codex" ? "Codex" : "Claude Code"} on machines connected with agentcost connect ${root} --enforce. It cannot switch the model there, so “switch” stops instead.`;
    case "unhooked":
      return "Antigravity has no hook to stop a call. Its rules are judged after the fact and alert you.";
    default:
      return "Applied before each call by the Python SDK 0.4+ and TypeScript SDK 0.2+. Older versions only record.";
  }
}

export function breachTotals(agent: AgentCompliance): { calls: number; runs: number } {
  let calls = 0;
  let runs = 0;
  for (const b of agent.breaches) {
    if (RUN_KINDS.has(b.kind)) runs += b.count;
    else calls += b.count;
  }
  return { calls, runs };
}

export interface AgentOutcome {
  blocked: number;
  downgraded: number;
  warned: number;
  saved: number;
}

/** What the limits did for one agent, from the decisions summary. */
export function outcomeFor(agentName: string, decisions: LimitDecisionSummary | null): AgentOutcome {
  const out: AgentOutcome = { blocked: 0, downgraded: 0, warned: 0, saved: 0 };
  for (const d of decisions?.by_rule ?? []) {
    if (d.agent_name !== agentName) continue;
    if (d.action === "blocked") out.blocked += d.count;
    else if (d.action === "downgraded") out.downgraded += d.count;
    else if (d.action === "warned") out.warned += d.count;
    out.saved += d.cost_avoided_usd;
  }
  return out;
}

/** The agent's current rule as an upsert payload, with a different mode. */
export function payloadFrom(agent: AgentCompliance, mode: LimitMode): GuardrailPolicyInput {
  return {
    agent_name: agent.agent_name,
    allowed_tools: agent.allowed_tools,
    read_only: agent.read_only,
    allowed_models: agent.allowed_models,
    max_tool_calls_per_run: agent.max_tool_calls_per_run,
    max_cost_per_run_usd: agent.max_cost_per_run_usd,
    enabled: true,
    mode,
    fallback_model: mode === "downgrade" ? agent.fallback_model : null,
  };
}

/** Short, plain statements of the agent's limits, for chips. */
export function ruleChips(agent: AgentCompliance, money: (n: number) => string): string[] {
  const chips: string[] = [];
  if (agent.allowed_tools !== null) {
    chips.push(
      agent.allowed_tools.length === 0
        ? "No tools"
        : agent.allowed_tools.length <= 2
          ? `Tools: ${agent.allowed_tools.join(", ")}`
          : `${agent.allowed_tools.length} allowed tools`,
    );
  }
  if (agent.read_only) chips.push("Read-only");
  if (agent.allowed_models !== null) {
    chips.push(
      agent.allowed_models.length === 0
        ? "No models"
        : agent.allowed_models.length === 1
          ? `Only ${agent.allowed_models[0]}`
          : `${agent.allowed_models.length} allowed models`,
    );
  }
  if (agent.max_tool_calls_per_run !== null) chips.push(`≤ ${agent.max_tool_calls_per_run} tool calls / run`);
  if (agent.max_cost_per_run_usd !== null) chips.push(`≤ ${money(agent.max_cost_per_run_usd)} / run`);
  return chips;
}

export function relTime(iso: string | null): string {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} h ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

export function shortDay(iso: string): string {
  return new Date(iso + "T00:00:00Z").toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return n === 1 ? one : many;
}
