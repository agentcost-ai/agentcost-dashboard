/**
 * Demo mode dataset — a realistic, internally-consistent story.
 *
 * "NovaDesk AI" is a fictional customer-support AI startup running 7 agents
 * in production, plus Claude Code and Codex for its own developers, spending ~$3.4k/month on LLM calls, with ~$1.5k/month of
 * discoverable savings on the Optimizations page (the demo's proof moment).
 *
 * All aggregates (overview, timeseries, agents, models) are derived from the
 * same agent profiles so the numbers cross-check — an engineer poking at the
 * demo should never catch the data contradicting itself.
 */

import type {
  AnalyticsOverview,
  AgentStats,
  ModelStats,
  TimeSeriesPoint,
  Event,
  OptimizationSuggestion,
  OptimizationSummary,
  Recommendation,
  ProjectInfo,
  ProjectListItem,
  ProjectMember,
  ProjectBudgetSettings,
  NotificationListResponse,
  UserProfile,
  SessionInfo,
  ExecutiveReport,
  MetricDelta,
  WorkflowStats,
  StepStats,
  ToolStats,
  RepeatedWorkFinding,
  TraceSummary,
  RunCostDistribution,
  OutcomeStats,
  Guardrail,
  LimitDecisionSummary,
  GuardrailComplianceResponse,
  AgentCompliance,
  ToolAccessTag,
} from "@/lib/api";

export const DEMO_PROJECT_ID = "demo-project";
export const DEMO_PROJECT_NAME = "NovaDesk AI · Production";

// ── Deterministic PRNG so the demo looks alive but stays consistent ──────
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// USD per 1M tokens (input, output) — matches real provider pricing.
const PRICING: Record<string, [number, number]> = {
  "gpt-4o": [2.5, 10.0],
  "gpt-4o-mini": [0.15, 0.6],
  "gpt-4.1": [2.0, 8.0],
  "claude-sonnet-4-5": [3.0, 15.0],
  "claude-opus-4-1": [15.0, 75.0],
  "gpt-5-codex": [1.25, 10.0],
};

interface AgentProfile {
  name: string;
  model: string;
  callsPerDay: number;
  inTokens: number;
  outTokens: number;
  avgLatencyMs: number;
  errorRate: number;
}

export const AGENTS: AgentProfile[] = [
  { name: "support-triage-agent", model: "gpt-4o", callsPerDay: 3200, inTokens: 1800, outTokens: 420, avgLatencyMs: 950, errorRate: 0.012 },
  { name: "faq-bot", model: "gpt-4o", callsPerDay: 4100, inTokens: 900, outTokens: 220, avgLatencyMs: 720, errorRate: 0.034 },
  { name: "research-agent", model: "claude-sonnet-4-5", callsPerDay: 420, inTokens: 9000, outTokens: 1800, avgLatencyMs: 4200, errorRate: 0.018 },
  { name: "report-writer", model: "gpt-4.1", callsPerDay: 600, inTokens: 6500, outTokens: 2400, avgLatencyMs: 5100, errorRate: 0.009 },
  { name: "code-review-agent", model: "claude-opus-4-1", callsPerDay: 90, inTokens: 7000, outTokens: 1400, avgLatencyMs: 6300, errorRate: 0.011 },
  { name: "email-drafter", model: "gpt-4o-mini", callsPerDay: 2500, inTokens: 700, outTokens: 300, avgLatencyMs: 880, errorRate: 0.007 },
  { name: "sentiment-classifier", model: "gpt-4o", callsPerDay: 5500, inTokens: 280, outTokens: 12, avgLatencyMs: 340, errorRate: 0.004 },
  // Coding agents, tracked from their session logs: no latency is recorded
  // for them, exactly as on the real product.
  { name: "claude-code", model: "claude-sonnet-4-5", callsPerDay: 300, inTokens: 26000, outTokens: 700, avgLatencyMs: 0, errorRate: 0.006 },
  { name: "codex", model: "gpt-5-codex", callsPerDay: 260, inTokens: 22000, outTokens: 600, avgLatencyMs: 0, errorRate: 0.004 },
];

export function perCallCost(p: AgentProfile): number {
  const [inP, outP] = PRICING[p.model];
  return (p.inTokens * inP + p.outTokens * outP) / 1_000_000;
}

/** Share of an agent's spend lost to identical calls repeated inside one run. */
export const REPEAT_SHARE: Record<string, number> = {
  "support-triage-agent": 0.108,
  "research-agent": 0.03,
};

