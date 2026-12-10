/**
 * Framework integration pages: /integrations/[slug].
 *
 * Each answers "how do I track cost per agent/run in <framework>?" with code
 * that was run before it was written down:
 *
 * - openai-agents-sdk: openai-agents 0.27 with agentcost 0.4.2, Runner.run and
 *   Runner.run_streamed, agent and workflow attribution. Streamed runs need
 *   0.4.2 (earlier versions recorded them without usage).
 * - langgraph: langgraph 1.3 with langchain-openai 1.8; invoke, stream and
 *   astream(stream_mode="messages") each record one event, with step()
 *   attribution inside nodes. LangGraph.js via agentcostCallbacks(), covered by
 *   the agentcost-js test suite.
 * - vercel-ai-sdk: agentcostMiddleware(), covered by the agentcost-js test
 *   suite on ai 5, 6 and 7.
 *
 * CrewAI is deliberately absent: current CrewAI calls models through LiteLLM,
 * which the SDKs do not intercept. Do not add a page until that is true.
 */

export type IntegrationGuide = {
  slug: string;
  framework: string;
  language: "Python" | "TypeScript" | "Python and TypeScript";
  title: string;
  description: string;
  h1: string;
  intro: string[];
  install: string;
  code: { title: string; language: string; code: string }[];
  recorded: string[];
  notes: { title: string; body: string }[];
  faqs: { q: string; a: string }[];
  verifiedOn: string;
};

export const INTEGRATIONS_PATH = "/integrations";

