export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  readTime: string;
  category: "Product" | "Engineering" | "Guides";
  content: string[];
};

export type ChangelogEntry = {
  version: string;
  date: string;
  summary: string;
  changes: string[];
};

export const blogPosts: BlogPost[] = [
  {
    slug: "llm-model-retirements-find-them-in-your-code",
    title: "89 LLMs Retire Before April. Find Every One in Your Code",
    excerpt:
      "gpt-5 and o3 leave OpenAI's API on December 11, and 89 models in all have announced shutdown dates before April. A free script finds every retiring model name in a codebase, with the file and line.",
    publishedAt: "2026-12-04",
    readTime: "5 min read",
    category: "Guides",
    content: [
      "OpenAI retires gpt-5, gpt-5-mini, gpt-5-nano and o3 from its API on December 11, 2026. There is no automatic fallback: a call to a retired model fails. They are the first of many. Of the 4,105 models in the AgentCost pricing catalog, 89 have an announced retirement date between now and the end of March 2027, or 451 endpoints once regions and dated snapshots are counted separately.",
      "What retires when. December: the original GPT-5 family and o3. January: gpt-4o and gpt-4.1 on January 14, along with fine-tunes built on them, and Claude Opus 4.1 on AWS Bedrock on January 8. February: mostly Azure-hosted models. March: the largest batch, a long list of Llama 3 and 4, Qwen3 Coder and Kimi K2 versions on AWS Bedrock. The dates are the ones each provider has announced; confirm on the provider's own deprecation page before planning a migration around one.",
      "Why it breaks quietly. A retirement does not show up on a dashboard ahead of time. The model name sits in a config default, a fallback inside a retry helper, an evaluation script or a prompt template nobody has opened in months, and the first sign is an agent that worked yesterday and fails today. The hard part is not knowing the dates. It is knowing every place a name is written down.",
      "Find them in ten seconds. We publish a small script that walks a folder, matches every model name it finds against the live AgentCost catalog, and prints each retiring or retired model with the file and line it appears on. It uses only the Python standard library and needs no API key. Download it from https://agentcost.tech/check_retirements.py and run python check_retirements.py path/to/your/repo. Each match prints as the model name, its retirement date and up to five file:line locations.",
      "Not every match is a bug. A price list, a tokenizer table or a test fixture can list old models on purpose, so that calls to them are still handled correctly; our own SDKs keep retired models in their offline price lists for exactly that reason. What needs changing is any place that chooses a model: defaults, routing rules, agent configs and the examples people copy.",
      "After you find them. Put the model name in one configuration value, so the next retirement is a one-line change. Check the replacement's price before you switch: successors are rarely priced the same, and an agent multiplies any difference by every step of every run. The AI agent cost calculator at https://agentcost.tech/ai-agent-cost-calculator prices a full agent run across models with live rates. Then run the script in CI with --within 30 (python check_retirements.py . --within 30). It exits with status 1 only for models already retired or retiring in the next 30 days, so a build fails on what is urgent, with a month to act, rather than on every date a year away or, worse, as an outage.",
      "The same data, for your agents. The catalog behind the script is public. It is available as an API at https://api.agentcost.tech/v1/pricing and as a remote MCP server at https://agentcost.tech/api/mcp, whose list_model_deprecations tool returns every model with an announced retirement date, soonest first. A coding agent connected to it checks a model before recommending one. Every retirement date is also listed on the model catalog at https://agentcost.tech/docs/models.",
    ],
  },
  {
    slug: "claude-code-codex-cost-from-session-logs",
    title: "Pricing Claude Code and Codex Sessions From the Logs They Already Keep",
    excerpt:
      "Claude Code and Codex record every model call with the provider's own token counts. Reading those files correctly is enough to price a session, but a naive parser gets it wrong in five places.",
    publishedAt: "2026-10-26",
    readTime: "7 min read",
    category: "Engineering",
    content: [
      "Claude Code and Codex already write down every model call they make, with the token counts the provider returned. You do not need a proxy or a wrapper to know what a session cost; you need to read those files correctly. This is what we learned building agentcost connect, including the places where a straightforward parser counts a call twice, misses one, or prices it at the wrong rate.",
      "Where the data lives. Claude Code keeps one JSONL transcript per session under ~/.claude/projects/<project>/<session>.jsonl (or under CLAUDE_CONFIG_DIR when that is set), and one more per subagent in a subagents folder beside it. Every assistant line carries the API message it came from, including Anthropic's usage block: input_tokens, cache_read_input_tokens, cache_creation_input_tokens and output_tokens. Codex keeps one JSONL rollout per thread under ~/.codex/sessions/YYYY/MM/DD/. Current versions write a token_usage_record for each model response; older ones only write a token_count event, whose last_token_usage holds the same figure.",
      "One call is written as several lines. Claude Code writes a single API message as one line per content block (the text, then each tool call), and every one of those lines repeats the same usage block, with tool results interleaved between them. Add up the lines and a call that used three tools is counted four times. Group by the message id first, collect the tool names from each block, and take the usage once.",
      "Resumed sessions copy their history. When you resume a Claude Code session, its earlier history is copied into a new transcript file. Key calls on the transcript line or the file and every resumed session counts its past again. The key that holds is the API request id. It is also the id Claude Code's own OpenTelemetry export carries, so a machine that reports both from the files and over OpenTelemetry is still counted once.",
      "The last call may still be writing. A call that stopped to ask for tools is only known to be complete once the next call appears. Send it early and it goes out with a short tool list, and because our ingestion keeps the first version of an event it receives, that would be wrong permanently. So the final open call is held back until the next sync, or taken ten minutes after the file last changed if the session died. Two other kinds of line are not model calls at all: Claude Code writes its own local errors and interruptions under the placeholder model <synthetic>, which are skipped, and requests the API refused or dropped, which are recorded as failed calls with no tokens against the model the session was using.",
      "Cache tokens are reported beside input, not inside it. Anthropic's input_tokens is only the uncached part of the prompt. The full prompt is input_tokens plus cache_read_input_tokens, with the read part billed at the cached rate. Cache writes are counted separately again, and come in two lifetimes: the usage block splits them into five-minute and one-hour writes (ephemeral_1h_input_tokens), and a one-hour write costs twice the base input rate. A coding session re-sends its whole context every turn, so cache reads and writes are a large part of what it uses. Treat them as plain input and the total is wrong in both directions.",
      "A subscription is not spend. On a Claude or ChatGPT plan nothing is billed per token. Pricing that usage at API rates is still useful, because it shows which sessions are heavy and what the plan is worth, but adding it to spend turns a 'total spend' figure into mostly money nobody owes. Claude Code records the account type in its account summary, ~/.claude.json, which is enough to tell a plan from an API key; the credentials file is never opened. Codex states the plan in the rollout itself. Each call is marked billing: subscription or api, plan usage is shown apart from metered spend, and it is left out of budgets, their alerts and their hard caps, and out of the spend that savings percentages are measured against.",
      "Codex needs its own call id. Codex's OpenTelemetry export carries no response id, only the token counts. To count a call once whichever way it arrives, its id is a hash of the session id with the input, cached and output token counts. The prompt grows with every call in a session, which makes those four values distinct in practice. Codex has also called its shell tool several things over time (exec_command, shell, local_shell); its hooks call it Bash, so every variant is reported as Bash, and a guardrail written against what the dashboard shows is the same name the hook enforces.",
      "Antigravity is an estimate. It publishes no usage export, so its figures are read from an undocumented local format. Every Antigravity event is marked estimated, and none of it is relied on to enforce anything.",
      "What leaves your machine. Each event carries the model, token counts, timestamps, the session id, the names of the tools called, the git branch and the working directory's own folder name, never the path that leads to it. Prompt and response text are not sent. The one exception is opt-in: connect with --session-names and each chat's title is sent so sessions can be listed by name, which is off by default because a title summarises what was asked.",
      "Trying it. Install the SDK with pip install agentcost, then run agentcost connect claude-code --api-key sk_your_project_api_key, or agentcost connect codex, or agentcost connect antigravity. A session becomes a run, and spend breaks down by model, tool, subagent, session and developer. Add --enforce and a second hook runs before every tool call and prompt, refusing what the project's guardrails do not allow and telling the agent why. If you would rather not read local files at all, Claude Code and Codex can export OpenTelemetry logs directly to POST /v1/otlp/v1/logs, which lets an organisation report every session, cloud sessions included, from managed settings alone. The full setup is on the Coding agents docs page.",
    ],
  },
  {
    slug: "executive-cost-and-usage-reports",
    title: "Executive Reports: Board-Ready Cost & Usage in One Click",
    excerpt:
      "A single, exportable report that opens with a one-glance executive summary and continues into deep breakdowns — latency percentiles, cost concentration, error analysis, usage cadence, and savings — across any time range.",
    publishedAt: "2026-06-28",
    readTime: "4 min read",
    category: "Product",
    content: [
      "Your dashboard answers questions live, one panel at a time. But when finance asks 'what did we spend last month, and why?', or a customer wants a usage summary, you need a single document you can read top to bottom — or hand to someone who will. That document is the new Executive Report.",
      "Every report opens with an executive summary: total spend, calls, tokens, success rate, average latency, and projected monthly run-rate — each with a period-over-period delta against the immediately preceding window of equal length, so a 30-day report compares against the 30 days before it. The headline is the part anyone can read; everything below it is for the people who need the detail.",
      "And there is a lot of detail. Latency percentiles (p50/p95/p99), not just averages — because averages hide the tail that actually pages your on-call. Cost concentration, showing how few models drive most of your spend (the classic Pareto split). Token efficiency, with blended cost per 1K tokens and your input-to-output ratio per model. A reliability section that breaks failures down by model and lists your most frequent errors verbatim. A usage cadence view that surfaces your busiest day and hour. And an optimization-savings rollup that ties straight back to the recommendations engine.",
      "It runs over any window: the standard presets, month-to-date, or a fully custom start-and-end date range for billing-aligned reporting. Two export paths ship with it. PDF renders a clean, letterheaded document — not a screenshot of the dashboard, but a purpose-built page with its own typography, KPI grid, tables, and inline charts, so it prints the same on every machine. CSV exports the raw breakdown tables (models, agents, errors, cadence) with a UTF-8 byte-order mark so currency symbols and accented text open correctly in Excel on the first try.",
      "You will find it in the dashboard sidebar under Reports. It works against your live data, and it works in the no-signup demo too — open the demo, pick a range, and export a sample report to see exactly what your finance team would receive.",
    ],
  },
  {
    slug: "budget-guardrails-for-llm-spend",
    title: "Budget Guardrails for LLM Spend",
    excerpt:
      "Stop surprise bills with project-level monthly budgets, threshold alerts, and hard-cap enforcement — now with real-time in-app and email notifications.",
    publishedAt: "2026-05-24",
    readTime: "5 min read",
    category: "Product",
    content: [
      "Observability tells you what happened. Governance tells you what should not happen. Until this release, AgentCost only solved the first half.",
      "Budget Guardrails close the loop. Every project can now define a monthly USD budget, a list of alert thresholds (defaults: 50%, 80%, 100%), and one of three enforcement modes: off, warn, or hard cap. In warn mode, owners and project admins receive an in-app notification and an email the first time each threshold is crossed in a calendar month — deduplicated so a noisy ingestion batch can not trigger repeat alerts. In hard cap mode, the ingestion endpoint returns 429 once month-to-date spend reaches the budget, protecting you from runaway agents and broken loops in production.",
      "Thresholds are evaluated on every event batch, against month-to-date cost in UTC. The projected spend (current spend + the incoming batch) is what gets compared, so a single large batch that would push you across the cap is rejected before it is persisted, not after. The deduplication is enforced at the database layer with a unique index on (project_id, period_key, threshold_percent), so a restarted worker or a retried batch can not double-alert.",
      "On the dashboard side, the new Budget Guardrails card in Settings shows month-to-date spend, a utilization bar that changes color as you approach the cap, the configured thresholds as chips you can add or remove, and the enforcement mode as a single dropdown. The new bell icon in the top-right of every dashboard page surfaces budget alerts (and any future user-scoped notifications) with a live unread count.",
      "If you have not set a budget yet, nothing changes — the feature is opt-in per project. To enable it, head to Settings → Budget Guardrails and pick the mode that fits your environment. Most teams start in warn mode for a billing cycle, then promote to hard cap once they trust the threshold values.",
    ],
  },
  {
    slug: "openai-anthropic-langchain-tracking",
    title: "Unified Cost Tracking Across OpenAI, Anthropic, and LangChain",
    excerpt:
      "One observability layer for the three integration paths almost every production stack uses.",
    publishedAt: "2026-03-20",
    readTime: "3 min read",
    category: "Guides",
    content: [
      "Most production LLM stacks are not single-provider. A typical setup calls OpenAI for chat, Anthropic for long-context reasoning, and routes some workflows through LangChain. Fragmented per-provider dashboards make it hard to answer the basic question: which model is actually costing us money this week?",
      "The AgentCost SDK now instruments all three paths through a single import. No wrappers, no decorators, no proxy URLs — lightweight interception attaches to the provider clients you already use and reports usage, tokens, and cost in a normalized schema.",
      "Once events are flowing in, the dashboard surfaces per-model and per-agent breakdowns side by side, so model-routing decisions become a one-look exercise instead of a multi-tab spreadsheet.",
    ],
  },
];