/** Calendar date (UTC) of the day `daysAgo`, the key every daily series shares. */
export function demoDayKey(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

/**
 * One agent's spend on the day `daysAgo` of a `days`-long window. The
 * repeated-work share comes out of every day and lands on the day before
 * today, where the retry loop ran, so the days still add up to the agent's
 * total and every chart built from this agrees on the peak.
 */
export function dailyAgentCost(p: AgentProfile, daysAgo: number, days: number): number {
  const base = p.callsPerDay * dayMultiplier(daysAgo) * perCallCost(p);
  const share = REPEAT_SHARE[p.name] ?? 0;
  if (share === 0 || days < 2) return base;
  let windowMult = 0;
  for (let d = 0; d < days; d++) windowMult += dayMultiplier(d);
  const total = p.callsPerDay * windowMult * perCallCost(p);
  return base * (1 - share) + (daysAgo === 1 ? total * share : 0);
}

export function rangeToDays(range: string): number {
  const map: Record<string, number> = { "1h": 1, "24h": 1, "7d": 7, "30d": 30, "90d": 90 };
  return map[range] ?? 7;
}

/**
 * Per-day activity multiplier: weekend dips, slight growth trend, and a
 * seeded wobble so the chart looks like real traffic.
 * `daysAgo` = 0 is today.
 */
export function dayMultiplier(daysAgo: number): number {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const dow = date.getDay();
  const weekend = dow === 0 || dow === 6 ? 0.55 : 1.0;
  const trend = 1.0 - daysAgo * 0.0035; // ~10% growth over 30 days
  const rand = mulberry32(daysAgo * 7919)();
  const wobble = 0.88 + rand * 0.24; // ±12%
  return weekend * trend * wobble;
}

// ── Analytics ─────────────────────────────────────────────────────────────

export function demoOverview(range: string): AnalyticsOverview {
  const days = rangeToDays(range);
  let mult = 0;
  for (let d = 0; d < days; d++) mult += dayMultiplier(d);
  if (range === "1h") mult = dayMultiplier(0) / 24;
  if (range === "24h") mult = dayMultiplier(0);

  let cost = 0, calls = 0, inTok = 0, outTok = 0, latWeighted = 0, latCalls = 0, errWeighted = 0;
  for (const p of AGENTS) {
    const c = p.callsPerDay * mult;
    calls += c;
    if (p.avgLatencyMs > 0) latCalls += c;
    // Rounded per agent, exactly as the agent and model tables round it, so
    // the headline total is the sum of the rows beneath it to the cent.
    cost += round2(Math.round(c) * perCallCost(p));
    inTok += c * p.inTokens;
    outTok += c * p.outTokens;
    latWeighted += c * p.avgLatencyMs;
    errWeighted += c * p.errorRate;
  }
  const totalTokens = inTok + outTok;
  return {
    total_cost: round2(cost),
    total_calls: Math.round(calls),
    total_tokens: Math.round(totalTokens),
    total_input_tokens: Math.round(inTok),
    total_output_tokens: Math.round(outTok),
    avg_cost_per_call: calls > 0 ? cost / calls : 0,
    avg_tokens_per_call: calls > 0 ? Math.round(totalTokens / calls) : 0,
    // Calls with no measured latency are left out, as the API does.
    avg_latency_ms: latCalls > 0 ? Math.round(latWeighted / latCalls) : 0,
    success_rate: calls > 0 ? round2(100 * (1 - errWeighted / calls)) : 100,
  };
}

export function demoAgentStats(range: string, limit: number): AgentStats[] {
  const days = rangeToDays(range);
  let mult = 0;
  for (let d = 0; d < days; d++) mult += dayMultiplier(d);

  return AGENTS.map((p) => {
    const calls = Math.round(p.callsPerDay * mult);
    return {
      agent_name: p.name,
      total_calls: calls,
      total_cost: round2(calls * perCallCost(p)),
      total_tokens: Math.round(calls * (p.inTokens + p.outTokens)),
      avg_latency_ms: p.avgLatencyMs,
      success_rate: round2(100 * (1 - p.errorRate)),
    };
  })
    .sort((a, b) => b.total_cost - a.total_cost)
    .slice(0, limit);
}

export function demoModelStats(range: string, limit: number): ModelStats[] {
  const days = rangeToDays(range);
  let mult = 0;
  for (let d = 0; d < days; d++) mult += dayMultiplier(d);

  const byModel = new Map<string, ModelStats>();
  for (const p of AGENTS) {
    const calls = Math.round(p.callsPerDay * mult);
    const existing = byModel.get(p.model) ?? {
      model: p.model,
      total_calls: 0,
      total_cost: 0,
      total_tokens: 0,
      avg_latency_ms: 0,
      input_tokens: 0,
      output_tokens: 0,
    };
    const latencyTotal =
      existing.avg_latency_ms * existing.total_calls + p.avgLatencyMs * calls;
    existing.total_calls += calls;
    existing.total_cost = round2(existing.total_cost + round2(calls * perCallCost(p)));
    existing.input_tokens += Math.round(calls * p.inTokens);
    existing.output_tokens += Math.round(calls * p.outTokens);
    existing.total_tokens = existing.input_tokens + existing.output_tokens;
    existing.avg_latency_ms =
      existing.total_calls > 0
        ? Math.round(latencyTotal / existing.total_calls)
        : 0;
    byModel.set(p.model, existing);
  }
  return [...byModel.values()]
    .sort((a, b) => b.total_cost - a.total_cost)
    .slice(0, limit);
}

export function demoTimeSeries(range: string): TimeSeriesPoint[] {
  const days = rangeToDays(range);
  const points: TimeSeriesPoint[] = [];

  if (range === "1h" || range === "24h") {
    // Hourly points with a day/night traffic curve.
    const hours = range === "1h" ? 1 : 24;
    const now = new Date();
    for (let h = hours - 1; h >= 0; h--) {
      const ts = new Date(now.getTime() - h * 3600_000);
      const hourOfDay = ts.getHours();
      const curve = 0.45 + 0.55 * Math.sin((Math.PI * (hourOfDay - 4)) / 20) ** 2;
      const rand = mulberry32(hourOfDay * 31 + 17)();
      const mult = (dayMultiplier(0) / 24) * curve * (0.85 + rand * 0.3) * 1.6;
      points.push(buildPoint(ts, mult));
    }
    return points;
  }

  for (let d = days - 1; d >= 0; d--) {
    // Same day keys and per-agent costs as the Agents data, so the total
    // here is exactly the sum of what each agent shows for the day.
    const point = buildPoint(new Date(`${demoDayKey(d)}T00:00:00.000Z`), dayMultiplier(d));
    point.cost = round2(AGENTS.reduce((sum, p) => sum + dailyAgentCost(p, d, days), 0));
    points.push(point);
  }
  return points;
}

function buildPoint(ts: Date, mult: number): TimeSeriesPoint {
  let cost = 0, calls = 0, tokens = 0;
  for (const p of AGENTS) {
    const c = p.callsPerDay * mult;
    calls += c;
    cost += c * perCallCost(p);
    tokens += c * (p.inTokens + p.outTokens);
  }
  return {
    timestamp: ts.toISOString(),
    cost: round2(cost),
    calls: Math.round(calls),
    tokens: Math.round(tokens),
  };
}

// ── Events (raw log) ──────────────────────────────────────────────────────

const SAMPLE_ERRORS = [
  "Rate limit exceeded (429): retry after 12s",
  "Context length exceeded for model",
  "Upstream timeout after 30000ms",
];

let eventCache: Event[] | null = null;

/** ~480 events over the last 48h, interleaved across agents, newest first. */
/**
 * Trace fields for a demo event. Only the two agents that map onto the demo
 * workflows carry them, so the Events page shows both traced and untraced
 * rows the way a partially-instrumented project does.
 */
function traceFieldsFor(
  agentName: string,
  index: number,
  rand: () => number,
): Partial<Event> {
  const profile = WORKFLOWS.find((w) =>
    agentName === "support-triage-agent"
      ? w.name === "support-triage"
      : agentName === "research-agent" && w.name === "research-brief",
  );
  if (!profile) return {};

  const step = profile.steps[Math.floor(rand() * profile.steps.length)];
  return {
    trace_id: `${profile.name.slice(0, 4)}-${(0x2a00 + index).toString(16)}`,
    workflow: profile.name,
    step_name: step.name,
    tool_name: step.tool ? step.name : null,
  };
}

export function demoEvents(): Event[] {
  if (eventCache) return eventCache;
  const rand = mulberry32(424242);
  const events: Event[] = [];
  const now = Date.now();
  const totalPerDay = AGENTS.reduce((s, p) => s + p.callsPerDay, 0);

  for (let i = 0; i < 480; i++) {
    // Pick an agent weighted by call volume.
    let pick = rand() * totalPerDay;
    let profile = AGENTS[0];
    for (const p of AGENTS) {
      pick -= p.callsPerDay;
      if (pick <= 0) {
        profile = p;
        break;
      }
    }
    const ageMs = Math.floor(rand() * 48 * 3600_000 * (0.3 + 0.7 * rand()));
    const inTok = Math.max(20, Math.round(profile.inTokens * (0.6 + rand() * 0.8)));
    const outTok = Math.max(5, Math.round(profile.outTokens * (0.6 + rand() * 0.8)));
    const [inP, outP] = PRICING[profile.model];
    const failed = rand() < profile.errorRate * 2; // slightly over-sample errors so they're visible
    events.push({
      id: `demo-evt-${i.toString().padStart(4, "0")}`,
      project_id: DEMO_PROJECT_ID,
      agent_name: profile.name,
      model: profile.model,
      input_tokens: inTok,
      output_tokens: failed ? 0 : outTok,
      total_tokens: inTok + (failed ? 0 : outTok),
      cost: failed ? 0 : (inTok * inP + outTok * outP) / 1_000_000,
      latency_ms: Math.round(profile.avgLatencyMs * (0.5 + rand() * 1.4)),
      timestamp: new Date(now - ageMs).toISOString(),
      success: !failed,
      error: failed ? SAMPLE_ERRORS[Math.floor(rand() * SAMPLE_ERRORS.length)] : null,
      ...traceFieldsFor(profile.name, i, rand),
    });
  }
  events.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  eventCache = events;
  return events;
}

export function demoEventCount(): number {
  // Matches the 30-day overview scale, not just the 480 in the sample log.
  return demoOverview("30d").total_calls;
}

// ── Optimizations (the proof moment) ─────────────────────────────────────

export function demoOptimizationSuggestions(): OptimizationSuggestion[] {
  const monthly = (p: AgentProfile) => p.callsPerDay * 30 * perCallCost(p);
  const codeReview = AGENTS.find((a) => a.name === "code-review-agent")!;
  const sentiment = AGENTS.find((a) => a.name === "sentiment-classifier")!;
  const faq = AGENTS.find((a) => a.name === "faq-bot")!;
  const triage = AGENTS.find((a) => a.name === "support-triage-agent")!;

  return [
    {
      type: "non_llm_candidate",
      title: "sentiment-classifier looks like classification, not generation",
      description:
        "sentiment-classifier made 165,000 calls to gpt-4o and never returned more than 14 output tokens (averaging 12). Inputs repeat 63% of the time, so the label set is bounded. A smaller model, a trained classifier, or a lookup table would likely do the same job.",
      estimated_savings_monthly: round2(monthly(sentiment)),
      estimated_savings_percent: 100,
      priority: "high",
      action_items: [
        "Log sentiment-classifier's inputs and outputs for a day to recover the label set",
        "Cache first: 63% of inputs repeat, which is a same-day win needing no model change",
        "Train a classifier on that log, or replace gpt-4o with the cheapest model that holds accuracy",
        "Shadow the replacement against the current model before cutting over",
        "Keep gpt-4o as the fallback for inputs the classifier scores with low confidence",
      ],
      agent_name: "sentiment-classifier",
      model: "gpt-4o",
      metrics: {
        calls: sentiment.callsPerDay * 30,
        distinct_inputs: Math.round(sentiment.callsPerDay * 30 * 0.37),
        repeat_rate: 63,
        max_output_tokens: 14,
        avg_output_tokens: sentiment.outTokens,
        window_cost: round2(monthly(sentiment)),
        savings_is_ceiling: true,
        coverage_days: 30,
      },
    },
    {
      type: "model_downgrade",
      title: "Switch code-review-agent to Claude Sonnet 4.5",
      description:
        "code-review-agent runs Claude Opus 4.1 for structured diff reviews. Benchmarks for this output profile show Sonnet 4.5 matches review quality at 1/5th the price.",
      estimated_savings_monthly: round2(monthly(codeReview) * 0.8),
      estimated_savings_percent: 80,
      priority: "high",
      action_items: [
        "Change model parameter from claude-opus-4-1 to claude-sonnet-4-5",
        "A/B the next 100 reviews against the Opus baseline",
        "Keep Opus as fallback for diffs over 5k lines",
      ],
      agent_name: "code-review-agent",
      model: "claude-opus-4-1",
      alternative_model: "claude-sonnet-4-5",
      metrics: {
        current_calls: codeReview.callsPerDay * 30,
        current_monthly_cost: round2(monthly(codeReview)),
        avg_input_tokens: codeReview.inTokens,
        avg_output_tokens: codeReview.outTokens,
        savings_percentage: 80,
        quality_impact: "negligible for structured review tasks",
        source: "learned",
        confidence_score: 0.92,
        times_implemented: 14,
        savings_accuracy: 93,
      },
    },
    {
      type: "model_downgrade",
      title: "sentiment-classifier doesn't need GPT-4o",
      description:
        "This agent emits 12-token classification labels. GPT-4o-mini handles single-label classification at near-identical accuracy for 94% less.",
      estimated_savings_monthly: round2(monthly(sentiment) * 0.94),
      estimated_savings_percent: 94,
      priority: "high",
      action_items: [
        "Swap gpt-4o for gpt-4o-mini in the classifier config",
        "Validate on a 500-sample labelled set before full rollout",
      ],
      agent_name: "sentiment-classifier",
      model: "gpt-4o",
      alternative_model: "gpt-4o-mini",
      metrics: {
        current_calls: sentiment.callsPerDay * 30,
        current_monthly_cost: round2(monthly(sentiment)),
        avg_input_tokens: sentiment.inTokens,
        avg_output_tokens: sentiment.outTokens,
        savings_percentage: 94,
        quality_impact: "minimal for classification tasks",
        source: "learned",
        confidence_score: 0.97,
        times_implemented: 31,
        savings_accuracy: 96,
      },
    },
    {
      type: "caching",
      title: "Cache faq-bot responses: 38% duplicate prompts",
      description:
        "38% of faq-bot calls in the last 30 days were byte-identical prompts (top repeats: password reset, billing cycle, plan limits). A response cache with a 24h TTL eliminates most of them.",
      estimated_savings_monthly: round2(monthly(faq) * 0.38),
      estimated_savings_percent: 38,
      priority: "medium",
      action_items: [
        "Add a prompt-hash response cache in front of faq-bot",
        "Start with a 24h TTL and exclude account-specific queries",
      ],
      agent_name: "faq-bot",
      model: "gpt-4o",
      alternative_model: null,
      metrics: {
        current_calls: faq.callsPerDay * 30,
        current_monthly_cost: round2(monthly(faq)),
        duplicate_rate: 0.38,
        savings_percentage: 38,
        source: "dynamic",
      },
    },
    {
      type: "model_downgrade",
      title: "Pilot GPT-4o-mini for support-triage-agent",
      description:
        "Triage is a routing decision, not generation. Teams with this call profile cut cost ~88% moving routing to gpt-4o-mini; worth piloting on 10% of traffic.",
      estimated_savings_monthly: round2(monthly(triage) * 0.88),
      estimated_savings_percent: 88,
      priority: "medium",
      action_items: [
        "Route 10% of triage traffic to gpt-4o-mini",
        "Compare mis-route rate against the GPT-4o baseline for a week",
      ],
      agent_name: "support-triage-agent",
      model: "gpt-4o",
      alternative_model: "gpt-4o-mini",
      metrics: {
        current_calls: triage.callsPerDay * 30,
        current_monthly_cost: round2(monthly(triage)),
        avg_input_tokens: triage.inTokens,
        avg_output_tokens: triage.outTokens,
        savings_percentage: 88,
        quality_impact: "low risk — pilot recommended",
        source: "dynamic",
        confidence_score: 0.71,
      },
    },
  ];
}

export function demoOptimizationSummary(): OptimizationSummary {
  const suggestions = demoOptimizationSuggestions();
  // The classifier's full replacement ceiling overlaps its model switch.
  const savings = suggestions
    .filter(s => !s.metrics?.savings_is_ceiling)
    .map(s => ({ title: s.title, type: s.type, savings: s.estimated_savings_monthly ?? 0 }))
    .sort((a, b) => b.savings - a.savings);
  const totalSavings = savings.reduce((sum, s) => sum + s.savings, 0);
  const spend = demoOverview("30d").total_cost;
  const byType: Record<string, { count: number; savings: number }> = {};
  for (const s of suggestions) {
    byType[s.type] = byType[s.type] ?? { count: 0, savings: 0 };
    byType[s.type].count += 1;
  }
  for (const s of savings) {
    byType[s.type].savings = round2(byType[s.type].savings + s.savings);
  }
  return {
    total_potential_savings_monthly: round2(totalSavings),
    savings_breakdown: savings,
    total_potential_savings_percent: round2((100 * totalSavings) / spend),
    current_monthly_spend: spend,
    suggestion_count: suggestions.length,
    high_priority_count: suggestions.filter((s) => s.priority === "high").length,
    by_type: byType,
    effectiveness: {
      total_recommendations: 11,
      implemented: 3,
      dismissed: 2,
      pending: 4,
      expired: 2,
      implementation_rate: 27.3,
      estimated_savings_total: 612.4,
      actual_savings_total: 559.1,
      accuracy_percent: 91.3,
    },
    suggestions,
    has_data: true,
    has_baselines: true,
    event_count: demoEventCount(),
    empty_reason: null,
  };
}

export function demoRecommendations(): Recommendation[] {
  const now = Date.now();
  return demoOptimizationSuggestions().map((s, i) => ({
    id: `demo-rec-${i + 1}`,
    type: s.type,
    title: s.title,
    description: s.description,
    agent_name: s.agent_name,
    model: s.model,
    alternative_model: s.alternative_model,
    estimated_monthly_savings: s.estimated_savings_monthly ?? 0,
    estimated_savings_percent: s.estimated_savings_percent,
    created_at: new Date(now - (i + 1) * 86400_000).toISOString(),
    expires_at: new Date(now + (14 - i) * 86400_000).toISOString(),
  }));
}

// ── Project / team / account ──────────────────────────────────────────────

export function demoProject(): ProjectInfo {
  return {
    id: DEMO_PROJECT_ID,
    name: DEMO_PROJECT_NAME,
    description:
      "Demo workspace — sample data from a fictional AI support platform.",
    api_key: null,
    key_prefix: "sk_demo",
    created_at: new Date(Date.now() - 92 * 86400_000).toISOString(),
    is_active: true,
    monthly_budget_usd: 3500,
    budget_enforcement_mode: "warn",
    budget_alert_thresholds: [50, 75, 90],
  };
}

export function demoProjectList(): ProjectListItem[] {
  return [
    {
      id: DEMO_PROJECT_ID,
      name: DEMO_PROJECT_NAME,
      description:
        "Demo workspace — sample data from a fictional AI support platform.",
      is_active: true,
      role: "admin",
      is_owner: true,
      is_pending: false,
      created_at: new Date(Date.now() - 92 * 86400_000).toISOString(),
    },
  ];
}

export function demoBudget(): ProjectBudgetSettings {
  const dayOfMonth = new Date().getDate();
  let spend = 0;
  for (let d = 0; d < Math.min(dayOfMonth, 31); d++) {
    spend += AGENTS.reduce(
      (s, p) => s + p.callsPerDay * perCallCost(p) * dayMultiplier(d),
      0,
    );
  }
  const now = new Date();
  return {
    project_id: DEMO_PROJECT_ID,
    monthly_budget_usd: 3500,
    budget_enforcement_mode: "warn",
    budget_alert_thresholds: [50, 75, 90],
    current_month_spend: round2(spend),
    current_month_spend_usd: round2(spend),
    utilization_percent: round2((100 * spend) / 3500),
    period_key: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`,
    budget_currency: "USD",
    fx_rate: 1,
  };
}

export function demoMembers(): ProjectMember[] {
  const monthsAgo = (n: number) =>
    new Date(Date.now() - n * 30 * 86400_000).toISOString();
  return [
    {
      id: "demo-member-1",
      user_id: "demo-user",
      email: "demo@agentcost.tech",
      name: "Demo Explorer",
      role: "admin",
      is_owner: true,
      is_pending: false,
      invited_at: monthsAgo(3),
      accepted_at: monthsAgo(3),
    },
    {
      id: "demo-member-2",
      user_id: "demo-user-2",
      email: "maya@novadesk.example",
      name: "Maya Chen",
      role: "member",
      is_owner: false,
      is_pending: false,
      invited_at: monthsAgo(2),
      accepted_at: monthsAgo(2),
    },
    {
      id: "demo-member-3",
      user_id: "demo-user-3",
      email: "dev@novadesk.example",
      name: "Dev Patel",
      role: "viewer",
      is_owner: false,
      is_pending: false,
      invited_at: monthsAgo(1),
      accepted_at: monthsAgo(1),
    },
  ];
}

export function demoProfile(): UserProfile {
  return {
    id: "demo-user",
    email: "demo@agentcost.tech",
    name: "Demo Explorer",
    avatar_url: null,
    email_verified: true,
    is_active: true,
    created_at: new Date(Date.now() - 92 * 86400_000).toISOString(),
    last_login_at: new Date().toISOString(),
    auth_provider: "demo",
  };
}

export function demoSessions(): { sessions: SessionInfo[]; total: number } {
  return {
    sessions: [
      {
        id: "demo-session-1",
        device_info: "This browser (demo)",
        ip_address: null,
        created_at: new Date().toISOString(),
        last_used_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + 86400_000).toISOString(),
        is_current: true,
      },
    ],
    total: 1,
  };
}

export function demoNotifications(): NotificationListResponse {
  const summary = demoOptimizationSummary();
  return {
    items: [
      {
        id: "demo-notif-1",
        type: "optimization_found",
        severity: "info",
        title: `$${Math.round(summary.total_potential_savings_monthly)}/mo in savings found`,
        body: `${summary.suggestion_count} optimization opportunities detected across your agents — ${summary.high_priority_count} high priority.`,
        link: "/optimizations",
        project_id: DEMO_PROJECT_ID,
        payload: null,
        is_read: false,
        read_at: null,
        created_at: new Date(Date.now() - 2 * 3600_000).toISOString(),
      },
      {
        id: "demo-notif-2",
        type: "budget_threshold",
        severity: "warning",
        title: "Spend is pacing ahead of budget",
        body: "At the current run rate, this project will reach ~96% of its $3,500 monthly budget.",
        link: "/settings",
        project_id: DEMO_PROJECT_ID,
        payload: null,
        is_read: false,
        read_at: null,
        created_at: new Date(Date.now() - 26 * 3600_000).toISOString(),
      },
    ],
    total: 2,
    unread_count: 2,
  };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000;
}

// ── Executive Report ──────────────────────────────────────────────────────

/** Call-weighted aggregate over the window [offsetDays, offsetDays + days). */
function windowAgg(offsetDays: number, days: number) {
  let mult = 0;
  for (let d = 0; d < days; d++) mult += dayMultiplier(offsetDays + d);
  let cost = 0, calls = 0, inTok = 0, outTok = 0, latW = 0, errW = 0;
  for (const p of AGENTS) {
    const c = p.callsPerDay * mult;
    calls += c;
    cost += c * perCallCost(p);
    inTok += c * p.inTokens;
    outTok += c * p.outTokens;
    latW += c * p.avgLatencyMs;
    errW += c * p.errorRate;
  }
  return {
    mult,
    cost,
    calls,
    inTok,
    outTok,
    tokens: inTok + outTok,
    avgLat: calls > 0 ? latW / calls : 0,
    successRate: calls > 0 ? 100 * (1 - errW / calls) : 100,
  };
}

function mkDelta(cur: number, prev: number): MetricDelta {
  const change = prev ? ((cur - prev) / Math.abs(prev)) * 100 : 0;
  const direction =
    Math.abs(change) < 0.05 ? "neutral" : change > 0 ? "up" : "down";
  return {
    current: round6(cur),
    previous: round6(prev),
    change_percent: round2(change),
    direction,
  };
}

export function demoExecutiveReport(opts: {
  range?: string;
  start?: string;
  end?: string;
  topN?: number;
}): ExecutiveReport {
  const topN = opts.topN ?? 10;
  const now = new Date();
  let days: number;
  let rangeLabel: string;
  let isCustom = false;
  let tsRange: string;
  let periodStart: Date;
  let periodEnd = new Date();

  if (opts.start && opts.end) {
    isCustom = true;
    periodStart = new Date(opts.start);
    periodEnd = new Date(opts.end);
    days = Math.max(
      1,
      Math.round((periodEnd.getTime() - periodStart.getTime()) / 86400_000),
    );
    rangeLabel = "Custom range";
    tsRange = days <= 1 ? "24h" : days <= 7 ? "7d" : days <= 30 ? "30d" : "90d";
  } else if (opts.range === "mtd") {
    periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    days = Math.max(
      1,
      Math.round((now.getTime() - periodStart.getTime()) / 86400_000),
    );
    rangeLabel = "Month to date";
    tsRange = days <= 7 ? "7d" : days <= 30 ? "30d" : "90d";
  } else {
    const r = opts.range ?? "30d";
    days = rangeToDays(r);
    rangeLabel = r;
    tsRange = r;
    periodStart = new Date(now.getTime() - days * 86400_000);
  }

  const cur = windowAgg(0, days);
  const prev = windowAgg(days, days);

  const overview: AnalyticsOverview = {
    total_cost: round2(cur.cost),
    total_calls: Math.round(cur.calls),
    total_tokens: Math.round(cur.tokens),
    total_input_tokens: Math.round(cur.inTok),
    total_output_tokens: Math.round(cur.outTok),
    avg_cost_per_call: cur.calls > 0 ? cur.cost / cur.calls : 0,
    avg_tokens_per_call: cur.calls > 0 ? Math.round(cur.tokens / cur.calls) : 0,
    avg_latency_ms: Math.round(cur.avgLat),
    success_rate: round2(cur.successRate),
  };

  // Models + Pareto + per-model cost share.
  const models = demoModelStats(tsRange, topN);
  const modelTotal = models.reduce((s, m) => s + m.total_cost, 0) || 1;
  for (const m of models) m.cost_share = round2((m.total_cost / modelTotal) * 100);
  const ordered = [...models].sort((a, b) => b.total_cost - a.total_cost);
  let cumulative = 0;
  let paretoCount = 0;
  for (const m of ordered) {
    cumulative += m.total_cost;
    paretoCount += 1;
    if (cumulative / modelTotal >= 0.8) break;
  }

  // Agents + cost share.
  const agents = demoAgentStats(tsRange, topN);
  const agentTotal = agents.reduce((s, a) => s + a.total_cost, 0) || 1;
  const agentCostShare: Record<string, number> = {};
  for (const a of agents)
    agentCostShare[a.agent_name] = round2((a.total_cost / agentTotal) * 100);

  // Latency percentiles — call-weighted across agent profiles.
  const latProfiles = [...AGENTS].sort((a, b) => a.avgLatencyMs - b.avgLatencyMs);
  const totalW = latProfiles.reduce((s, p) => s + p.callsPerDay, 0) || 1;
  const weightedPct = (pct: number): number => {
    let acc = 0;
    for (const p of latProfiles) {
      acc += p.callsPerDay / totalW;
      if (acc >= pct) return p.avgLatencyMs;
    }
    return latProfiles[latProfiles.length - 1].avgLatencyMs;
  };
  const maxLat = latProfiles[latProfiles.length - 1].avgLatencyMs;
  const latency = {
    p50: round2(weightedPct(0.5)),
    p95: round2(maxLat * 1.4),
    p99: round2(maxLat * 1.8),
    avg: Math.round(cur.avgLat),
    sample_size: Math.round(cur.calls),
    approximate: true,
  };

  // Token efficiency.
  const byModelEff = models.map((m) => ({
    model: m.model,
    cost_per_1k: m.total_tokens > 0 ? round6((m.total_cost / m.total_tokens) * 1000) : 0,
    in_out_ratio: m.output_tokens > 0 ? round2(m.input_tokens / m.output_tokens) : 0,
  }));
  const efficiency = {
    blended_cost_per_1k:
      cur.tokens > 0 ? round6((cur.cost / cur.tokens) * 1000) : 0,
    in_out_ratio: cur.outTok > 0 ? round2(cur.inTok / cur.outTok) : 0,
    total_input_tokens: Math.round(cur.inTok),
    total_output_tokens: Math.round(cur.outTok),
    by_model: byModelEff,
  };

  // Error breakdown per model.
  const errMap = new Map<string, { calls: number; err: number }>();
  for (const p of AGENTS) {
    const calls = p.callsPerDay * cur.mult;
    const e = errMap.get(p.model) ?? { calls: 0, err: 0 };
    e.calls += calls;
    e.err += calls * p.errorRate;
    errMap.set(p.model, e);
  }
  const errors = [...errMap.entries()]
    .map(([model, v]) => ({
      model,
      total_calls: Math.round(v.calls),
      error_count: Math.round(v.err),
      error_rate: v.calls > 0 ? round2((v.err / v.calls) * 100) : 0,
    }))
    .sort((a, b) => b.error_count - a.error_count);
  const totalErrors = errors.reduce((s, e) => s + e.error_count, 0) || 1;
  const top_errors = SAMPLE_ERRORS.map((error, i) => ({
    error,
    count: Math.round((totalErrors * [0.5, 0.3, 0.2][i]) || 0),
  })).filter((e) => e.count > 0);

  // Usage cadence — day-of-week from real weekdays, hour-of-day synthetic.
  const dowCalls = new Array(7).fill(0);
  const dowCost = new Array(7).fill(0);
  for (let d = 0; d < days; d++) {
    const date = new Date();
    date.setDate(date.getDate() - d);
    const dow = date.getDay();
    const m = dayMultiplier(d);
    for (const p of AGENTS) {
      const c = p.callsPerDay * m;
      dowCalls[dow] += c;
      dowCost[dow] += c * perCallCost(p);
    }
  }
  const DOW_LABELS = [
    "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday",
  ];
  const by_dow = DOW_LABELS.map((label, i) => ({
    label,
    index: i,
    calls: Math.round(dowCalls[i]),
    cost: round6(dowCost[i]),
  }));
  const dayCallsTotal = cur.calls;
  const by_hour = Array.from({ length: 24 }, (_, h) => {
    const curve = 0.45 + 0.55 * Math.sin((Math.PI * (h - 4)) / 20) ** 2;
    const share = curve / 14.4; // curve integrates to ~14.4 over 24h
    return {
      label: `${String(h).padStart(2, "0")}:00`,
      index: h,
      calls: Math.round((dayCallsTotal / days) * share * 24),
      cost: round6((cur.cost / days) * share * 24),
    };
  });
  const busiestDow = by_dow.reduce((a, b) => (b.calls > a.calls ? b : a), by_dow[0]);
  const busiestHour = by_hour.reduce((a, b) => (b.calls > a.calls ? b : a), by_hour[0]);

  const dailyAvg = cur.cost / days;
  const run_rate = {
    daily_avg_cost: round6(dailyAvg),
    projected_monthly_cost: round2(dailyAvg * 30),
    window_days: round2(days),
  };

  const b = demoBudget();
  const budget = {
    enabled: true,
    budget: b.monthly_budget_usd,
    current_spend: b.current_month_spend,
    projected_spend: round2((b.current_month_spend / new Date().getDate()) * 30),
    utilization_percent: b.utilization_percent,
    currency: b.budget_currency,
    fx_rate: b.fx_rate,
    mode: b.budget_enforcement_mode,
  };

  const optSummary = demoOptimizationSummary();
  const savings = {
    total_potential_savings_monthly: optSummary.total_potential_savings_monthly,
    total_potential_savings_percent: optSummary.total_potential_savings_percent,
    suggestion_count: optSummary.suggestion_count,
    high_priority_count: optSummary.high_priority_count,
    top_suggestions: optSummary.suggestions.filter(s => !s.metrics?.savings_is_ceiling).slice(0, 3),
  };

  return {
    generated_at: new Date().toISOString(),
    range_label: rangeLabel,
    period_start: periodStart.toISOString(),
    period_end: periodEnd.toISOString(),
    previous_period_start: new Date(
      periodStart.getTime() - days * 86400_000,
    ).toISOString(),
    previous_period_end: periodStart.toISOString(),
    is_custom_range: isCustom,
    project_name: DEMO_PROJECT_NAME,
    currency: budget.currency,
    summary: {
      cost: mkDelta(cur.cost, prev.cost),
      calls: mkDelta(cur.calls, prev.calls),
      tokens: mkDelta(cur.tokens, prev.tokens),
      success_rate: mkDelta(cur.successRate, prev.successRate),
      avg_latency_ms: mkDelta(cur.avgLat, prev.avgLat),
      blended_cost_per_1k: efficiency.blended_cost_per_1k,
      in_out_ratio: efficiency.in_out_ratio,
    },
    overview,
    timeseries: demoTimeSeries(tsRange),
    models,
    model_pareto: {
      top_count: paretoCount,
      top_share: round2((cumulative / modelTotal) * 100),
      total_models: models.length,
    },
    agents,
    agent_cost_share: agentCostShare,
    latency,
    efficiency,
    errors,
    top_errors,
    cadence: {
      busiest_day: busiestDow.calls > 0 ? busiestDow.label : null,
      busiest_hour: busiestHour.calls > 0 ? busiestHour.label : null,
      by_dow,
      by_hour,
    },
    run_rate,
    budget,
    savings,
  };
}

// ── Workflows ─────────────────────────────────────────────────────────────
// NovaDesk runs two instrumented multi-step agents. The numbers are derived
// from the same per-call costs as everything else, so a visitor comparing the
// Workflows page against Agents finds them consistent rather than invented.

interface WorkflowProfile {
  name: string;
  runsPerDay: number;
  steps: Array<{
    name: string;
    model: string;
    inTokens: number;
    outTokens: number;
    latencyMs: number;
    /** Above 1 = the step repeats inside a single run. */
    callsPerRun: number;
    tool?: boolean;
  }>;
}

export const WORKFLOWS: WorkflowProfile[] = [
  {
    name: "support-triage",
    runsPerDay: 1600,
    steps: [
      { name: "classify", model: "gpt-4o", inTokens: 280, outTokens: 12, latencyMs: 340, callsPerRun: 1 },
      { name: "search_docs", model: "gpt-4o", inTokens: 1800, outTokens: 420, latencyMs: 1250, callsPerRun: 2.4, tool: true },
      { name: "draft_reply", model: "gpt-4o", inTokens: 2400, outTokens: 610, latencyMs: 1900, callsPerRun: 1 },
    ],
  },
  {
    name: "research-brief",
    runsPerDay: 140,
    steps: [
      { name: "plan", model: "claude-sonnet-4-5", inTokens: 900, outTokens: 380, latencyMs: 1400, callsPerRun: 1 },
      { name: "web_search", model: "claude-sonnet-4-5", inTokens: 3200, outTokens: 700, latencyMs: 3100, callsPerRun: 3.1, tool: true },
      { name: "synthesise", model: "claude-sonnet-4-5", inTokens: 9000, outTokens: 1800, latencyMs: 4200, callsPerRun: 1 },
    ],
  },
];

export function stepCost(step: WorkflowProfile["steps"][number]): number {
  const [inP, outP] = PRICING[step.model];
  return (step.inTokens * inP + step.outTokens * outP) / 1_000_000;
}

export function runMultiplier(range: string): number {
  const days = rangeToDays(range);
  let mult = 0;
  for (let d = 0; d < days; d++) mult += dayMultiplier(d);
  return mult;
}

export function demoWorkflowStats(range: string, limit: number): WorkflowStats[] {
  const mult = runMultiplier(range);

  return WORKFLOWS.map((w) => {
    const runs = Math.round(w.runsPerDay * mult);
    const costPerRun = w.steps.reduce(
      (sum, s) => sum + stepCost(s) * s.callsPerRun,
      0,
    );
    const callsPerRun = w.steps.reduce((sum, s) => sum + s.callsPerRun, 0);
    const tokensPerRun = w.steps.reduce(
      (sum, s) => sum + (s.inTokens + s.outTokens) * s.callsPerRun,
      0,
    );
    return {
      workflow: w.name,
      runs,
      total_cost: round2(runs * costPerRun),
      avg_cost_per_run: Number(costPerRun.toFixed(6)),
      // The tail: a run that looped more than usual.
      max_cost_per_run: Number((costPerRun * 2.6).toFixed(6)),
      total_tokens: Math.round(runs * tokensPerRun),
      total_calls: Math.round(runs * callsPerRun),
      avg_calls_per_run: Number(callsPerRun.toFixed(2)),
      avg_steps_per_run: w.steps.length,
      max_depth: 2,
      success_rate: w.name === "support-triage" ? 98.7 : 96.2,
    };
  })
    .sort((a, b) => b.total_cost - a.total_cost)
    .slice(0, limit);
}

export function demoStepStats(
  range: string,
  workflow: string | undefined,
  limit: number,
): StepStats[] {
  const mult = runMultiplier(range);
  const rows: StepStats[] = [];

  for (const w of WORKFLOWS) {
    if (workflow && w.name !== workflow) continue;
    const runs = Math.round(w.runsPerDay * mult);

    for (const s of w.steps) {
      const calls = Math.round(runs * s.callsPerRun);
      const costPerRun = stepCost(s) * s.callsPerRun;
      rows.push({
        workflow: w.name,
        step_name: s.name,
        calls,
        runs,
        calls_per_run: Number(s.callsPerRun.toFixed(2)),
        total_cost: round2(runs * costPerRun),
        cost_per_run: Number(costPerRun.toFixed(6)),
        total_tokens: Math.round(calls * (s.inTokens + s.outTokens)),
        avg_latency_ms: s.latencyMs,
        success_rate: round2(100 - (s.tool ? 3.1 : 0.9)),
      });
    }
  }

  return rows.sort((a, b) => b.total_cost - a.total_cost).slice(0, limit);
}

export function demoToolStats(range: string, limit: number): ToolStats[] {
  const mult = runMultiplier(range);
  const rows: ToolStats[] = [];

  for (const w of WORKFLOWS) {
    const runs = Math.round(w.runsPerDay * mult);
    for (const s of w.steps) {
      if (!s.tool) continue;
      const calls = Math.round(runs * s.callsPerRun);
      rows.push({
        tool_name: s.name,
        calls,
        runs,
        total_cost: round2(calls * stepCost(s)),
        total_tokens: Math.round(calls * (s.inTokens + s.outTokens)),
        avg_latency_ms: s.latencyMs,
      });
    }
  }

  return rows.sort((a, b) => b.total_cost - a.total_cost).slice(0, limit);
}

export function demoRepeatedWork(
  range: string,
  limit: number,
): RepeatedWorkFinding[] {
  const mult = runMultiplier(range);
  const rand = mulberry32(4242);
  const findings: RepeatedWorkFinding[] = [];

  // The looping tool steps are where identical calls repeat inside one run.
  for (const w of WORKFLOWS) {
    const looping = w.steps.filter((s) => s.callsPerRun > 1);
    for (const s of looping) {
      // A handful of the worst individual runs, not every run.
      const worstRuns = Math.max(2, Math.round(w.runsPerDay * mult * 0.0015));
      for (let i = 0; i < Math.min(worstRuns, 4); i++) {
        const occurrences = 3 + Math.floor(rand() * 3);
        const spend = stepCost(s) * occurrences;
        findings.push({
          trace_id: `${w.name.slice(0, 4)}${(1000 + i * 137).toString(16)}`,
          workflow: w.name,
          step_name: s.name,
          model: s.model,
          input_hash: `${(rand() * 1e16).toString(16).slice(0, 16)}`,
          occurrences,
          spend: Number(spend.toFixed(6)),
          wasted_cost: Number(
            (spend * ((occurrences - 1) / occurrences)).toFixed(6),
          ),
          first_seen: new Date(Date.now() - i * 5_400_000).toISOString(),
        });
      }
    }
  }

  return findings.sort((a, b) => b.wasted_cost - a.wasted_cost).slice(0, limit);
}

export function demoTraces(
  range: string,
  workflow: string | undefined,
  limit: number,
): TraceSummary[] {
  const rand = mulberry32(90210);
  const rows: TraceSummary[] = [];

  for (const w of WORKFLOWS) {
    if (workflow && w.name !== workflow) continue;
    const costPerRun = w.steps.reduce(
      (sum, s) => sum + stepCost(s) * s.callsPerRun,
      0,
    );
    const callsPerRun = w.steps.reduce((sum, s) => sum + s.callsPerRun, 0);
    const durationPerRun = w.steps.reduce(
      (sum, s) => sum + s.latencyMs * s.callsPerRun,
      0,
    );

    for (let i = 0; i < 12; i++) {
      // Spread runs either side of typical; the expensive tail is the point.
      const factor = 0.7 + rand() * 1.9;
      rows.push({
        trace_id: `${w.name.slice(0, 4)}-${(0x1f00 + i * 913).toString(16)}`,
        workflow: w.name,
        calls: Math.round(callsPerRun * factor),
        total_cost: Number((costPerRun * factor).toFixed(6)),
        total_tokens: Math.round(callsPerRun * factor * 1400),
        max_depth: 2,
        failed_calls: factor > 2.2 ? 1 : 0,
        started_at: new Date(Date.now() - i * 1_800_000).toISOString(),
        duration_ms: Math.round(durationPerRun * factor),
      });
    }
  }

  return rows.sort((a, b) => b.total_cost - a.total_cost).slice(0, limit);
}

export function demoRunCostDistribution(
  range: string,
  workflow: string | undefined,
  buckets: number,
): RunCostDistribution | null {
  const profile =
    WORKFLOWS.find((w) => w.name === workflow) ??
    // Default to the highest-spend workflow, matching the server.
    [...WORKFLOWS].sort(
      (a, b) =>
        b.runsPerDay * b.steps.reduce((s, x) => s + stepCost(x) * x.callsPerRun, 0) -
        a.runsPerDay * a.steps.reduce((s, x) => s + stepCost(x) * x.callsPerRun, 0),
    )[0];
  if (!profile) return null;

  const runs = Math.round(profile.runsPerDay * runMultiplier(range));
  const typical = profile.steps.reduce(
    (sum, s) => sum + stepCost(s) * s.callsPerRun,
    0,
  );

  // Log-normal-ish: most runs cluster near typical, a thin tail loops and
  // costs multiples of it. Seeded so the demo never contradicts itself.
  const rand = mulberry32(1337);
  const costs: number[] = [];
  for (let i = 0; i < runs; i++) {
    const u = rand();
    // 4% of runs loop and cost multiples of typical. The rest sum three
    // uniforms so the body lands in a bell rather than a flat slab -- a
    // uniform body would draw 24 equal bars, which is not what real spend
    // looks like and would undersell the chart.
    const bell = (rand() + rand() + rand()) / 3;
    const factor = u > 0.96 ? 2.2 + rand() * 3.2 : 0.62 + bell * 0.82;
    costs.push(typical * factor);
  }
  costs.sort((a, b) => a - b);

  const n = costs.length;
  const total = costs.reduce((sum, c) => sum + c, 0);
  const at = (f: number) => costs[Math.min(n - 1, Math.round(f * (n - 1)))];

  const tailCount = Math.max(1, Math.round(n * 0.05));
  const tailCosts = costs.slice(n - tailCount);
  const tailThreshold = tailCosts[0];
  const tailShare = (tailCosts.reduce((s, c) => s + c, 0) / total) * 100;

  const lo = costs[0];
  const hi = costs[n - 1];

  // Mirrors the server: bucket the body over its own range and collapse the
  // tail into one overflow bar, so the demo shows the same shape production
  // does rather than three bars and a flat line.
  const body = costs.slice(0, n - tailCount);
  const bodyHi = body.length ? body[body.length - 1] : lo;
  const width = (bodyHi - lo) / buckets;
  const counts = new Array(buckets).fill(0);
  for (const c of body) {
    counts[Math.min(buckets - 1, Math.floor((c - lo) / width))]++;
  }

  const p50 = at(0.5);
  return {
    workflow: profile.name,
    runs: n,
    truncated: false,
    total_cost: round2(total),
    min: lo,
    max: hi,
    mean: total / n,
    p50,
    p90: at(0.9),
    p95: at(0.95),
    p99: at(0.99),
    tail_runs: tailCount,
    tail_threshold: tailThreshold,
    tail_share_percent: Number(tailShare.toFixed(1)),
    tail_ratio: p50 > 0 ? Number((at(0.99) / p50).toFixed(1)) : null,
    histogram: [
      ...counts.map((count, i) => ({
        lower: lo + i * width,
        upper: lo + (i + 1) * width,
        count,
        is_tail: false,
      })),
      { lower: tailThreshold, upper: hi, count: tailCount, is_tail: true },
    ],
  };
}

export function demoOutcomeStats(range: string, limit: number): OutcomeStats[] {
  const mult = runMultiplier(range);

  return WORKFLOWS.map((w) => {
    const runs = Math.round(w.runsPerDay * mult);
    const costPerRun = w.steps.reduce(
      (sum, s) => sum + stepCost(s) * s.callsPerRun,
      0,
    );
    // research-brief escalates to a human more often than triage does.
    const successRate = w.name === "support-triage" ? 0.91 : 0.74;
    const succeeded = Math.round(runs * successRate);
    const failed = Math.round(runs * (1 - successRate) * 0.8);
    const unknown = runs - succeeded - failed;
    const total = runs * costPerRun;

    return {
      workflow: w.name,
      runs,
      succeeded,
      failed,
      unknown,
      total_cost: round2(total),
      cost_on_success: round2(succeeded * costPerRun),
      cost_on_failure: round2(failed * costPerRun),
      cost_per_success: succeeded
        ? Number(((succeeded + failed) * costPerRun / succeeded).toFixed(6))
        : null,
      success_rate: Number((successRate * 100).toFixed(2)),
    };
  })
    .sort((a, b) => b.total_cost - a.total_cost)
    .slice(0, limit);
}

// ── Guardrails ────────────────────────────────────────────────────────────
// Three declared policies so every status renders: a clean pass, a read-only
// pass, and one breach (email-drafter calling a write-tagged tool). Volumes
// derive from the same agent profiles as everything else.

const DEMO_TOOL_TAGS: ToolAccessTag[] = [
  { tool_name: "search_docs", access: "read" },
  { tool_name: "send_email", access: "write" },
  { tool_name: "web_search", access: "read" },
];

export function demoGuardrails(): Guardrail[] {
  const created = new Date(Date.now() - 21 * 86400_000).toISOString();
  return [
    {
      id: "demo-guardrail-1",
      agent_name: "support-triage-agent",
      allowed_tools: ["search_docs"],
      read_only: false,
      allowed_models: ["gpt-4o-mini", "gpt-4o"],
      max_tool_calls_per_run: 6,
      max_cost_per_run_usd: 0.05,
      enabled: true,
      mode: "downgrade",
      fallback_model: "gpt-4o-mini",
      created_at: created,
      updated_at: created,
    },
    {
      id: "demo-guardrail-2",
      agent_name: "research-agent",
      allowed_tools: ["web_search"],
      read_only: true,
      allowed_models: null,
      max_tool_calls_per_run: 8,
      max_cost_per_run_usd: null,
      enabled: true,
      mode: "block",
      fallback_model: null,
      created_at: created,
      updated_at: created,
    },
    {
      id: "demo-guardrail-3",
      agent_name: "email-drafter",
      allowed_tools: null,
      read_only: true,
      allowed_models: null,
      max_tool_calls_per_run: null,
      max_cost_per_run_usd: null,
      enabled: true,
      mode: "observe",
      fallback_model: null,
      created_at: created,
      updated_at: created,
    },
  ];
}

// Blended cost per call, matching the figures the Agents page derives.
const DEMO_COST_PER_CALL: Record<string, number> = {
  "support-triage-agent": 0.0087,
  "research-agent": 0.054,
  "report-writer": 0.0322,
  "code-review-agent": 0.21,
  "faq-bot": 0.00445,
  "sentiment-classifier": 0.00082,
  "email-drafter": 0.000285,
};

/** Derive tool/model usage, run distribution and the daily breach series
 *  from an agent row, so the detail panel has the same shape as production. */
function withComplianceDetail(
  a: AgentCompliance,
  days: number,
  now: number,
): AgentCompliance {
  const perCall = DEMO_COST_PER_CALL[a.agent_name] ?? 0.01;
  const total_cost = Math.round(a.total_calls * perCall * 100) / 100;
  const tool_usage = a.observed_tools.map((tool_name, i) => {
    const breach = a.breaches.find(
      (b) => b.subject === tool_name && (b.kind === "undeclared_tool" || b.kind === "write_in_readonly"),
    );
    return {
      tool_name,
      calls: Math.max(1, Math.round(a.tracked_tool_calls / a.observed_tools.length) - i),
      last_seen: new Date(now - (i + 1) * 47 * 60_000).toISOString(),
      access: DEMO_TOOL_TAGS.find((t) => t.tool_name === tool_name)?.access ?? null,
      breach_kind: breach?.kind ?? null,
    };
  });
  const model_usage = a.observed_models.map((model, i) => {
    const calls = i === 0 ? a.total_calls : Math.round(a.total_calls * 0.08);
    return {
      model,
      calls,
      cost: Math.round(calls * perCall * 100) / 100,
      permitted: a.allowed_models === null || a.allowed_models.includes(model),
    };
  });
  const perRun = a.runs_seen > 0 ? Math.max(1, Math.round(a.tracked_tool_calls / a.runs_seen)) : 0;
  const run_stats =
    a.runs_seen > 0
      ? {
          runs: a.runs_seen,
          p50_tool_calls: perRun,
          p95_tool_calls: Math.round(perRun * 2.2),
          max_tool_calls: Math.round(perRun * 2.8),
          p50_cost: Math.round(perRun * perCall * 1000) / 1000,
          p95_cost: Math.round(perRun * 2.2 * perCall * 1000) / 1000,
          max_cost: Math.round(perRun * 2.8 * perCall * 1000) / 1000,
        }
      : null;
  const breaching = a.breaches.reduce((sum, b) => sum + b.count, 0);
  const breach_series =
    breaching > 0
      ? Array.from({ length: days }, (_, i) => {
          // Deterministic spread with a bump near the end of the window.
          const weight = 1 + ((i * 7) % 5) + (i >= days - 2 ? 4 : 0);
          return { day: new Date(now - (days - 1 - i) * 86400_000).toISOString().slice(0, 10), weight };
        })
          .map(({ day, weight }, _, arr) => ({
            day,
            count: Math.round((breaching * weight) / arr.reduce((s, x) => s + x.weight, 0)),
          }))
          .filter((d) => d.count > 0)
      : [];
  return { ...a, total_cost, tool_usage, model_usage, run_stats, breach_series };
}

type BaseCompliance = Omit<AgentCompliance, "mode" | "fallback_model" | "paused" | "known_tools">;

/** Runtime-limit fields for the demo agents: modes as a real team would set
 * them, and the tools the SDK reported for each. */
const DEMO_LIMIT_MODES: Record<string, { mode: Guardrail["mode"]; fallback_model: string | null }> = {
  "support-triage-agent": { mode: "downgrade", fallback_model: "gpt-4o-mini" },
  "research-agent": { mode: "block", fallback_model: null },
  "email-drafter": { mode: "observe", fallback_model: null },
};
const DEMO_KNOWN_TOOLS: Record<string, string[]> = {
  "support-triage-agent": ["search_docs", "create_ticket"],
  "research-agent": ["web_search", "fetch_url"],
  "email-drafter": ["send_email", "lookup_contact"],
};

function demoLimitFields(name: string) {
  const mode = DEMO_LIMIT_MODES[name] ?? { mode: "observe" as const, fallback_model: null };
  return { ...mode, paused: false, known_tools: DEMO_KNOWN_TOOLS[name] ?? [] };
}

/** What the demo's limits did this week: the Guardrails page summary. */
export function demoLimitDecisions(range: string): LimitDecisionSummary {
  const n = (perWeek: number) => Math.max(1, Math.round((perWeek * rangeToDays(range)) / 7));
  const by_rule = [
    { agent_name: "support-triage-agent", rule: "run_cost", action: "downgraded" as const, count: n(212), cost_avoided_usd: Math.round(6.84 * rangeToDays(range) / 7 * 100) / 100, last_seen: new Date().toISOString() },
    { agent_name: "research-agent", rule: "tool_calls", action: "blocked" as const, count: n(24), cost_avoided_usd: Math.round(3.12 * rangeToDays(range) / 7 * 100) / 100, last_seen: new Date().toISOString() },
    { agent_name: "email-drafter", rule: "read_only", action: "observed" as const, count: n(119), cost_avoided_usd: 0, last_seen: new Date().toISOString() },
  ];
  return {
    blocked: by_rule[1].count,
    downgraded: by_rule[0].count,
    warned: 0,
    observed: by_rule[2].count,
    cost_avoided_usd: Math.round(by_rule.reduce((sum, r) => sum + r.cost_avoided_usd, 0) * 100) / 100,
    by_rule,
  };
}

export function demoGuardrailCompliance(
  range: string,
): GuardrailComplianceResponse {
  const mult = runMultiplier(range);
  const now = Date.now();
  const totalFor = (name: string) =>
    Math.round((AGENTS.find((a) => a.name === name)?.callsPerDay ?? 0) * mult);

  // Fractions of each agent's own call volume, so tracked <= total holds the
  // way it does on the real backend (tool calls are a subset of all calls).
  const triageTracked = Math.round(totalFor("support-triage-agent") * 0.62);
  const researchTracked = Math.round(totalFor("research-agent") * 0.85);
  const emailTracked = Math.max(3, Math.round(totalFor("email-drafter") * 0.008));

  const agents: BaseCompliance[] = [
    {
      agent_name: "email-drafter",
      status: "breach",
      read_only: true,
      allowed_tools: null,
      allowed_models: null,
      max_tool_calls_per_run: null,
      max_cost_per_run_usd: null,
      total_calls: totalFor("email-drafter"),
      tracked_tool_calls: emailTracked,
      runs_seen: 0,
      observed_tools: ["send_email"],
      observed_models: ["gpt-4o"],
      breaches: [
        {
          kind: "write_in_readonly",
          subject: "send_email",
          count: emailTracked,
          limit: null,
          observed: null,
          last_seen: new Date(now - 2 * 3600_000).toISOString(),
        },
      ],
      unknown_access_tools: [],
      total_cost: 0,
      tool_usage: [],
      model_usage: [],
      run_stats: null,
      breach_series: [],
    },
    {
      agent_name: "research-agent",
      status: "breach",
      read_only: true,
      allowed_tools: ["web_search"],
      allowed_models: null,
      max_tool_calls_per_run: 8,
      max_cost_per_run_usd: null,
      total_calls: totalFor("research-agent"),
      tracked_tool_calls: researchTracked,
      runs_seen: Math.max(4, Math.round(researchTracked / 5)),
      observed_tools: ["web_search"],
      observed_models: ["claude-sonnet-4"],
      breaches: [
        {
          kind: "tool_calls_over_limit",
          subject: "7c1e4b0a9d2f48e6b3a5c7d9e1f2a3b4",
          count: Math.max(1, Math.round(researchTracked / 90)),
          limit: 8,
          observed: 14,
          last_seen: new Date(now - 9 * 3600_000).toISOString(),
        },
      ],
      unknown_access_tools: [],
      total_cost: 0,
      tool_usage: [],
      model_usage: [],
      run_stats: null,
      breach_series: [],
    },
    {
      agent_name: "support-triage-agent",
      status: "compliant",
      read_only: false,
      allowed_tools: ["search_docs"],
      allowed_models: ["gpt-4o-mini", "gpt-4o"],
      max_tool_calls_per_run: 6,
      max_cost_per_run_usd: 0.05,
      total_calls: totalFor("support-triage-agent"),
      tracked_tool_calls: triageTracked,
      runs_seen: Math.round(totalFor("support-triage-agent") / 3),
      observed_tools: ["search_docs"],
      observed_models: ["gpt-4o-mini"],
      breaches: [],
      unknown_access_tools: [],
      total_cost: 0,
      tool_usage: [],
      model_usage: [],
      run_stats: null,
      breach_series: [],
    },
    ...["code-review-agent", "faq-bot", "report-writer", "sentiment-classifier"].map(
      (name): BaseCompliance => ({
        agent_name: name,
        status: "no_guardrail",
        read_only: false,
        allowed_tools: null,
        allowed_models: null,
        max_tool_calls_per_run: null,
        max_cost_per_run_usd: null,
        total_calls: totalFor(name),
        tracked_tool_calls: 0,
        runs_seen: 0,
        observed_tools: [],
        observed_models: [name === "faq-bot" ? "gpt-4o-mini" : "gpt-4o"],
        breaches: [],
        unknown_access_tools: [],
        total_cost: 0,
        tool_usage: [],
        model_usage: [],
        run_stats: null,
        breach_series: [],
      }),
    ),
  ];

  const totalCalls = Math.round(
    AGENTS.reduce((s, a) => s + a.callsPerDay, 0) * mult,
  );
  const days = rangeToDays(range);
  return {
    agents: agents.map((a) => withComplianceDetail({ ...a, ...demoLimitFields(a.agent_name) }, days, now)),
    tool_tags: DEMO_TOOL_TAGS,
    start_time: new Date(now - rangeToDays(range) * 86400_000).toISOString(),
    end_time: new Date(now).toISOString(),
    total_calls: totalCalls,
    tool_tracked_calls: triageTracked + researchTracked + emailTracked,
  };
}
