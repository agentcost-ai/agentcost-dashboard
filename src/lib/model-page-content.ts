/**
 * The words and numbers on a /models/[slug] page, built once so the HTML page,
 * its markdown variant and the tests cannot drift apart.
 *
 * Every sentence is derived from catalogue data. Nothing here may state a fact
 * the catalogue does not hold (benchmarks, context windows, release dates):
 * a page that guesses is worse for us than no page.
 */

import { SCENARIOS, formatUsd, monthlyCost, runCost } from "@/lib/agent-cost";
import {
  type Listing,
  type ModelPage,
  perMillion,
  priceSpread,
  similarModels,
} from "@/lib/model-pages";

export const MODELS_PATH = "/llm-pricing";
export const RUNS_PER_DAY = 1000;

export type ScenarioCost = {
  id: string;
  name: string;
  description: string;
  perRun: number;
  perRunCached: number | null;
  monthly: number;
};

export type ModelPageContent = {
  path: string;
  title: string;
  description: string;
  h1: string;
  summary: string;
  caching: string;
  retirement: string | null;
  /** Includes other providers' retirement dates for their own deployments. */
  hosts: string | null;
  scenarios: ScenarioCost[];
  faqs: { q: string; a: string }[];
  similar: ModelPage[];
};

export function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function rates(listing: Listing) {
  const { model_name, provider, input, output, cached_input } = listing.entry;
  return { model_name, provider, input, output, cached_input };
}

function cachingSentence(page: ModelPage): string {
  const { input, cached_input, cache_write } = page.primary.entry;
  const seller = page.primary.label;
  if (cached_input == null || cached_input >= input) {
    return `${seller} lists no discounted cached-input rate for ${page.name}, so repeated context (system prompts, tool definitions, earlier turns) bills at the full ${perMillion(input)} per million input tokens.`;
  }
  const saving = Math.round((1 - cached_input / input) * 100);
  const write =
    cache_write != null && cache_write > input
      ? ` Writing to the cache costs ${perMillion(cache_write)} per million tokens, ${Math.round((cache_write / input - 1) * 100)}% above the normal input rate, so caching pays off once a prefix is read back more than once or twice.`
      : "";
  return `Cached input costs ${perMillion(cached_input)} per million tokens on ${seller}, ${saving}% less than fresh input. For agents, which re-send the same system prompt and tool definitions on every step, this is usually the largest single saving available.${write}`;
}

function hostsSentence(page: ModelPage): string | null {
  if (page.listings.length < 2) return null;
  const cheapest = page.listings[0];
  const dearest = page.listings[page.listings.length - 1];
  const spread = priceSpread(page);
  const count = `${page.listings.length} providers in the AgentCost catalog sell ${page.name}`;
  if (spread < 1.05) {
    return `${count}, and all of them charge the same list price, so choose on region, rate limits and the billing account you already have.`;
  }
  return `${count}. The cheapest is ${cheapest.label} at ${perMillion(cheapest.entry.input)} input and ${perMillion(cheapest.entry.output)} output per million tokens; the most expensive, ${dearest.label}, costs ${spread.toFixed(1)} times as much for the same token mix. Providers can differ in context length, speed and quantization, so check that a cheaper listing serves the version you need.`;
}