export const changelogEntries: ChangelogEntry[] = [
  {
    version: "v1.19.0",
    date: "2026-12-31",
    summary: "A dashboard that knows who is looking",
    changes: [
      "The Overview opens with what changed since you were last here, instead of a fixed window. It compares spend with the same hours in up to four earlier weeks, and names the agents that rose, fell, stopped, started failing or ran for the first time.",
      "Your usage: your own sessions, spend and most expensive work in a project. It matches your confirmed email to the names on your calls, or asks which name is yours. It compares you with your own past, never with teammates.",
      "Follow an agent with the star beside it. The agents you follow lead your sidebar and Overview, and smaller changes in them reach your catch-up.",
      "Personalize sets what the Overview shows first and the range every page opens on. Until you choose, your role in the project decides. Choices are saved to your account, so they are the same on every device.",
    ],
  },
  {
    version: "v1.18.0",
    date: "2026-12-29",
    summary: "What each pull request cost in AI",
    changes: [
      "agentcost pr adds up the Claude Code and Codex calls behind a branch and prints the total by model. It reads the logs on your machine, so it needs no account and sends nothing. With --post it puts the total on the pull request as one comment, and with --auto on it keeps that comment current in a repository. In the Python package from 0.5.0.",
      "New page: GPT-4o and GPT-4.1 leave OpenAI's API on January 14, 2027. It has a command that finds them in your code, what the replacement costs, and what breaks if you only change the name.",
      "The MCP server's list_model_deprecations now lists retirements that are still ahead. It used to start with models retired long ago. Set include_retired to see those too.",
      "If an ad blocker stops the bot check on the sign-up page, the page now says so and offers other ways to sign up. Before, the button stayed disabled with no explanation.",
    ],
  },
  {
    version: "v1.17.0",
    date: "2026-11-30",
    summary: "Guardrails that act before the call",
    changes: [
      "Every guardrail now has a mode the Python and TypeScript SDKs apply before a call is sent: record only, warn, stop the call, or switch it to a cheaper model. A stopped call never reaches the provider and costs nothing. Existing guardrails start as record only, so upgrading changes nothing until you choose a mode.",
      "Pause an agent from the Guardrails page and every SDK refuses its calls within a minute. Claude Code and Codex connected with --enforce refuse its prompts and tools from their next turn.",
      "Claude Code and Codex follow each guardrail's mode too. Their decisions are sent with each sync and appear on the Guardrails page. Existing guardrails for them keep stopping calls, as they did before modes.",
      "When a call is stopped or switched, owners and admins are notified and the project webhook receives limit.action, once per agent, rule and action per hour, with what was not spent. Point the webhook at Slack and it arrives as a message with Edit limits, Pause, Enforce and Raise the budget buttons.",
      "The TypeScript SDK now enforces cost per run and spots a spent budget before the server does, from prices that come with the limits. LangChain.js calls can be stopped too. Limits are fetched with an ETag, so an unchanged policy costs a 304.",
      "A redesigned Guardrails page: what the limits saved, then one list of agents with whether each is protected, its limits and what they did, and Enforce to turn a watching rule into a stopping one. Pick tools and models from what the agent uses and from the model catalogue, and see the 7-day check update as you edit.",
      "A budget hard cap is now enforced where the money is spent: once the month's budget is spent, calls are refused, or switched to the fallback model you set in Settings. Usage is always recorded; the API no longer rejects events at the cap, which used to leave the dashboard blind while the agent kept spending.",
      "Tools an agent offers the model are reported by name when the SDK first sees them, so a tool can be permitted, refused or tagged before it ever runs.",
      "Check a rule against the last 7 days before saving it, and see on the Guardrails page how many calls were stopped or switched and what that saved.",
    ],
  },
  {
    version: "v1.16.0",
    date: "2026-11-20",
    summary: "A TypeScript SDK for Node.js",
    changes: [
      "npm install @agentcost/sdk tracks OpenAI (including Azure OpenAI and OpenAI-compatible gateways and proxies), Anthropic and Google Gen AI clients, with a callback handler for LangChain.js and LangGraph and a middleware for the Vercel AI SDK. ESM and CommonJS, Node.js 18 and later, no runtime dependencies.",
      "Agents, workflows, steps, tools, metadata and outcomes work as in the Python SDK and land in the same fields, so Python and TypeScript services report into one project side by side.",
      "Every event carries an event_id, so a batch resent after a lost response is reported as a duplicate instead of being counted twice. Calls through a custom base URL record the endpoint's host, the model it said it served and its id for the call; a call whose usage never arrived is marked usage_source: missing rather than shown as zero tokens.",
      "Nothing about the prompt is sent: no prompt hash, and no error message text, only the error class, HTTP status and code. The privacy page lists every field.",
      "New docs page: TypeScript SDK. The docs index, API reference, llms.txt and the setup cards in the dashboard link to it.",
    ],
  },
  {
    version: "v1.15.1",
    date: "2026-10-21",
    summary:
      "The Overview says which money it is showing, and its counts and changes cover every agent and model",
    changes: [
      "When the window includes usage on a Claude or ChatGPT plan, the Overview headline shows metered spend, or plan usage when nothing is metered, and is labelled as such. Metered spend, plan usage and all usage at API rates are listed apart, and the change, the monthly projection and the chart follow the same figure.",
      "The change against the previous window is computed from the whole project instead of summed from the top agents. GET /v1/analytics/overview now returns previous_total_cost and previous_subscription_cost for the equal-length window just before.",
      "Agent and model counts are every agent and model in the window, not the length of a top-10 list: the overview returns distinct_agents and distinct_models, and the model ring counts models rather than slices.",
      "The monthly projection divides by the days actually elapsed. A 7-day window starts at midnight six days ago, so dividing by seven understated the run rate until the day was over.",
      "Optimizations measures savings percentages against metered spend only, since usage a subscription covers is not money a suggestion can recover. GET /v1/optimizations/summary now returns window_days, and each timeseries point carries subscription_cost.",
      "Charts show hours and days with no calls as zero instead of drawing a line straight across them, day labels are right both east and west of UTC, and axis labels no longer round $1.65 to $2.",
      "Copy buttons select the command when the browser blocks the clipboard, so Ctrl+C or Cmd+C still works.",
    ],
  },
  {
    version: "v1.15.0",
    date: "2026-10-12",
    summary:
      "Claude Code, Codex and Antigravity tracked with one command, and guardrails that block instead of report",
    changes: [
      "Coding agents need no instrumentation: agentcost connect claude-code (or codex, or antigravity) reads the session logs those tools already keep and sends each model call as an event. A session is a run; spend breaks down by model, tool, subagent, session and developer. SDK 0.3.0.",
      "Guardrails can now stop a call. Connect with --enforce and a disallowed tool, a disallowed model, a session over its tool-call or cost limit, or a prompt after a spent hard budget cap is refused before it runs, in Claude Code and Codex, and the agent is told why. Everything else is still reported after the fact.",
      "Subscriptions are not spend: usage on a Claude or ChatGPT plan is priced at its API value, marked billing: subscription, shown separately on the Overview as subscription_cost, and left out of the budget, its alerts and its hard cap.",
      "New API: POST /v1/otlp/v1/logs accepts the OpenTelemetry export Claude Code and Codex already have, so an organisation can report every session, including cloud sessions, from managed settings alone. GET /v1/guardrails/policy serves guardrails, tool tags and budget position in one read for anything that enforces locally. GET /v1/analytics/by/billing groups spend by how it was paid for.",
      "More accurate numbers for cache-heavy work: one-hour prompt-cache writes are priced at twice the input rate, calls with no measured latency no longer pull latency averages toward zero, and a model-downgrade suggestion can no longer claim to save more than was spent.",
      "Antigravity publishes no usage export, so its figures are read from an undocumented local format and marked as estimates.",
      "Sessions by name: connect with --session-names (SDK 0.3.1) and each Claude Code chat and Codex thread is listed by its title on the agent page, in the run list and over MCP, so you can see which conversation cost the most. Off by default, because a title summarises what was asked.",
      "Optimizations now has advice for coding agents. Model swaps and prompt caching do not apply when you control neither, so it reports how sessions are used instead: the share of usage spent re-sending very long conversations, prompt-cache rebuilds after resuming an old session, one session taking most of the usage, and how often the plan limit was hit, each with what to do about it.",
      "Daily figures hold still: a day range is now today plus whole previous days on your own clock, so past days and totals no longer change between refreshes, and late-night work lands on the day you did it.",
      "Reports shows when it is fetching a new range, which range is on screen and when it was built.",
      "The landing page screenshot now shows Claude Code and Codex alongside the other agents.",
      "New docs page: Coding agents. The CLI reference, API reference, privacy page and llms.txt cover the new commands and endpoints, and agentcost on its own now lists every command.",
    ],
  },
  {
    version: "v1.14.0",
    date: "2026-10-08",
    summary:
      "Your own spend over MCP, and a run that reads back with how it ended",
    changes: [
      "The MCP server now reads your own project when you send its API key as a bearer token: get_spend_overview, get_spend_breakdown (by agent, model, workflow, tool, user or session), get_budget_state and get_run_cost. The four pricing tools are unchanged and still need no key.",
      "The account tools are read-only and scoped to the key's project. Without a key they return an error that says how to supply one.",
      "GET /v1/analytics/traces/{trace_id} now returns the run's outcome — success, label and when it was recorded — or null when none was reported.",
      "A run that was refused before any model call, reported by an external control plane as an outcome with no events, is now returned with zero calls instead of a 404.",
    ],
  },
  {
    version: "v1.13.0",
    date: "2026-09-08",
    summary:
      "A page for every agent, an Agents list that says what changed and why, a rebuilt sidebar, and a new landing hero",
    changes: [
      "Every agent now has its own page: spend by day with the day that stands out named, a waste ledger (identical calls repeated inside one run, failed calls that still billed, the most expensive 5% of runs), cost per step with median and p95 per run, spend by developer, session and model with cached-input share, the guardrail policy against what actually ran, the most expensive runs, and the recommendations that apply to that agent.",
      "The Agents list carries change and cause: spend against the previous window, a seven-day trend, cost per run, cache hit share, dollars spent on failed calls, guardrail state and one computed signal per agent — a retry loop priced in dollars, failed calls that still bill, a classifier running on a generation model, an untraced agent, or a model swap worth making. Rows open the agent page.",
      "New API: GET /v1/analytics/agents/summary and GET /v1/analytics/agents/{agent_name}, and an agent_name filter on timeseries, by/{dimension}, the workflow endpoints and traces.",
      "Sidebar rebuilt: the workspace first, the five places you read, a collapsible Controls section, the account at the bottom, and the content as a raised panel over the page ground.",
      "Landing page hero rebuilt: a serif headline, one button and one link, and the real Agents page as the only visual.",
    ],
  },
  {
    version: "v1.12.0",
    date: "2026-09-05",
    summary:
      "Guardrail compliance, a redesigned documentation site, a colour-blind-safe chart palette, and a rebuilt landing page",
    changes: [
      "New Guardrails page: declare a boundary per agent — which tools it may call, whether it is read-only, which models it may use, and how many tool calls or how much cost a single run may reach — and see per agent whether observed usage stayed inside it: every breach, the tool, model or run that crossed the line, and how much of the agent's work it represents. Opening an agent shows what it actually used — every tool with call counts, every model with cost, and the p50, p95 and max tool calls and cost per run — so a limit can be set from observed behaviour with one click. Kept separate from success rate on purpose: that measures whether calls raised, this measures whether agents stayed inside the line you drew.",
      "Breach alerts: a breach raises a notification for the project owner and admins and fires a signed guardrail.breach webhook where one is configured, with repeats of the same breach suppressed for an hour so a looping agent produces one alert, not thousands. Per-run limits are judged on the run's running total, so a run that crosses the line across several batches still alerts.",
      "Agents and Settings pages rebuilt in one quieter vocabulary — a single stat band instead of icon cards, hairline tables, and settings laid out as labelled rows — and the Agents table now shows each agent's guardrail status.",
      "Landing page: the hero now puts the release announcement beside the headline instead of above it, and the five sourced cost stories are shown as one strip with the figure first.",
      "SDK 0.2.2: track_costs.tool() now records the tool name outside a workflow() too, so tool boundaries are visible without declaring a run. Inside a workflow nothing changes.",
      "Documentation rebuilt as a three-column site: persistent navigation, Ctrl+K search across every page and endpoint, an on-this-page outline, a copy-page button, previous/next paging and a per-page helpfulness vote. Every page moved onto shared components so headings, code blocks, callouts and endpoint entries look the same everywhere.",
      "Model catalogue page: announced retirements are listed with days remaining, a one-click filter narrows the catalogue to every retiring model, and the provider and type filters are now proper dark menus with type-to-filter.",
      "Charts and reports share one colour-blind-safe palette — cost, calls and tokens keep the same colour on every chart, in the PDF report and in the OpenAI import — and the accent colour reverted from blue to neutral throughout the app.",
      "Landing page: a capability walkthrough that shows the product itself in miniature for each feature, and a privacy section that plays the exact fields an event carries, each opening into where its value comes from and what it can reveal, with the list of everything that never leaves your process.",
      "API Reference and the published OpenAPI specification cover the guardrail endpoints and the docs-feedback endpoint; the Data & Privacy page notes that tool() outside a workflow sends the tool name alone.",
    ],
  },
  {
    version: "v1.11.0",
    date: "2026-08-11",
    summary:
      "Workflow tracing, cost per completed outcome, a pre-deployment analyser, and classification-workload detection",
    changes: [
      "Added workflow tracing to the SDK: wrap a multi-step run in track_costs.workflow() and its calls in step() or tool(), and every event records where it sat in that run. Works across OpenAI, Anthropic, Gemini and LangChain, including streamed calls.",
      "New Workflows page showing cost per run rather than per call, cost per step and per tool, and a distribution chart of what a single run actually costs — with the most expensive 5% of runs and their share of spend called out, because an average hides the runs worth finding.",
      "Repeated-work detection: identical calls made more than once inside a single run. This is distinct from the duplicate calls a cache fixes — within one run it usually means the control flow is looping.",
      "Added cost per completed outcome. Call track_costs.outcome(success, label=...) and the dashboard reports what a result costs, charging failed runs to the successes they were paid for. Runs that report nothing are counted as unreported, never as failures.",
      "New agentcost analyze command estimates what an agent will cost before it has spent anything: it token-counts your prompt and skill files, projects a recorded local-mode test run to production volume, and flags looping steps, repeated calls, oversized prompts and duplicated context. It runs entirely on your machine and transmits nothing — use --fail-on high to block a deploy in CI.",
      "Optimizations now detect classification-shaped workloads: agents whose responses are always short and whose inputs repeat are doing work a smaller model, a trained classifier, or a lookup would do far more cheaply. Detected from token counts alone, without reading any prompt.",
      "Documented the full trace and outcome payloads on the Data & Privacy Architecture page, including that workflow, step, tool and label names are strings you write and are transmitted as written.",
      "Every workflow endpoint is documented in the API Reference, and none of this changes existing events: without a workflow() the SDK emits exactly what it did before.",
    ],
  },
  {
    version: "v1.10.0",
    date: "2026-08-04",
    summary:
      "Hosted-cloud positioning, instant onboarding, OpenAI & Anthropic spend import, and corrected integration snippets",
    changes: [
      "Clarified positioning across the site: AgentCost is a free hosted cloud (api.agentcost.tech + this dashboard), and the same MIT-licensed stack remains fully self-hostable — claims like 'your data never leaves your infrastructure' are now correctly scoped to the self-hosted option.",
      "Instant onboarding: signing up now auto-creates a project with an API key, so you can go from register to tracked calls without any manual setup.",
      "Added OpenAI 30-day spend import so new accounts see real historical spend immediately after connecting.",
      "Corrected every integration snippet on the site: API keys use the real sk_ prefix and init() examples include the required project_id (a UUID you copy from Settings).",
      "Fixed an analytics error on the Models page.",
      "Unified the public model count (3,500+) across the landing page, pricing page, FAQ, docs, and metadata — it previously varied between pages.",
      "Added a real favicon.ico (previously only an SVG icon was declared, so /favicon.ico returned 404).",
    ],
  },
  {
    version: "v1.9.0",
    date: "2026-06-28",
    summary:
      "Executive Reports with PDF/CSV export, a redesigned Pricing page, and reliability fixes",
    changes: [
      "Added Executive Reports — a new Reports page that pairs a one-glance executive summary (spend, calls, tokens, success rate, latency, projected run-rate, each with period-over-period deltas) with deep breakdowns: latency percentiles (p50/p95/p99), model cost concentration (Pareto), token efficiency, per-model error analysis, usage cadence (busiest day/hour), budget status, and an optimization-savings rollup.",
      "Reports run over standard ranges, month-to-date, or a fully custom start/end date window — deltas always compare against the immediately preceding window of equal length.",
      "Added a one-click PDF export that renders a purpose-built, letterheaded document (its own typography, KPI grid, tables, and inline SVG charts) instead of printing the dashboard — consistent output on every machine.",
      "Added CSV export of the raw breakdown tables (models, agents, errors, cadence) with a UTF-8 byte-order mark and CRLF line endings, so currency symbols and accented text open correctly in Excel.",
      "Backed the report with a new /v1/analytics/report endpoint and ReportService that compose the existing analytics, budget, and optimization services — no duplicated aggregation logic.",
      "Reports work end-to-end in the no-signup demo, generated entirely client-side from the same sample dataset as the rest of the demo.",
      "Redesigned the Pricing page: the header link now opens a dedicated page with an interactive savings estimator and an honest, single 'Free forever' open-source plan — replacing the old anchor jump to the metrics section.",
      "Added a Back-to-home link and a featured-post layout to the Blog index.",
      "Fixed the test suite's in-memory database setup (shared connection + commit-on-success) and aligned auth fixtures with the dual-auth model, restoring full green coverage; corrected the soft-delete test to reflect intentional grace-period reactivation.",
    ],
  },
  {
    version: "v1.8.0",
    date: "2026-06-18",
    summary:
      "Interactive no-signup demo, a redesigned analytics dashboard, and broader model coverage",
    changes: [
      "Added Live Demo mode — explore a fully populated workspace (sample data from a fictional AI-support company) with no signup. It runs entirely client-side, so the demo works even when the API is unavailable.",
      "Reachable from the landing hero, the navbar, and the sign-in page, the demo is read-only: any write action invites you to create a free account, and signups originating in the demo are attributed for conversion reporting.",
      "Added a Demo Funnel page to the admin control plane: sessions over time, entry sources, most-explored pages, signup click-through, and demo-to-account conversion rate.",
      "Redesigned the dashboard with hero metric cards (inline sparklines and period-over-period deltas) and a new operational snapshot: projected monthly spend at the current run rate, blended cost per 1K tokens, and failed-call/error-rate tracking.",
      "Added a new activity chart with a Spend / Calls / Tokens switcher and a period-average reference line, an interactive cost-by-model donut, and a ranked agent cost list with per-agent calls, success rate, and latency.",
      "Reworked the Agents and Models pages with provider tags, cost-share bars, call-volume-weighted success rates, and input/output token-split visualizations.",
      "Updated model coverage to reflect 2,900+ supported models, synced from LiteLLM's pricing database.",
      "Refined the visual language across the app — flat, single-color data fills replace cross-color gradient treatments for a cleaner, more professional look.",
      "Fixed a reliability issue on the registration page where an unreachable policy-versions endpoint surfaced a console error instead of silently falling back to the built-in defaults.",
    ],
  },
  {
    version: "v1.7.1",
    date: "2026-05-24",
    summary:
      "INR currency support, clearer Budget Guardrails UX, and stability fixes",
    changes: [
      "Added per-project currency selection for Budget Guardrails — USD and INR are supported, with live ECB-sourced FX rates fetched and cached for 6 hours via frankfurter.app.",
      "Budget evaluation now converts USD cost events into the project's chosen currency before comparing against thresholds and the hard-cap budget, so a ₹4,000 budget behaves natively in INR.",
      "Email and in-app budget alerts now render amounts with the project's currency symbol (₹ or $).",
      "Redesigned the Enforcement Mode dropdown with a dark-theme custom selector and clearer wording (Tracking only / Notify on thresholds / Block when budget is reached).",
      "Widened the threshold input so the helper text is no longer clipped.",
      "Fixed a TypeError on /v1/auth/me caused by legacy naive timestamps in last_active_at.",
      "Auto-migration now also adds events.cost_source and events.input_hash so analytics queries succeed on first deploy.",
      "Logout now clears the project-scoped API key from local storage to prevent a previous account's key from leaking into a new account session.",
      "Team page detects when a stored API key points to a project the current user can't access and offers a one-click recovery action.",
    ],
  },
  {
    version: "v1.7.0",
    date: "2026-05-24",
    summary:
      "Budget Guardrails: monthly caps, threshold alerts, and notifications",
    changes: [
      "Added per-project monthly budget configuration with enforcement modes: off, warn, and hard_cap.",
      "Added configurable alert thresholds (defaults: 50%, 80%, 100%) with strict 1–100% validation and automatic deduplication.",
      "Added deduplicated threshold crossing records via a new budget_threshold_alerts table — guaranteed at most one alert per project, per month, per threshold.",
      "Added in-app notification system: per-user notification feed with unread counts, severity levels (info / warning / critical), mark-read, and mark-all-read endpoints.",
      "Added budget alert email template — branded HTML email dispatched via Resend to project owners and admin members on every newly crossed threshold.",
      "Added a notification bell to the dashboard layout with a live unread badge that polls every 60 seconds.",
      "Added the Budget Guardrails settings card with month-to-date utilization, color-coded progress bar, and threshold chip editor.",
      "Hardened the ingestion endpoint: returns HTTP 429 when projected spend exceeds the budget in hard_cap mode, with a clear, actionable error message.",
      "Added 13 unit + integration tests covering threshold normalization, month-window math, year-rollover, evaluation across all enforcement modes, dedup, and owner/admin fan-out.",
    ],
  },
  {
    version: "v1.6.4",
    date: "2026-03-20",
    summary: "Branding and SEO coverage for multi-provider support",
    changes: [
      "Updated site metadata to explicitly include OpenAI and Anthropic alongside LangChain across title, description, Open Graph, and Twitter cards.",
      "Updated landing-page copy and SDK snippets to reflect multi-provider support.",
      "Standardized icon metadata (shortcut + apple touch icon) for consistent favicon rendering across browsers.",
    ],
  },
];
