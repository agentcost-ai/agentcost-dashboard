import { describe, expect, it } from "vitest";
import { demoBrief, demoCaughtUp, demoMyUsage, demoUpdateProject } from "./demoPersonal";
import { demoOverview } from "./demoData";
import { briefHeadline } from "../personal";

describe("the demo's personal layer", () => {
  it("asks who the visitor is, then answers for that person", () => {
    const asked = demoMyUsage("7d");
    expect(asked.identity_source).toBe("none");
    expect(asked.choices.length).toBeGreaterThan(1);

    demoUpdateProject({ identities: ["maya.chen"] });
    const mine = demoMyUsage("7d");
    expect(mine.cost).toBeGreaterThan(0);
    expect(mine.cost).toBeLessThan(demoOverview("7d").total_cost);
    expect(mine.daily).toHaveLength(7);
    expect(mine.daily.reduce((s, d) => s + d.cost, 0)).toBeCloseTo(mine.cost, 0);
    // A person's week, not a product's.
    expect(mine.sessions).toBeLessThan(100);
  });

  it("shows why the bill moved, and a followed agent's reason", () => {
    const brief = demoBrief();
    expect(briefHeadline(brief)).toMatch(/more than usual/);
    expect(brief.items.some((i) => i.kind === "up")).toBe(true);

    demoUpdateProject({ followed_agents: ["support-triage-agent"] });
    const item = demoBrief().items.find((i) => i.subject === "support-triage-agent");
    expect(item?.why).toBe("followed");
  });

  it("starts over once caught up", () => {
    demoCaughtUp();
    expect(demoBrief().items.filter((i) => i.kind === "up")).toEqual([]);
  });
});
