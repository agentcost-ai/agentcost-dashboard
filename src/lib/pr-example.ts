/**
 * The example on /ai-cost-per-pull-request: what `agentcost pr --markdown`
 * printed on 2026-12-28 for a made-up branch, priced from the live catalogue.
 * Regenerate it with the command rather than editing a figure.
 */
export const PR_EXAMPLE = {
  branch: "rate-limits",
  total: "$4.23",
  summary: "3 sessions · 114 model calls · 8.1M tokens",
  rows: [
    { agent: "Claude Code", model: "claude-opus-5-5", calls: 85, cost: "$3.36" },
    { agent: "Codex", model: "gpt-5.5", calls: 18, cost: "$0.86" },
    { agent: "Claude Code", model: "claude-haiku-5-5", calls: 11, cost: "$0.02" },
  ],
  spentOn: "re-reading context 36% · new context 21% · output 42%",
} as const;
