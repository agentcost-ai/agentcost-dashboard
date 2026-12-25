import { expect, it } from "vitest";
import { demoOptimizationSummary } from "./demoData";

it("shows the classifier ceiling as context without adding it to the switch estimate", () => {
  const summary = demoOptimizationSummary();
  const breakdown = summary.savings_breakdown!;
  const ceiling = summary.suggestions.find(s => s.metrics?.savings_is_ceiling)!;
  expect(ceiling.estimated_savings_monthly).toBeGreaterThan(0);
  expect(breakdown.some(s => s.title === ceiling.title)).toBe(false);
  expect(summary.by_type?.non_llm_candidate.savings).toBe(0);
  expect(breakdown.reduce((total, s) => total + s.savings, 0))
    .toBeCloseTo(summary.total_potential_savings_monthly, 2);
});