export function modelPageContent(page: ModelPage, allPages: ModelPage[], today: string): ModelPageContent {
  const p = page.primary.entry;
  const seller = page.primary.label;
  const path = `${MODELS_PATH}/${page.slug}`;

  const scenarios: ScenarioCost[] = SCENARIOS.map((s) => {
    const perRun = runCost(s.workload, rates(page.primary)).total;
    const cachedRate = p.cached_input != null && p.cached_input < p.input;
    return {
      id: s.id,
      name: s.name,
      description: s.description,
      perRun,
      perRunCached: cachedRate ? runCost({ ...s.workload, cachePrefix: true }, rates(page.primary)).total : null,
      monthly: monthlyCost(perRun, RUNS_PER_DAY),
    };
  });
  const research = scenarios.find((s) => s.id === "research") ?? scenarios[0];

  const retirement = page.retiresOn
    ? page.retiresOn <= today
      ? `${page.name} was retired on ${formatDate(page.retiresOn)}. Calls to it fail or are redirected, so move to a current model; the models below cost about the same.`
      : `${seller} has announced that ${page.name} retires on ${formatDate(page.retiresOn)}. Code that still calls it will start failing after that date.`
    : null;
  const hostRetirements = page.providerRetirements.length
    ? `${page.providerRetirements.map((r) => `${r.label} lists a retirement date of ${formatDate(r.date)}`).join("; ")} for its own ${page.name} deployment${page.providerRetirements.length > 1 ? "s" : ""}${page.retiresOn ? "" : `; ${seller} lists none`}.`
    : null;

  const summary = `${page.name} costs ${perMillion(p.input)} per million input tokens and ${perMillion(p.output)} per million output tokens on ${seller}${p.cached_input != null && p.cached_input < p.input ? `, with cached input at ${perMillion(p.cached_input)}` : ""}. A 10-step research agent costs about ${formatUsd(research.perRun)} per run on it, or ${formatUsd(research.monthly)} a month at ${RUNS_PER_DAY.toLocaleString("en-US")} runs a day.`;

  const similar = similarModels(allPages, page, 6);

  const faqs: { q: string; a: string }[] = [
    {
      q: `How much does ${page.name} cost per million tokens?`,
      a: `${perMillion(p.input)} per million input tokens and ${perMillion(p.output)} per million output tokens on ${seller}${p.cached_input != null && p.cached_input < p.input ? `, and ${perMillion(p.cached_input)} per million cached input tokens` : ""}. Output tokens cost ${(p.output / p.input).toFixed(1)} times as much as input tokens.`,
    },
    {
      q: `How much does an AI agent cost on ${page.name}?`,
      a: `About ${scenarios.map((s) => `${formatUsd(s.perRun)} per run for a ${s.name.toLowerCase()}`).join(", ")}, using the workloads described on this page. Agents cost more than single calls because every step re-sends the growing context as input.`,
    },
    {
      q: `Does ${page.name} support prompt caching?`,
      a: cachingSentence(page),
    },
  ];
  const hosts = [hostsSentence(page), hostRetirements].filter(Boolean).join(" ") || null;
  if (hosts) {
    faqs.push({ q: `Where is ${page.name} cheapest?`, a: hosts });
  }
  if (retirement) {
    faqs.push({ q: `When is ${page.name} being retired?`, a: retirement });
  }

  const title = `${page.name} Pricing: API Cost per Token and per Agent Run`;
  const description = `${page.name} API pricing: ${perMillion(p.input)} input and ${perMillion(p.output)} output per million tokens${p.cached_input != null && p.cached_input < p.input ? `, ${perMillion(p.cached_input)} cached` : ""}. ${page.listings.length > 1 ? `Prices across ${page.listings.length} providers, ` : ""}cost per agent run${page.retiresOn ? ", retirement date" : ""}. Updated daily.`;

  return {
    path,
    title,
    description,
    h1: `${page.name} pricing`,
    summary,
    caching: cachingSentence(page),
    retirement,
    hosts,
    scenarios,
    faqs,
    similar,
  };
}

/** The markdown variant served to AI tools that ask for text/markdown. */
export function modelPageMarkdown(page: ModelPage, content: ModelPageContent, siteUrl: string): string {
  const lines: string[] = [
    `# ${content.title}`,
    "",
    `> ${content.description}`,
    "",
    `Canonical HTML: ${siteUrl}${content.path}`,
    "",
    content.summary,
    "",
  ];
  if (content.retirement) lines.push(`**Retirement:** ${content.retirement}`, "");
  lines.push(
    "## Prices by provider (USD per million tokens)",
    "",
    "| Provider | Model ID | Input | Output | Cached input |",
    "|---|---|---|---|---|",
    ...page.listings.map(
      (l) =>
        `| ${l.label} | \`${l.entry.model_name}\` | ${perMillion(l.entry.input)} | ${perMillion(l.entry.output)} | ${l.entry.cached_input != null ? perMillion(l.entry.cached_input) : "none listed"} |`,
    ),
    "",
  );
  if (content.hosts) lines.push(content.hosts, "");
  lines.push(
    "## Prompt caching",
    "",
    content.caching,
    "",
    `## What an agent run costs on ${page.name}`,
    "",
    "| Workload | Per run | Per run, prompt cached | Per month at 1,000 runs/day |",
    "|---|---|---|---|",
    ...content.scenarios.map(
      (s) =>
        `| ${s.name}: ${s.description} | ${formatUsd(s.perRun)} | ${s.perRunCached != null ? formatUsd(s.perRunCached) : "n/a"} | ${formatUsd(s.monthly)} |`,
    ),
    "",
    `Try other workloads: ${siteUrl}/ai-agent-cost-calculator`,
    "",
    "## Frequently asked questions",
    "",
    ...content.faqs.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## Models at a similar price",
    "",
    ...content.similar.map(
      (m) => `- [${m.name}](${siteUrl}${MODELS_PATH}/${m.slug}): ${perMillion(m.primary.entry.input)} input, ${perMillion(m.primary.entry.output)} output per million tokens`,
    ),
    "",
    page.primary.entry.model_name.includes("/")
      ? "Prices come from the AgentCost model catalog, synced daily from provider price lists."
      : `Prices come from the AgentCost model catalog, synced daily from provider price lists. Live JSON for this model: ${siteUrl}/api/v1/pricing/${page.primary.entry.model_name}`,
    "",
  );
  return lines.join("\n");
}
