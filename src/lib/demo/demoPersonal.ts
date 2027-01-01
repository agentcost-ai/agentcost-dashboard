/**
 * The personal layer in the demo. Figures come from the same agent profiles as
 * every other demo page. Choices work and last until the tab closes, because
 * trying them is the point; nothing is sent anywhere.
 */

import type { Brief, BriefItem, PersonalState, PersonalUsage, Preferences } from "../personal";
import { AGENTS, DEMO_PROJECT_ID, REPEAT_SHARE, dailyAgentCost, demoBudget, demoDayKey, rangeToDays, round2 } from "./demoData";
import { demoAgentDetail } from "./demoAgents";

const DEVELOPERS = ["maya.chen", "dev.patel"];
/** The agents a person runs. The rest are the product, and nobody's own usage. */
const PERSONAL_AGENTS = ["claude-code", "codex"];
/** The visitor "left" this long ago. */
const AWAY_HOURS = 15;

let preferences: Preferences = { focus: null, default_range: null, sidebar_collapsed: null };
let followed: string[] = [];
let identities: string[] | null = null;
let caughtUpAt: Date | null = null;

const since = () => caughtUpAt ?? new Date(Date.now() - AWAY_HOURS * 3_600_000);

export function demoPersonalState(): PersonalState {
  return {
    project_id: DEMO_PROJECT_ID,
    role: "admin",
    preferences,
    focus: preferences.focus ?? "bill",
    followed_agents: followed,
    identities: identities ?? [],
    identity_source: identities === null ? "none" : identities.length ? "chosen" : "declined",
    since: since().toISOString(),
  };
}

export function demoUpdatePreferences(changes: Partial<Preferences>): Preferences {
  preferences = { ...preferences, ...changes };
  return preferences;
}

export function demoUpdateProject(changes: {
  followed_agents?: string[] | null;
  identities?: string[] | null;
}): PersonalState {
  if (changes.followed_agents !== undefined) followed = changes.followed_agents ?? [];
  if (changes.identities !== undefined) identities = changes.identities;
  return demoPersonalState();
}

export function demoCaughtUp(): PersonalState {
  caughtUpAt = new Date();
  return demoPersonalState();
}

export function demoBrief(): Brief {
  const hours = (Date.now() - since().getTime()) / 3_600_000;
  const rows = AGENTS.map((p) => {
    const day = dailyAgentCost(p, 0, 7);
    // The retry loop ran yesterday (see dailyAgentCost), inside this window.
    const loop = caughtUpAt ? 0 : dailyAgentCost(p, 1, 7) * (REPEAT_SHARE[p.name] ? 0.4 : 0);
    const usual = (day * hours) / 24;
    return { name: p.name, usual, cost: usual + loop, calls: (p.callsPerDay * hours) / 24, errorRate: p.errorRate };
  });
  const cost = rows.reduce((s, r) => s + r.cost, 0);
  const usual = rows.reduce((s, r) => s + r.usual, 0);

  const items: BriefItem[] = [];
  const budget = demoBudget();
  const used = budget.utilization_percent ?? 0;
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 1).getTime();
  const runsOut = monthStart + (today.getTime() - monthStart) / (used / 100);
  if (today.getDate() > 3 && runsOut < monthEnd) {
    items.push({
      kind: "budget", subject: "budget", why: "needs_you", cost: null, usual: null, plan: false,
      detail: null, link: "/settings#budget", rate: used,
      runs_out_on: used >= 100 ? null : new Date(runsOut).toISOString(),
    });
  }
  for (const r of rows) {
    const follows = followed.includes(r.name);
    const rise = r.cost - r.usual;
    if (rise <= 0 || rise < cost * (follows ? 0.02 : 0.05)) continue;
    items.push({
      kind: "up", subject: r.name, why: follows ? "followed" : "largest", cost: round2(r.cost),
      usual: round2(r.usual), plan: false, detail: null, link: `/agents/${encodeURIComponent(r.name)}`,
      rate: null, runs_out_on: null,
    });
  }
  return {
    since: since().toISOString(),
    until: new Date().toISOString(),
    basis: "last_visit",
    last_visit: since().toISOString(),
    cost: round2(cost),
    plan: false,
    usual: round2(usual),
    weeks_compared: 4,
    calls: Math.round(rows.reduce((s, r) => s + r.calls, 0)),
    agents: AGENTS.length,
    items,
    more: 0,
  };
}

export function demoMyUsage(range: string): PersonalUsage {
  const details = AGENTS.map((p) => demoAgentDetail(p.name, range)).filter((d) => d !== null);
  const spentBy = (label: string) =>
    details.filter((d) => PERSONAL_AGENTS.includes(d.summary.agent_name)).flatMap((d) => d.by_user.filter((u) => u.key === label).map((u) => ({ ...u, detail: d })));
  const mine = (identities ?? []).flatMap(spentBy);
  const cost = mine.reduce((s, m) => s + m.total_cost, 0);
  const project = details.reduce((s, d) => s + d.summary.total_cost, 0);
  const top = [...mine].sort((a, b) => b.total_cost - a.total_cost)[0];
  const days = rangeToDays(range);
  const sessions = mine.reduce(
    (s, m) => s + (m.detail.summary.sessions * m.total_calls) / m.detail.summary.total_calls,
    0,
  );
  const perDay = Array.from({ length: days }, (_, i) => ({
    day: demoDayKey(days - 1 - i),
    cost: round2(
      mine.reduce((s, m) => {
        const point = m.detail.summary.daily.find((d) => d.day === demoDayKey(days - 1 - i));
        return s + ((point?.cost ?? 0) * m.total_cost) / m.detail.summary.total_cost;
      }, 0),
    ),
  }));
  return {
    identities: identities ?? [],
    identity_source: demoPersonalState().identity_source,
    choices: DEVELOPERS.map((label) => ({
      label,
      cost: round2(spentBy(label).reduce((s, u) => s + u.total_cost, 0)),
      likely: false,
    })),
    cost: round2(cost),
    plan_cost: 0,
    previous_cost: round2(
      mine.reduce((s, m) => s + (m.detail.summary.previous_cost * m.total_cost) / m.detail.summary.total_cost, 0),
    ),
    calls: mine.reduce((s, m) => s + m.total_calls, 0),
    sessions: Math.round(sessions),
    share_percent: project ? Math.round((1000 * cost) / project) / 10 : 0,
    top_model: top?.detail.summary.models[0]?.model ?? null,
    top_agent: top?.detail.summary.agent_name ?? null,
    daily: perDay,
    costliest: [],
  };
}
