/**
 * The dashboard for one person: types for /v1/personal, and the sentences it
 * is written in. Pure, so every sentence is tested.
 */

export type Focus = "bill" | "agents" | "mine";
export type RangeKey = "1h" | "24h" | "7d" | "30d" | "90d";
export type IdentitySource = "chosen" | "email" | "none" | "declined";

export interface Preferences {
  /** null: not chosen, so the role decides. */
  focus: Focus | null;
  default_range: RangeKey | null;
  sidebar_collapsed: boolean | null;
}

export interface PersonalState {
  project_id: string;
  role: "admin" | "member" | "viewer";
  preferences: Preferences;
  /** The focus in effect: the one chosen, or the one the role suggests. */
  focus: Focus;
  followed_agents: string[];
  /** Developer labels on this project's calls that are the viewer. */
  identities: string[];
  identity_source: IdentitySource;
  since: string | null;
}

export type BriefKind =
  | "budget"
  | "alert"
  | "failing"
  | "up"
  | "down"
  | "quiet"
  | "new_agent"
  | "new_model"
  | "new_developer";

export interface BriefItem {
  kind: BriefKind;
  subject: string;
  why: "followed" | "needs_you" | "new" | "largest";
  cost: number | null;
  /** Median of the same hours in earlier weeks. */
  usual: number | null;
  /** Covered by a subscription, so not billed. */
  plan: boolean;
  detail: string | null;
  link: string | null;
  rate: number | null;
  runs_out_on: string | null;
}

export interface Brief {
  since: string;
  until: string;
  basis: "last_visit" | "first_visit" | "long_away";
  last_visit: string | null;
  cost: number;
  plan: boolean;
  usual: number | null;
  weeks_compared: number;
  calls: number;
  agents: number;
  items: BriefItem[];
  more: number;
}

export interface DeveloperLabel {
  label: string;
  cost: number;
  likely: boolean;
}

export interface PersonalUsage {
  identities: string[];
  identity_source: IdentitySource;
  choices: DeveloperLabel[];
  cost: number;
  plan_cost: number;
  previous_cost: number;
  calls: number;
  sessions: number;
  share_percent: number;
  top_model: string | null;
  top_agent: string | null;
  daily: { day: string; cost: number }[];
  costliest: {
    id: string;
    name: string | null;
    agent_name: string;
    cost: number;
    calls: number;
    last_seen: string;
  }[];
}

export const FOCUS_OPTIONS: { value: Focus; label: string; says: string }[] = [
  { value: "bill", label: "The bill", says: "Spend, run rate and savings" },
  { value: "agents", label: "Agents", says: "The agents you follow, then their health" },
  { value: "mine", label: "My usage", says: "Your own sessions before the team's" },
];

export type OverviewSection = "spend" | "you" | "agents" | "health" | "breakdown";

const ORDER: Record<Focus, OverviewSection[]> = {
  bill: ["spend", "you", "agents", "health", "breakdown"],
  agents: ["agents", "health", "breakdown", "spend", "you"],
  mine: ["you", "spend", "agents", "health", "breakdown"],
};

export function overviewOrder(focus: Focus): OverviewSection[] {
  return ORDER[focus];
}

