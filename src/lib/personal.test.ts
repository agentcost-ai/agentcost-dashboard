import { describe, expect, it } from "vitest";
import {
  briefEyebrow,
  briefFootnote,
  briefHeadline,
  firstName,
  followedFirst,
  itemText,
  overviewOrder,
  whenLabel,
  type Brief,
  type BriefItem,
} from "./personal";

const now = new Date(2026, 10, 17, 9, 0); // Tuesday, local time
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).toISOString();

const brief = (over: Partial<Brief> = {}): Brief => ({
  since: at(16, 18, 12),
  until: now.toISOString(),
  basis: "last_visit",
  last_visit: at(16, 18, 12),
  cost: 212.4,
  plan: false,
  usual: 200,
  weeks_compared: 4,
  calls: 90,
  agents: 3,
  items: [],
  more: 0,
  ...over,
});

const item = (over: Partial<BriefItem>): BriefItem => ({
  kind: "up",
  subject: "writer",
  why: "largest",
  cost: 80,
  usual: 20,
  plan: false,
  detail: null,
  link: null,
  rate: null,
  runs_out_on: null,
  ...over,
});

const say = (i: BriefItem) => {
  const { subject, text } = itemText(i);
  return subject ? `${subject} ${text}` : text;
};

describe("when", () => {
  it("speaks in days, not durations", () => {
    expect(whenLabel(at(17, 7, 5), now)).toBe("7:05 AM today");
    expect(whenLabel(at(16, 18, 12), now)).toBe("yesterday at 6:12 PM");
    expect(whenLabel(at(13, 18, 12), now)).toBe("Friday at 6:12 PM");
  });
  it("uses a date once a weekday would be ambiguous", () => {
    expect(whenLabel(at(10, 18), now)).toBe("Nov 10");
  });
});

describe("the brief", () => {
  it("names the person and their last visit", () => {
    expect(briefEyebrow(brief(), "Maya", now)).toBe("Maya, since yesterday at 6:12 PM");
    expect(briefEyebrow(brief(), null, now)).toBe("Since yesterday at 6:12 PM");
    expect(briefEyebrow(brief({ basis: "first_visit" }), "Maya", now)).toBe("Maya, your last 7 days");
  });

  it("says how the spend compares", () => {
    expect(briefHeadline(brief())).toBe("$212.40 spent, about normal.");
    expect(briefHeadline(brief({ usual: 150 }))).toBe("$212.40 spent, 42% more than usual.");
    expect(briefHeadline(brief({ usual: 400 }))).toBe("$212.40 spent, 47% less than usual.");
    expect(briefHeadline(brief({ usual: 50 }))).toBe("$212.40 spent, 4.2 times the usual $50.00.");
    expect(briefHeadline(brief({ usual: 0 }))).toBe("$212.40 spent, in hours that are usually quiet.");
  });

  it("does not compare without a comparison", () => {
    expect(briefHeadline(brief({ usual: null }))).toBe("$212.40 spent across 3 agents.");
    expect(briefFootnote(brief({ usual: null }))).toMatch(/two earlier weeks/);
  });

  it("never calls plan usage spend", () => {
    expect(briefHeadline(brief({ plan: true }))).toBe("$212.40 of plan usage, about normal.");
  });

  it("says when nothing ran", () => {
    expect(briefHeadline(brief({ calls: 0, cost: 0, usual: 12 }))).toBe(
      "Nothing has run. $12.00 is usual for these hours.",
    );
    expect(briefHeadline(brief({ calls: 0, cost: 0, usual: null }))).toBe("Nothing has run.");
  });
});

describe("items", () => {
  it("reads as a sentence for every kind", () => {
    expect(say(item({}))).toBe("writer is at $80.00. It is usually $20.00.");
    expect(say(item({ usual: 0 }))).toBe("writer is at $80.00, in hours when it usually does not run.");
    expect(say(item({ plan: true }))).toBe("writer is at $80.00 of plan usage. It is usually $20.00.");
    expect(say(item({ kind: "down", cost: 4 }))).toBe("writer is down to $4.00. It is usually $20.00.");
    expect(say(item({ kind: "quiet", cost: 0 }))).toBe(
      "writer has not run. It usually costs $20.00 in this time.",
    );
    expect(say(item({ kind: "failing", rate: 30.4 }))).toBe("writer is failing on 30% of its calls.");
    expect(say(item({ kind: "new_model", subject: "gpt-6-luna", cost: 0.004 }))).toBe(
      "gpt-6-luna was called for the first time, under $0.01 so far.",
    );
    expect(say(item({ kind: "budget", rate: 81.4, runs_out_on: at(24, 12) }))).toBe(
      "At this pace the budget runs out on Nov 24. 81% is used.",
    );
    expect(say(item({ kind: "budget", rate: 122 }))).toBe("The monthly budget is used up, at 122%.");
  });
});

describe("the person", () => {
  it("uses a first name, never an email address", () => {
    expect(firstName("maya chen")).toBe("Maya");
    expect(firstName("maya@novadesk.example")).toBeNull();
    expect(firstName("  ")).toBeNull();
    expect(firstName(null)).toBeNull();
  });

  it("puts followed agents first and drops ones with no data", () => {
    const rows = ["a", "b", "c"].map((agent_name) => ({ agent_name }));
    expect(followedFirst(rows, ["c", "gone"]).map((r) => r.agent_name)).toEqual(["c", "a", "b"]);
  });

  it("keeps every section in every order", () => {
    const sections = [...overviewOrder("bill")].sort();
    expect([...overviewOrder("agents")].sort()).toEqual(sections);
    expect([...overviewOrder("mine")].sort()).toEqual(sections);
  });
});
