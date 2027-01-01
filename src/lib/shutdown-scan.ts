/**
 * The research behind /gpt-4o-shutdown.
 *
 * Method, so it can be repeated: on 2026-12-28, take the 100 most-starred
 * GitHub repositories tagged ai-agents, llm, agents or rag, written mainly in
 * Python, TypeScript or JavaScript and pushed to since October. Read every
 * source and config file on the default branch. Search for the exact model names
 * OpenAI shuts down on 2027-01-14. One repository would not download.
 *
 * `defaults` lists only projects where the code was then read by hand and calls
 * OpenAI with one of those models unless the user picks another. Mentions in
 * price lists, token counting, docstrings, examples and tests do not qualify,
 * and neither do Azure defaults: Azure keeps these models until April. A
 * default that is only declared does not either: each one was followed to the
 * call that uses it. LibreChat (a last resort for imported chats) and Novu (its
 * use is not in the public code) were left out for that reason.
 *
 * Every entry links to a fixed commit. Before publishing changes here, re-check
 * the project: several had a fix in review when this was written.
 */

export const SCAN = {
  date: "2026-12-28",
  attempted: 100,
  scanned: 99,
  files: 479_888,
  /** Name one of the models anywhere, tests and docs included. */
  mention: 74,
  /** Name one outside tests, docs and examples. */
  inCode: 66,
} as const;

export type DefaultUse = {
  repo: string;
  model: string;
  /** What stops working, in the project's own terms. */
  where: string;
  sha: string;
  path: string;
  line: number;
  /** An issue or pull request already open on it when the scan ran. */
  tracked?: number;
};

export const defaults: DefaultUse[] = [
  { repo: "affaan-m/ECC", model: "gpt-4o-mini", where: "Default model of its OpenAI provider", sha: "1ac9ecb1785281ed310d049b8561e09f8df6888e", path: "src/llm/providers/openai.py", line: 59 },
  { repo: "firecrawl/firecrawl", model: "gpt-4o-mini", where: "JSON extraction and the prompt-injection guard", sha: "dc89231329ee47833ef13ef96e6f4bf87066a900", path: "apps/api/src/scraper/scrapeURL/lib/promptInjectionGuard.ts", line: 17, tracked: 6273 },
  { repo: "Graphify-Labs/graphify", model: "gpt-4.1-mini", where: "Default model of its OpenAI backend", sha: "1ecd1cd3829bd02332ef0f11e3ea66ded9602560", path: "graphify/llm.py", line: 198, tracked: 5903 },
  { repo: "langflow-ai/langflow", model: "gpt-4o", where: "Assistant flows, when no model is chosen", sha: "25c7159367cea9af589d15b446d375792d9b4de5", path: "src/backend/base/langflow/agentic/flows/flow_builder_assistant.py", line: 598, tracked: 17244 },
  { repo: "BerriAI/litellm", model: "gpt-4o-mini", where: "Competitor discovery in policy templates", sha: "fbf26ba182a1c1ab6a44e5b3b59b707a4766c1e4", path: "litellm/constants.py", line: 2438 },
  { repo: "crewAIInc/crewAI", model: "gpt-4o", where: "Default of its OpenAI class", sha: "7122963e4f05905a6c9581f8669830f362b4c5a6", path: "lib/crewai/src/crewai/llms/providers/openai/completion.py", line: 386 },
  { repo: "pathwaycom/serviette", model: "gpt-4o-mini", where: "Default chat model", sha: "53c6382ba8587b232cd9f3be5f316141b136b700", path: "serviette/server/llm.py", line: 117, tracked: 142 },
  { repo: "run-llama/llama_index", model: "gpt-4o-mini", where: "Default of the OpenAI Responses class", sha: "84453fa82764fb8053e4ab9e32d68be486f1230d", path: "llama-index-integrations/llms/llama-index-llms-openai/llama_index/llms/openai/responses.py", line: 105, tracked: 24786 },
  { repo: "agno-agi/agno", model: "gpt-4o", where: "Memory manager, when no model is given", sha: "394164cda7aa76a6bca1325cc4a320b2c17db460", path: "libs/agno/agno/memory/manager.py", line: 122, tracked: 11756 },
  { repo: "HKUDS/LightRAG", model: "gpt-4o-mini", where: "The gpt_4o_complete helper functions", sha: "df498b73c5f8717f5ec8dcc4adbc1c680a918d17", path: "lightrag/llm/openai.py", line: 1252, tracked: 5527 },
  { repo: "virgiliojr94/book-to-skill", model: "gpt-4o-mini", where: "Chat in OpenAI mode", sha: "263b0dfa0409ebd077659d126eb2e7769aa338c5", path: "ui/backend/providers.py", line: 149 },
  { repo: "agentscope-ai/QwenPaw", model: "gpt-4o-mini", where: "Its data app, when no model is set", sha: "6528d6f3dd961c2e4090871b9ae4bfb514c8087d", path: "plugins/apps/qwenpaw-data/backend/config.py", line: 315 },
  { repo: "microsoft/graphrag", model: "gpt-4.1", where: "Default completion model in new projects", sha: "9f837908c0cac04e3673f52db5f64800ac1cadb9", path: "packages/graphrag/graphrag/config/defaults.py", line: 33, tracked: 2633 },
  { repo: "topoteretes/cognee", model: "gpt-4o", where: "Fixed model of its responses endpoint", sha: "1556082b388c8d6a7991a6ca4e4970074716168a", path: "cognee/api/v1/responses/routers/get_responses_router.py", line: 59, tracked: 6792 },
];

export const codeUrl = (d: DefaultUse) =>
  `https://github.com/${d.repo}/blob/${d.sha}/${d.path.split("/").map(encodeURIComponent).join("/")}#L${d.line}`;

export const issueUrl = (d: DefaultUse) => `https://github.com/${d.repo}/issues/${d.tracked}`;