/** Dollars at the precision a sentence needs. */
export function dollars(n: number): string {
  const abs = Math.abs(n);
  if (abs > 0 && abs < 0.01) return "under $0.01";
  const digits = abs >= 1000 ? 0 : 2;
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** "9:12 this morning", "yesterday at 6:12 PM", "Friday at 6:12 PM", "Nov 3". */
export function whenLabel(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const time = then.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  if (sameDay(then, now)) return `${time} today`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(then, yesterday)) return `yesterday at ${time}`;
  if (now.getTime() - then.getTime() < 6 * 86_400_000) {
    return `${then.toLocaleDateString("en-US", { weekday: "long" })} at ${time}`;
  }
  return then.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** The name to use, or null when all we have is an email address. */
export function firstName(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  if (!first || first.includes("@")) return null;
  return first[0].toUpperCase() + first.slice(1);
}

export function briefEyebrow(brief: Brief, name: string | null, now: Date = new Date()): string {
  const period =
    brief.basis === "last_visit"
      ? `since ${whenLabel(brief.since, now)}`
      : brief.basis === "long_away"
        ? "the last 30 days"
        : "your last 7 days";
  if (name) return `${name}, ${period}`;
  return period[0].toUpperCase() + period.slice(1);
}

/** Closer than this to usual is not a difference worth a word. */
const ABOUT_NORMAL = 0.1;

export function briefHeadline(brief: Brief): string {
  if (brief.calls === 0) {
    return brief.usual !== null && brief.usual > 0
      ? `Nothing has run. ${dollars(brief.usual)} is usual for these hours.`
      : "Nothing has run.";
  }
  const spent = `${dollars(brief.cost)} ${brief.plan ? "of plan usage" : "spent"}`;
  if (brief.usual === null) {
    return `${spent} across ${brief.agents} agent${brief.agents === 1 ? "" : "s"}.`;
  }
  if (brief.usual === 0) return `${spent}, in hours that are usually quiet.`;
  const ratio = brief.cost / brief.usual;
  if (Math.abs(ratio - 1) <= ABOUT_NORMAL) return `${spent}, about normal.`;
  if (ratio >= 2) {
    const times = ratio >= 10 ? Math.round(ratio) : Math.round(ratio * 10) / 10;
    return `${spent}, ${times} times the usual ${dollars(brief.usual)}.`;
  }
  const percent = Math.round(Math.abs(ratio - 1) * 100);
  return `${spent}, ${percent}% ${ratio > 1 ? "more" : "less"} than usual.`;
}

/** Where the comparison comes from, or why there is none. */
export function briefFootnote(brief: Brief): string {
  if (brief.basis === "first_visit") return "Next time, this starts from when you left.";
  const compared =
    brief.usual === null
      ? "Comparisons start once there are two earlier weeks to compare with."
      : `Usual is the median of the same hours in ${brief.weeks_compared} earlier ${
          brief.basis === "long_away" ? "periods" : "weeks"
        }.`;
  if (brief.basis === "long_away" && brief.last_visit) {
    return `You were last here on ${new Date(brief.last_visit).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    })}. ${compared}`;
  }
  return compared;
}

/** One item as [subject, rest], so the subject can be set apart. */
export function itemText(item: BriefItem): { subject: string | null; text: string } {
  const cost = dollars(item.cost ?? 0);
  const usual = dollars(item.usual ?? 0);
  const plan = item.plan ? " of plan usage" : "";
  switch (item.kind) {
    case "budget":
      return {
        subject: null,
        text: item.runs_out_on
          ? `At this pace the budget runs out on ${new Date(item.runs_out_on).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}. ${Math.round(item.rate ?? 0)}% is used.`
          : `The monthly budget is used up, at ${Math.round(item.rate ?? 0)}%.`,
      };
    case "alert":
      return { subject: null, text: item.subject };
    case "failing":
      return { subject: item.subject, text: `is failing on ${Math.round(item.rate ?? 0)}% of its calls.` };
    case "up":
      if (!item.usual) {
        return { subject: item.subject, text: `is at ${cost}${plan}, in hours when it usually does not run.` };
      }
      return { subject: item.subject, text: `is at ${cost}${plan}. It is usually ${usual}.` };
    case "down":
      return { subject: item.subject, text: `is down to ${cost}${plan}. It is usually ${usual}.` };
    case "quiet":
      return { subject: item.subject, text: `has not run. It usually costs ${usual} in this time.` };
    case "new_agent":
      return { subject: item.subject, text: `ran for the first time, ${cost}${plan} so far.` };
    case "new_model":
      return { subject: item.subject, text: `was called for the first time, ${cost}${plan} so far.` };
    case "new_developer":
      return { subject: item.subject, text: `made their first calls, ${cost}${plan} so far.` };
  }
}

/** Why a line is here, when the sentence does not already say it. */
export function whyLabel(item: BriefItem): string {
  if (item.why === "needs_you") return "Needs attention";
  if (item.why === "followed") return "You follow this";
  return "";
}

/** Followed agents first, in the order followed; then the rest, as given. */
export function followedFirst<T extends { agent_name: string }>(rows: T[], followed: string[]): T[] {
  const byName = new Map(rows.map((r) => [r.agent_name, r]));
  const mine = followed.flatMap((name) => byName.get(name) ?? []);
  const taken = new Set(followed);
  return [...mine, ...rows.filter((r) => !taken.has(r.agent_name))];
}
