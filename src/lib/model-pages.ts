/**
 * Per-model pricing pages (/llm-pricing/[slug]), built from the live catalogue.
 */

import type { ModelPricing } from "@/lib/catalog";
import { CALCULATOR_PROVIDERS, FEATURED_MODELS } from "@/lib/agent-cost";

/** One place a model is sold, represented by its most canonical catalogue entry. */
export type Listing = {
  provider: string;
  label: string;
  entry: ModelPricing;
};

export type ModelPage = {
  slug: string;
  name: string;
  maker: string;
  /** The maker's own listing, when the maker sells the model directly. */
  direct: Listing | null;
  /** Every provider selling it, cheapest first (input + output per token). */
  listings: Listing[];
  /** The listing the page leads with: the maker's own, else the cheapest. */
  primary: Listing;
  openWeight: boolean;
  /** The lead seller's announced retirement date, if any. */
  retiresOn: string | null;
  /** Retirement dates other providers list for their own deployments. */
  providerRetirements: { label: string; date: string }[];
  /** True when every listing is past its retirement date. */
  retired: boolean;
  /** Latest price change across the listings (YYYY-MM-DD), for sitemap lastmod. */
  updatedOn: string | null;
};

const SNAPSHOT_SUFFIX = /-(\d{8}|\d{4}-\d{2}-\d{2}|\d{4})$/;
const REGION_PREFIX = /^(us|eu|apac|global|jp|au|us-gov|ca|uk)\./;
const VENDOR_PREFIX =
  /^(anthropic|meta|mistral|amazon|deepseek|qwen|openai|google|cohere|ai21|moonshotai|moonshot|minimax|zai|writer|nvidia|x-ai|xai)\./;
// "@20260101" (Vertex), "-v1:0" and ":0" (Bedrock). A bare "-v3" is part of
// the name ("deepseek-v3"), so it is never stripped.
const ENDPOINT_SUFFIX = /(@[\w.-]+|-v\d+:\d+|:\d+)$/;

/** Names nobody searches for: betas, aliases, non-chat variants. */
const NOISE =
  /(beta|experimental|latest|tts|robotics|search|audio|cyber|customtools|-gv2|reasoning|vibe|fim|mamba|^chat-|embedding|image|realtime|transcribe|moderation|-exp)/;

/** Open-weight families worth a page when several hosts sell them. */
const OPEN_WEIGHT =
  /^(deepseek|llama|qwen|kimi|glm|minimax|gemma|gpt-oss|mistral-nemo|step)/;

/** Places that are not really "buying the model per token". */
const EXCLUDED_PROVIDERS = new Set(["github_copilot"]);

const MIN_PROVIDERS_FIRST_PARTY = 2;
const MIN_PROVIDERS_OPEN_WEIGHT = 4;

/**
 * The key that identifies one model across every provider's naming:
 * "anthropic.claude-sonnet-5-5-v1:0", "vertex_ai/claude-sonnet-5-5@20260101"
 * and "claude-sonnet-5-5" are the same model. Also the URL slug.
 */
export function familyKey(name: string): string {
  let key = (name.split("/").pop() ?? name).toLowerCase();
  key = key.replace(REGION_PREFIX, "").replace(VENDOR_PREFIX, "");
  key = key.replace(ENDPOINT_SUFFIX, "").replace(SNAPSHOT_SUFFIX, "");
  return key.replace(/[._]/g, "-");
}

const PROVIDER_LABELS: Record<string, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  xai: "xAI",
  deepseek: "DeepSeek",
  mistral: "Mistral",
  aws: "AWS Bedrock",
  azure: "Azure",
  openrouter: "OpenRouter",
  together: "Together AI",
  fireworks: "Fireworks AI",
  deepinfra: "DeepInfra",
  groq: "Groq",
  cerebras: "Cerebras",
  sambanova: "SambaNova",
  novita: "Novita AI",
  nebius: "Nebius",
  hyperbolic: "Hyperbolic",
  lambda: "Lambda",
  oracle: "Oracle Cloud",
  cloudflare: "Cloudflare Workers AI",
  databricks: "Databricks",
  snowflake: "Snowflake",
  ovhcloud: "OVHcloud",
  nscale: "Nscale",
  baseten: "Baseten",
  dashscope: "Alibaba Cloud",
  moonshot: "Moonshot AI",
  zai: "Z.ai",
  minimax: "MiniMax",
  wandb: "Weights & Biases",
  gmi: "GMI Cloud",
  vercel_ai_gateway: "Vercel AI Gateway",
};