export const integrationGuides: IntegrationGuide[] = [
  {
    slug: "openai-agents-sdk",
    framework: "OpenAI Agents SDK",
    language: "Python",
    title: "OpenAI Agents SDK Cost Tracking: Cost per Agent and Run",
    description:
      "Track what OpenAI Agents SDK agents cost per agent, run and model, including streamed runs, with two lines of Python. Live pricing, budgets and guardrails. Open source.",
    h1: "Track OpenAI Agents SDK costs per agent and run",
    intro: [
      "The OpenAI Agents SDK reports token usage on each run, but not what it cost, which agent spent it across runs, or how one agent's spend compares with the rest of your LLM bill.",
      "AgentCost records every model call the Agents SDK makes through the OpenAI client, streamed or not, prices it per model and attributes it to the agent and run you name. No changes to your agents, tools or handoffs.",
    ],
    install: "pip install \"agentcost>=0.4.2\" openai-agents",
    code: [
      {
        title: "agent.py",
        language: "python",
        code: `from agents import Agent, Runner
from agentcost import track_costs

track_costs.init(api_key="sk_your_project_api_key", project_id="your-project-id")

triage = Agent(name="Triage", instructions="Route the ticket.", model="gpt-5.5")

async def handle(ticket: str):
    # Every model call in this run is attributed to the agent and the run.
    with track_costs.agent("support-triage"), track_costs.workflow("ticket"):
        result = await Runner.run(triage, ticket)
    return result.final_output`,
      },
      {
        title: "Streamed runs work the same way",
        language: "python",
        code: `with track_costs.agent("support-triage"), track_costs.workflow("ticket"):
    run = Runner.run_streamed(triage, ticket)
    async for event in run.stream_events():
        ...`,
      },
    ],
    recorded: [
      "Model, input, output and cached tokens for every model call in the run",
      "Cost, priced from a catalog of 4,000+ models synced daily",
      "The agent and run (trace id) you set, so you can see cost per run and which runs loop",
      "Latency, success or failure, and the error for failed calls",
    ],
    notes: [
      {
        title: "Use agentcost 0.4.2 or later",
        body: "The Agents SDK streams through the OpenAI client's raw-response interface. Earlier versions of the SDK recorded streamed runs without their token usage; 0.4.2 records them in full.",
      },
      {
        title: "Handoffs",
        body: "Costs are attributed to the agent you name with track_costs.agent(). A run that hands off between Agents SDK agents is recorded under that name as one run; wrap separate Runner.run calls in different agent() blocks to split them.",
      },
      {
        title: "Other providers",
        body: "Calls are recorded when they go through the OpenAI Python client, including OpenAI-compatible gateways set with base_url. Models the Agents SDK reaches through LiteLLM are not intercepted.",
      },
    ],
    faqs: [
      {
        q: "How do I see what an OpenAI Agents SDK run cost?",
        a: "Initialise AgentCost and wrap the run in track_costs.workflow(). Every model call in the run shares one trace id, so AgentCost shows the run's total cost, call by call, and which runs cost the most.",
      },
      {
        q: "Does it track Runner.run_streamed?",
        a: "Yes, from agentcost 0.4.2. The call is recorded when the stream finishes, with the usage OpenAI reports on its final event.",
      },
      {
        q: "Can I stop an agent from overspending?",
        a: "Yes. Guardrails set in the dashboard can cap the cost and the number of tool calls per run, enforce a monthly budget and block models you have not allowed. The SDK checks them before each call, without a network round trip, and can warn, block or switch to a cheaper model.",
      },
      {
        q: "Does AgentCost see my prompts?",
        a: "No. It records token counts, model, timing and the names you set. Prompt text is hashed to detect repeated calls and is never sent.",
      },
    ],
    verifiedOn: "2026-12-11",
  },
  {
    slug: "langgraph",
    framework: "LangGraph",
    language: "Python and TypeScript",
    title: "LangGraph Cost Tracking: Cost per Graph Run, Node and Agent",
    description:
      "Track what LangGraph agents cost per graph run, node, agent and model, in Python or TypeScript, streamed or not. Live pricing, budgets and guardrails. Open source.",
    h1: "Track LangGraph costs per run, node and agent",
    intro: [
      "A LangGraph agent's cost is decided by its loops: how many times the graph goes round, which nodes call a model, and how much context each call re-sends. A provider bill shows none of that.",
      "AgentCost records every chat model call your graph makes, prices it per model, and attributes it to the run, the node and the agent. One graph run becomes one trace you can read call by call.",
    ],
    install: "pip install agentcost langgraph langchain-openai",
    code: [
      {
        title: "Python: graph.py",
        language: "python",
        code: `from agentcost import track_costs
from langchain_openai import ChatOpenAI

track_costs.init(api_key="sk_your_project_api_key", project_id="your-project-id")
llm = ChatOpenAI(model="gpt-5.5")

def research(state):
    with track_costs.step("research"):      # cost per node
        return {"notes": llm.invoke(state["question"]).content}

graph = build_graph()                        # your StateGraph, compiled

with track_costs.agent("research-agent"), track_costs.workflow("report"):
    graph.invoke({"question": "..."})        # one run = one trace`,
      },
      {
        title: "TypeScript: LangGraph.js",
        language: "ts",
        code: `import * as agentcost from "@agentcost/sdk";
import { ChatOpenAI } from "@langchain/openai";

agentcost.init(); // AGENTCOST_API_KEY and AGENTCOST_PROJECT_ID from the environment

const model = new ChatOpenAI({ model: "gpt-5.5", callbacks: [agentcost.agentcostCallbacks()] });

await agentcost.agent("research-agent", () =>
  agentcost.workflow("report", () => graph.invoke({ question: "..." })),
);`,
      },
    ],
    recorded: [
      "One event per chat model call, whether the graph runs with invoke, stream or astream",
      "Model, input, output and cached tokens, priced per model",
      "The run (trace id), the agent and the node or step you name",
      "Latency, success or failure, and the error for failed calls",
    ],
    notes: [
      {
        title: "Streaming is counted once",
        body: "graph.stream() and astream() with stream_mode=\"messages\" record one event per model call with the provider's usage, the same as invoke().",
      },
      {
        title: "Any LangChain chat model",
        body: "Tracking works at the LangChain layer, so it covers OpenAI, Anthropic, Google and any other chat model the graph uses. In TypeScript, don't also instrument the provider client LangChain uses internally, or calls are counted twice.",
      },
      {
        title: "Finding loops",
        body: "Because every call in a run shares one trace id, a graph that goes round more often than it should shows up as a run with an unusual number of calls and cost. Per-run limits can stop it.",
      },
    ],
    faqs: [
      {
        q: "How do I track the cost of a LangGraph run?",
        a: "Initialise AgentCost and wrap graph.invoke() in track_costs.workflow() (agentcost.workflow() in TypeScript). Every model call in that run shares one trace id, so you see the run's total, call by call.",
      },
      {
        q: "Can I see cost per node?",
        a: "Yes. Wrap the node's model call in track_costs.step(\"node-name\") and each call records the step, so cost breaks down by node.",
      },
      {
        q: "Does it work with LangGraph streaming?",
        a: "Yes. stream() and astream() record each model call once, with the usage the provider reports.",
      },
      {
        q: "Does it work with LangGraph.js?",
        a: "Yes. Pass agentcostCallbacks() to the chat model (or per call) and wrap runs in agentcost.workflow(). Tested with @langchain/core 0.3 and 1.4.",
      },
    ],
    verifiedOn: "2026-12-11",
  },
  {
    slug: "vercel-ai-sdk",
    framework: "Vercel AI SDK",
    language: "TypeScript",
    title: "Vercel AI SDK Cost Tracking: Cost per Agent, Step and Model",
    description:
      "Track what Vercel AI SDK calls cost per agent, run, tool step and model with one middleware, for any provider. Works with generateText, streamText and embeddings. Open source.",
    h1: "Track Vercel AI SDK costs per agent, step and model",
    intro: [
      "The Vercel AI SDK makes it easy to switch providers and add tool steps, which also makes cost hard to follow: one generateText() call with tools can be several billed model requests, on any provider.",
      "AgentCost adds one middleware to the model. Every request the AI SDK makes, including each tool step, is recorded with its tokens, priced per model and attributed to the agent and run you name.",
    ],
    install: "npm install @agentcost/sdk ai",
    code: [
      {
        title: "route.ts",
        language: "ts",
        code: `import * as agentcost from "@agentcost/sdk";
import { wrapLanguageModel, generateText } from "ai";
import { openai } from "@ai-sdk/openai";

agentcost.init(); // AGENTCOST_API_KEY and AGENTCOST_PROJECT_ID from the environment

const model = wrapLanguageModel({
  model: openai("gpt-5.5"),
  middleware: agentcost.agentcostMiddleware(),
});

const { text } = await agentcost.agent("support-bot", () =>
  agentcost.workflow("reply", () => generateText({ model, prompt: "..." })),
);`,
      },
      {
        title: "Serverless: flush before the function ends",
        language: "ts",
        code: `await agentcost.flush(); // or ctx.waitUntil(agentcost.flush())`,
      },
    ],
    recorded: [
      "One event per model request, so a generateText() with tool steps records each step",
      "Model, input, output and cached tokens, priced per model, for any AI SDK provider",
      "The agent and run (trace id) you set",
      "Embeddings too, with agentcostEmbeddingMiddleware() (AI SDK 6+)",
    ],
    notes: [
      {
        title: "Any provider",
        body: "The middleware sits on the AI SDK's model interface, so it works the same for OpenAI, Anthropic, Google and every other AI SDK provider. Tested with AI SDK 5, 6 and 7.",
      },
      {
        title: "Server-side only",
        body: "Run it where your provider keys are: route handlers, server actions, Vercel Functions. Node.js 18 and later; edge runtimes that provide node:async_hooks are expected to work but are not tested yet.",
      },
      {
        title: "Concurrent requests stay separate",
        body: "Attribution uses AsyncLocalStorage, so concurrent requests never share an agent or run, and a stream is attributed to where it was created.",
      },
    ],
    faqs: [
      {
        q: "How do I track Vercel AI SDK costs?",
        a: "Wrap the model with wrapLanguageModel({ model, middleware: agentcostMiddleware() }). Every request it makes is recorded and priced; wrap calls in agentcost.agent() and agentcost.workflow() to see cost per agent and run.",
      },
      {
        q: "Does it count each tool step?",
        a: "Yes. Each model request is one event, so a generateText() or streamText() with several tool steps records one event per step.",
      },
      {
        q: "Does it work with streamText?",
        a: "Yes. A streamed request is recorded when the stream finishes, with the usage the provider reports.",
      },
      {
        q: "Does it work on Vercel Functions?",
        a: "Yes, on the Node.js runtime. Call agentcost.flush() (or ctx.waitUntil(agentcost.flush())) before the function returns so the last events are sent.",
      },
    ],
    verifiedOn: "2026-12-11",
  },
];

export function getIntegrationGuide(slug: string): IntegrationGuide | undefined {
  return integrationGuides.find((g) => g.slug === slug);
}
