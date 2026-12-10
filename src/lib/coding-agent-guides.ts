/**
 * Landing guides for tracking coding-agent spend: /claude-code-cost-tracking
 * and /codex-cost-tracking.
 *
 * Why separate from /docs/coding-agents: the docs page is a reference for
 * people already using AgentCost. These answer the question strangers search
 * ("how do I track Claude Code cost per developer?"), including the options
 * that are not AgentCost.
 *
 * Every product claim here is checked against the SDK (agentcost/agents/*),
 * the backend OTLP route and /docs/coding-agents. Claims about the tools
 * themselves are limited to what their vendors document; keep it that way.
 */

export type CodingAgentGuide = {
  slug: string;
  /** Agent name in AgentCost: the CLI source and the dashboard agent. */
  source: "claude-code" | "codex";
  product: string;
  vendor: string;
  title: string;
  description: string;
  h1: string;
  intro: string[];
  /** What the tool and its vendor already give you, stated fairly. */
  builtIn: { option: string; gives: string; misses: string }[];
  connect: string;
  connectNotes: string[];
  otelTitle: string;
  otel: string;
  otelLanguage: "json" | "toml";
  otelNote: string;
  /** Models whose session cost is shown, as /llm-pricing slugs, in order. */
  models: string[];
  faqs: { q: string; a: string }[];
  verifiedOn: string;
};

const API = "https://api.agentcost.tech";

const PRIVACY =
  "Token counts, model, tool names, session id and timestamps. Prompts, replies, tool arguments and tool output are never sent or stored. The working folder's name and git branch are sent only with --include-repo, and chat titles only with --session-names.";

const SUBSCRIPTION =
  "Usage on a subscription is not billed per token, so AgentCost prices it at API rates, marks it billing: subscription and reports it separately. It never counts against your budget or its hard cap. Usage on an API key is metered and does count.";