export function providerLabel(provider: string, modelName: string): string {
  if (provider === "google" && modelName.startsWith("vertex_ai/")) return "Google Vertex AI";
  if (provider === "azure" && modelName.startsWith("azure_ai/")) return "Azure AI Foundry";
  const known = PROVIDER_LABELS[provider];
  if (known) return known;
  return provider
    .split(/[_-]/)
    .map((w) => (w.length <= 3 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

const MAKERS: [RegExp, string][] = [
  [/^claude/, "Anthropic"],
  [/^(gpt|o\d|chatgpt)/, "OpenAI"],
  [/^(gemini|gemma)/, "Google"],
  [/^grok/, "xAI"],
  [/^deepseek/, "DeepSeek"],
  [/^(mistral|ministral|codestral|magistral|devstral)/, "Mistral"],
  [/^llama/, "Meta"],
  [/^qwen/, "Alibaba (Qwen)"],
  [/^kimi/, "Moonshot AI"],
  [/^(glm|zai)/, "Z.ai"],
  [/^minimax/, "MiniMax"],
  [/^step/, "StepFun"],
];

function makerOf(key: string): string {
  return MAKERS.find(([re]) => re.test(key))?.[1] ?? "its developer";
}

/** The maker's own catalogue provider, when it sells the model directly. */
const MAKER_PROVIDER: Record<string, string> = {
  Anthropic: "anthropic",
  OpenAI: "openai",
  Google: "google",
  xAI: "xai",
  DeepSeek: "deepseek",
  Mistral: "mistral",
};

const UPPER_WORDS = new Set(["oss", "it", "vl", "fp8", "r1", "v3", "v4"]);

/**
 * "claude-sonnet-5-5" → "Claude Sonnet 5.5", "gpt-5.4-mini" → "GPT-5.4 mini",
 * "gemini-3.5-flash-lite" → "Gemini 3.5 Flash Lite", "llama-3-3-70b-instruct"
 * → "Llama 3.3 70B Instruct". Built from the maker's own name where possible,
 * which keeps its dots ("gpt-5.5"), falling back to the family key.
 */
export function displayName(name: string): string {
  const base = (name.split("/").pop() ?? name)
    .replace(REGION_PREFIX, "")
    .replace(VENDOR_PREFIX, "")
    .replace(ENDPOINT_SUFFIX, "")
    .replace(SNAPSHOT_SUFFIX, "");
  const lower = base.toLowerCase();

  if (/^o\d/.test(lower)) return lower;
  if (lower.startsWith("gpt-oss")) return lower;

  const tokens = lower.split(/[-_]/).filter(Boolean);
  // Join runs of bare numbers into a version: ["5", "5"] → "5.5".
  const merged: string[] = [];
  for (const t of tokens) {
    const prev = merged[merged.length - 1];
    // Also after a name ending in a version: "qwen3" + "5" → "qwen3.5", "k2" + "6" → "k2.6".
    if (/^\d+$/.test(t) && prev !== undefined && /\d$/.test(prev) && !/\d[a-z]$/.test(prev) && !/^\d+[bkm]$/.test(prev)) {
      merged[merged.length - 1] = `${prev}.${t}`;
    } else {
      merged.push(t);
    }
  }

  const word = (t: string): string => {
    if (/^\d+(\.\d+)*$/.test(t)) return t;
    if (/^\d+(\.\d+)?[bkm]$/.test(t)) return t.toUpperCase();
    if (/^a\d+b$/.test(t) || /^\d+e$/.test(t)) return t.toUpperCase();
    if (UPPER_WORDS.has(t)) return t.toUpperCase();
    if (t === "mini" || t === "nano") return t;
    if (t === "deepseek") return "DeepSeek";
    if (t === "minimax") return "MiniMax";
    if (t === "glm") return "GLM";
    if (/^k\d/.test(t) || /^m\d/.test(t)) return t.toUpperCase();
    if (/^qwen\d/.test(t)) return `Qwen${t.slice(4)}`;
    return t[0].toUpperCase() + t.slice(1);
  };

  if (merged[0] === "gpt" && merged.length > 1) {
    return [`GPT-${merged[1]}`, ...merged.slice(2).map(word)].join(" ");
  }
  return merged.map(word).join(" ");
}

function isRetired(entry: ModelPricing, today: string): boolean {
  return entry.deprecation_date != null && entry.deprecation_date <= today;
}

function blended(entry: ModelPricing): number {
  return entry.input + entry.output;
}

/**
 * How canonical a catalogue entry is for its provider: the plain alias beats a
 * regional endpoint, a dated snapshot or a nested path. Lower is better.
 */
function canonicalScore(name: string): number {
  const last = name.split("/").pop() ?? name;
  let score = (name.match(/\//g) ?? []).length;
  if (REGION_PREFIX.test(last) || /us-gov|eu\/|us\//.test(name)) score += 3;
  if (SNAPSHOT_SUFFIX.test(last) || ENDPOINT_SUFFIX.test(last)) score += 1;
  return score;
}

function isPricedChat(entry: ModelPricing): boolean {
  return entry.mode === "chat" && entry.input > 0 && !EXCLUDED_PROVIDERS.has(entry.provider);
}

/** One listing per provider, its most canonical entry, cheapest first. */
function listingsFor(entries: ModelPricing[]): Listing[] {
  const byProvider = new Map<string, ModelPricing>();
  for (const entry of entries) {
    const current = byProvider.get(entry.provider);
    if (
      !current ||
      canonicalScore(entry.model_name) < canonicalScore(current.model_name) ||
      (canonicalScore(entry.model_name) === canonicalScore(current.model_name) &&
        blended(entry) < blended(current))
    ) {
      byProvider.set(entry.provider, entry);
    }
  }
  return [...byProvider.values()]
    .map((entry) => ({
      provider: entry.provider,
      label: providerLabel(entry.provider, entry.model_name),
      entry,
    }))
    .sort((a, b) => blended(a.entry) - blended(b.entry) || a.label.localeCompare(b.label));
}

function buildPage(key: string, entries: ModelPricing[], today: string, openWeight: boolean): ModelPage | null {
  const active = entries.filter((e) => !isRetired(e, today));
  const retired = active.length === 0;
  const listings = listingsFor(retired ? entries : active);
  if (listings.length === 0) return null;

  const maker = makerOf(key);
  const makerProvider = MAKER_PROVIDER[maker];
  const direct = listings.find((l) => l.provider === makerProvider) ?? null;
  const primary = direct ?? listings[0];

  const nameSource =
    direct?.entry.model_name ??
    // Prefer a name that keeps the maker's casing and dots ("Llama-3.3-70B-Instruct").
    [...listings]
      .map((l) => l.entry.model_name)
      .sort((a, b) => canonicalScore(a) - canonicalScore(b) || a.length - b.length)[0];

  const updates = listings
    .map((l) => l.entry.updated_at?.slice(0, 10))
    .filter((d): d is string => d != null && /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();

  return {
    slug: key,
    name: displayName(nameSource),
    maker,
    direct,
    listings,
    primary,
    openWeight,
    retiresOn: primary.entry.deprecation_date,
    // A host retiring its deployment is not the model retiring: report it as theirs.
    providerRetirements: listings
      .filter((l) => l !== primary && l.entry.deprecation_date != null)
      .map((l) => ({ label: l.label, date: l.entry.deprecation_date as string }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    retired,
    updatedOn: updates.at(-1) ?? null,
  };
}

function groupByFamily(catalog: ModelPricing[]): Map<string, ModelPricing[]> {
  const families = new Map<string, ModelPricing[]>();
  for (const entry of catalog) {
    if (!isPricedChat(entry)) continue;
    const key = familyKey(entry.model_name);
    const list = families.get(key);
    if (list) list.push(entry);
    else families.set(key, [entry]);
  }
  return families;
}

/** The models that get a page, in display order (maker, then name). */
export function modelPages(catalog: ModelPricing[], today: string): ModelPage[] {
  const families = groupByFamily(catalog);
  const featured = new Set(FEATURED_MODELS.map(familyKey));
  const pages = new Map<string, ModelPage>();

  // First-party models: the maker sells them directly under a plain name.
  for (const entry of catalog) {
    if (
      !CALCULATOR_PROVIDERS.includes(entry.provider) ||
      !isPricedChat(entry) ||
      entry.model_name.includes("/") ||
      SNAPSHOT_SUFFIX.test(entry.model_name) ||
      NOISE.test(entry.model_name) ||
      isRetired(entry, today)
    ) {
      continue;
    }
    const key = familyKey(entry.model_name);
    if (pages.has(key)) continue;
    const page = buildPage(key, families.get(key) ?? [], today, false);
    if (!page || page.retired) continue;
    if (page.listings.length >= MIN_PROVIDERS_FIRST_PARTY || featured.has(key)) {
      pages.set(key, page);
    }
  }

  // Open-weight models: worth a page when enough hosts compete on price.
  for (const [key, entries] of families) {
    if (pages.has(key) || !OPEN_WEIGHT.test(key) || NOISE.test(key)) continue;
    const page = buildPage(key, entries, today, true);
    if (page && !page.retired && page.listings.length >= MIN_PROVIDERS_OPEN_WEIGHT) {
      pages.set(key, page);
    }
  }

  return [...pages.values()].sort(
    (a, b) => a.maker.localeCompare(b.maker) || a.name.localeCompare(b.name, "en", { numeric: true }),
  );
}

/**
 * The page for one slug. A model that had a page and has since been retired
 * keeps it (with the retirement stated) instead of turning into a 404, so
 * links and rankings it earned are not thrown away.
 */
export function findModelPage(catalog: ModelPricing[], slug: string, today: string): ModelPage | null {
  const selected = modelPages(catalog, today).find((p) => p.slug === slug);
  if (selected) return selected;
  const entries = groupByFamily(catalog).get(slug);
  if (!entries) return null;
  const page = buildPage(slug, entries, today, OPEN_WEIGHT.test(slug));
  return page?.retired && page.direct ? page : null;
}

/** Models closest in price to this one, for "compare with" links. */
export function similarModels(pages: ModelPage[], page: ModelPage, count: number): ModelPage[] {
  const target = Math.log(blended(page.primary.entry));
  return pages
    .filter((p) => p.slug !== page.slug)
    .map((p) => ({ p, distance: Math.abs(Math.log(blended(p.primary.entry)) - target) }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, count)
    .map(({ p }) => p)
    .sort((a, b) => blended(a.primary.entry) - blended(b.primary.entry));
}

/** Per-1k catalogue rate as a per-1M price: "$2.00", "$0.075", "$0.03". */
export function perMillion(ratePer1k: number | null | undefined): string {
  if (ratePer1k == null || !Number.isFinite(ratePer1k)) return "—";
  const value = ratePer1k * 1000;
  if (value === 0) return "$0";
  const fixed = Number(value.toFixed(value >= 1 ? 2 : 4));
  const text = fixed.toString();
  const decimals = text.includes(".") ? text.split(".")[1].length : 0;
  return `$${decimals < 2 ? fixed.toFixed(2) : text}`;
}

/** How many times the dearest listing costs the cheapest, on input + output. */
export function priceSpread(page: ModelPage): number {
  const prices = page.listings.map((l) => blended(l.entry));
  return Math.max(...prices) / Math.min(...prices);
}