export const codingAgentGuides: CodingAgentGuide[] = [
  {
    slug: "claude-code-cost-tracking",
    source: "claude-code",
    product: "Claude Code",
    vendor: "Anthropic",
    title: "Claude Code Cost Tracking per Developer, Session and Model",
    description:
      "Track what Claude Code costs per developer, session, model, subagent and tool, import the last 30 days in one command, and block calls that break a budget before they run. Open source.",
    h1: "Track Claude Code costs per developer, session and model",
    intro: [
      "Claude Code records every model call it makes in a session log on the developer's machine, including input, output and cached tokens. The hard part is not getting the numbers. It is adding them up across a team, pricing them per model, and seeing which developer, session, subagent or tool drove the bill.",
      "AgentCost reads that record. One command per machine imports the last 30 days and then sends each finished turn as it happens, or an organisation can point Claude Code's own OpenTelemetry export at AgentCost with nothing installed. Sessions then appear next to the rest of your LLM spend, priced per model from a catalog synced daily.",
    ],
    builtIn: [
      {
        option: "Claude Code's OpenTelemetry export",
        gives: "Usage and estimated cost metrics, sent to an observability backend you run.",
        misses: "You build the dashboards, and nothing stops a session from overspending.",
      },
      {
        option: "Team and Enterprise analytics",
        gives: "Usage per user and per model in the admin console.",
        misses: "Only for those plans, and separate from the rest of your LLM spend.",
      },
      {
        option: "Usage shown inside Claude Code",
        gives: "What the current session or account has used.",
        misses: "One developer on one machine; it does not add up a team.",
      },
    ],
    connect: `pip install agentcost
agentcost sync --dry-run          # see what would be sent: no key, nothing leaves the machine
agentcost connect claude-code --api-key sk_your_project_api_key --user alice@example.com`,
    connectNotes: [
      "connect imports the last 30 days, then installs a hook in Claude Code's settings so each finished turn is sent as it happens, from any folder.",
      "--user attributes the machine's usage to a developer. With OpenTelemetry, the developer is taken from the email Claude Code reports, with no flag.",
      "Each session is a run. Subagents appear as their own agents (claude-code/<type>), and each call records the tool it invoked.",
    ],
    otelTitle: "Claude Code: managed settings",
    otel: `{
  "env": {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "OTEL_LOGS_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "none",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/json",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "${API}/v1/otlp",
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer sk_your_project_api_key"
  }
}`,
    otelLanguage: "json",
    otelNote:
      "Put it in managed settings and every developer's sessions report in, including sessions that run in the cloud. Only the per-call usage records are read; the rest of the export is discarded unread. A machine that reports both ways is counted once.",
    models: ["claude-fable-5-2", "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
    faqs: [
      {
        q: "How do I see Claude Code cost per developer?",
        a: "Connect each machine with agentcost connect claude-code --user <their id>, or export Claude Code's OpenTelemetry to AgentCost, which reads the developer's email from each record. The claude-code agent page in AgentCost then breaks cost down by developer, session, model and tool.",
      },
      {
        q: "Does it work on a Claude subscription?",
        a: SUBSCRIPTION + " A provider API key is not needed to track a subscription.",
      },
      {
        q: "Can I stop Claude Code from going over a budget?",
        a: "Yes. agentcost connect claude-code --enforce adds a gate that runs before every tool call and prompt. It refuses tools and models your guardrail does not allow, and enforces the maximum tool calls and cost per session and a spent monthly budget in hard-cap mode. It makes no network call, adds about 0.2 seconds to a tool call, and allows the call whenever it cannot decide.",
      },
      {
        q: "What data leaves the developer's machine?",
        a: PRIVACY,
      },
      {
        q: "Can I import past Claude Code usage?",
        a: "Yes. connect imports the last 30 days of session logs on that machine by default; --backfill-days changes how far back it goes.",
      },
    ],
    verifiedOn: "2026-12-10",
  },
  {
    slug: "codex-cost-tracking",
    source: "codex",
    product: "Codex",
    vendor: "OpenAI",
    title: "Codex Cost Tracking: OpenAI Codex Spend per Developer and Session",
    description:
      "Turn OpenAI Codex token usage into cost per developer, session, model and tool, import the last 30 days in one command, and block calls that break a budget before they run. Open source.",
    h1: "Track OpenAI Codex costs per developer, session and model",
    intro: [
      "Codex reports tokens, not dollars. Its session log and its OpenTelemetry export record input, cached, output and reasoning tokens per turn, but turning those into cost needs the price of each model, and adding them up across a team needs somewhere to send them.",
      "AgentCost does both. One command per machine imports the last 30 days and then syncs after every turn, or Codex's own OpenTelemetry export can point at AgentCost with nothing installed. Every record is priced from a model catalog synced daily, so Codex sessions sit next to the rest of your LLM spend in dollars.",
    ],
    builtIn: [
      {
        option: "Codex's OpenTelemetry export",
        gives: "Token counts per turn, by type, sent to a backend you run.",
        misses: "No dollar figure: you price each model yourself, and nothing enforces a limit.",
      },
      {
        option: "OpenAI platform usage",
        gives: "Spend per API key or project for usage on an API key.",
        misses: "Not per developer session or tool, and not for ChatGPT plan usage.",
      },
      {
        option: "Usage shown inside Codex",
        gives: "Limits and usage for the signed-in account.",
        misses: "One developer at a time; it does not add up a team.",
      },
    ],
    connect: `pip install agentcost
agentcost sync --dry-run          # see what would be sent: no key, nothing leaves the machine
agentcost connect codex --api-key sk_your_project_api_key --user alice@example.com`,
    connectNotes: [
      "connect imports the last 30 days, then installs a hook so each finished turn is sent as it happens. Codex asks you to trust a new hook: open Codex and run /hooks once.",
      "--user attributes the machine's usage to a developer. With OpenTelemetry, the developer is taken from the email or account id Codex reports.",
      "Each session is a run, and each call records the tool it invoked, named as Codex's hooks name them: the shell is Bash and file edits are apply_patch.",
    ],
    otelTitle: "Codex: ~/.codex/config.toml",
    otel: `[otel]
exporter = { otlp-http = {
  endpoint = "${API}/v1/otlp/v1/logs",
  protocol = "json",
  headers = { "Authorization" = "Bearer sk_your_project_api_key" }
}}`,
    otelLanguage: "toml",
    otelNote:
      "Codex reads [otel] from the user's own config, not from a project folder, so set it per user or through an admin-managed config. Only the per-call usage records are read. A machine that reports both ways is counted once.",
    models: ["gpt-5-6", "gpt-5-5", "gpt-5-6-terra", "gpt-5-4-mini"],
    faqs: [
      {
        q: "How do I see Codex cost per developer?",
        a: "Connect each machine with agentcost connect codex --user <their id>, or export Codex's OpenTelemetry to AgentCost, which reads the developer's email or account id from each record. The codex agent page in AgentCost then breaks cost down by developer, session, model and tool, priced per model.",
      },
      {
        q: "Does it work on a ChatGPT plan?",
        a: SUBSCRIPTION + " AgentCost reads whether a session ran on a ChatGPT plan or an API key from the session itself.",
      },
      {
        q: "Can I stop Codex from going over a budget?",
        a: "Yes. agentcost connect codex --enforce adds a gate that runs before every tool call and prompt. It refuses tools and models your guardrail does not allow, and enforces the maximum tool calls and cost per session and a spent monthly budget in hard-cap mode. It makes no network call and allows the call whenever it cannot decide.",
      },
      {
        q: "What data leaves the developer's machine?",
        a: PRIVACY,
      },
      {
        q: "Does it count reasoning tokens?",
        a: "Yes. Reasoning tokens are part of the output count Codex reports, and OpenAI bills them as output, so they are priced at the output rate. AgentCost also keeps the reasoning count on each record.",
      },
    ],
    verifiedOn: "2026-12-10",
  },
];

export function getCodingAgentGuide(slug: string): CodingAgentGuide | undefined {
  return codingAgentGuides.find((g) => g.slug === slug);
}
