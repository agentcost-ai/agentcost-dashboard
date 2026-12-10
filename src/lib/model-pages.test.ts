import { describe, expect, it } from "vitest";

import type { ModelPricing } from "./catalog";
import { displayName, familyKey, findModelPage, modelPages, perMillion, priceSpread } from "./model-pages";
import { modelPageContent, modelPageMarkdown } from "./model-page-content";

const TODAY = "2026-12-10";

function m(model_name: string, provider: string, input: number, output: number, extra: Partial<ModelPricing> = {}): ModelPricing {
  return { model_name, provider, input, output, cached_input: null, mode: "chat", deprecation_date: null, ...extra };
}

const catalog: ModelPricing[] = [
  m("claude-sonnet-5-5", "anthropic", 0.002, 0.01, { cached_input: 0.0002, cache_write: 0.0025 }),
  m("anthropic.claude-sonnet-5-5-v1:0", "aws", 0.002, 0.01),
  m("eu.anthropic.claude-sonnet-5-5-v1:0", "aws", 0.0022, 0.011),
  m("vertex_ai/claude-sonnet-5-5@20260101", "google", 0.002, 0.01),
  // Single-provider, not featured: no page.
  m("gpt-5.4-pro", "openai", 0.03, 0.18),
  // Single-provider but featured: gets a page.
  m("gemini-3.5-flash", "google", 0.0015, 0.009),
  // Noise: betas and aliases never get pages.
  m("grok-4.20-beta-latest", "xai", 0.002, 0.006),
  m("x-ai/grok-4.20-beta-latest", "openrouter", 0.002, 0.006),
  // Open weights: needs 4+ providers.
  m("deepseek-ai/DeepSeek-V3", "deepinfra", 0.00032, 0.00089),
  m("deepseek-v3", "deepseek", 0.00027, 0.0011),
  m("deepseek-ai/deepseek-v3", "replicate", 0.00145, 0.00145),
  m("accounts/fireworks/models/deepseek-v3", "fireworks", 0.0009, 0.0009),
  m("meta-llama/Llama-3.3-70B-Instruct", "deepinfra", 0.0002, 0.0002),
  m("meta.llama-3.3-70b-instruct", "oracle", 0.0007, 0.0007),
  // Retired by one host only: the model itself is not retiring.
  m("gpt-5.5", "openai", 0.005, 0.03),
  m("azure/gpt-5.5", "azure", 0.005, 0.03, { deprecation_date: "2027-09-29" }),
  // Retired with a direct listing: no new page, but the old URL keeps working.
  m("gpt-4.5-preview", "openai", 0.075, 0.15, { deprecation_date: "2026-07-14" }),
  m("azure/gpt-4.5-preview", "azure", 0.075, 0.15, { deprecation_date: "2026-07-14" }),
  // Not chat, or free: ignored.
  m("text-embedding-3-large", "openai", 0.00013, 0, { mode: "embedding" }),
];

describe("familyKey", () => {
  it("matches one model across providers' naming", () => {
    expect(familyKey("claude-sonnet-5-5")).toBe("claude-sonnet-5-5");
    expect(familyKey("anthropic.claude-sonnet-5-5-v1:0")).toBe("claude-sonnet-5-5");
    expect(familyKey("eu.anthropic.claude-sonnet-5-5-v1:0")).toBe("claude-sonnet-5-5");
    expect(familyKey("vertex_ai/claude-sonnet-5-5@20260101")).toBe("claude-sonnet-5-5");
    expect(familyKey("gpt-5.5")).toBe("gpt-5-5");
  });

  it("keeps a version that is part of the name", () => {
    expect(familyKey("deepseek-v3")).toBe("deepseek-v3");
    expect(familyKey("deepseek-ai/DeepSeek-V3")).toBe("deepseek-v3");
  });
});

describe("displayName", () => {
  it.each([
    ["claude-sonnet-5-5", "Claude Sonnet 5.5"],
    ["gpt-5.4-mini", "GPT-5.4 mini"],
    ["gemini-3.5-flash-lite", "Gemini 3.5 Flash Lite"],
    ["meta-llama/Llama-3.3-70B-Instruct", "Llama 3.3 70B Instruct"],
    ["qwen3-5-27b", "Qwen3.5 27B"],
    ["kimi-k2-6", "Kimi K2.6"],
    ["deepseek-v4-pro", "DeepSeek V4 Pro"],
    ["gpt-oss-120b", "gpt-oss-120b"],
    ["o3", "o3"],
  ])("%s → %s", (name, expected) => {
    expect(displayName(name)).toBe(expected);
  });
});

describe("modelPages", () => {
  const pages = modelPages(catalog, TODAY);
  const slugs = pages.map((p) => p.slug);

  it("selects models worth a page and nothing else", () => {
    expect(slugs).toContain("claude-sonnet-5-5");
    expect(slugs).toContain("gemini-3-5-flash");
    expect(slugs).toContain("deepseek-v3");
    expect(slugs).not.toContain("gpt-5-4-pro");
    expect(slugs).not.toContain("llama-3-3-70b-instruct");
    expect(slugs.some((s) => s.includes("beta"))).toBe(false);
    expect(slugs).not.toContain("gpt-4-5-preview");
    expect(slugs).not.toContain("text-embedding-3-large");
  });

  it("lists each provider once, by its plainest model id", () => {
    const sonnet = pages.find((p) => p.slug === "claude-sonnet-5-5")!;
    expect(sonnet.listings.map((l) => l.provider).sort()).toEqual(["anthropic", "aws", "google"]);
    expect(sonnet.listings.find((l) => l.provider === "aws")!.entry.model_name).toBe("anthropic.claude-sonnet-5-5-v1:0");
    expect(sonnet.listings.find((l) => l.provider === "google")!.label).toBe("Google Vertex AI");
    expect(sonnet.primary.provider).toBe("anthropic");
  });

  it("leads open-weight models with the maker when it sells directly", () => {
    const v3 = pages.find((p) => p.slug === "deepseek-v3")!;
    expect(v3.primary.provider).toBe("deepseek");
    // The table still lists the cheapest seller first, even when it is not the maker.
    expect(v3.listings[0].provider).toBe("deepinfra");
    expect(priceSpread(v3)).toBeCloseTo(2.9 / 1.21, 2);
  });

  it("keeps a retired model's page reachable instead of a 404", () => {
    const retired = findModelPage(catalog, "gpt-4-5-preview", TODAY);
    expect(retired?.retired).toBe(true);
    expect(findModelPage(catalog, "no-such-model", TODAY)).toBeNull();
  });
});

describe("page content", () => {
  const pages = modelPages(catalog, TODAY);
  const sonnet = pages.find((p) => p.slug === "claude-sonnet-5-5")!;
  const content = modelPageContent(sonnet, pages, TODAY);

  it("states only catalogue facts, in per-million prices", () => {
    expect(content.summary).toContain("$2.00 per million input tokens and $10.00 per million output tokens on Anthropic");
    expect(content.summary).toContain("cached input at $0.20");
    expect(content.caching).toContain("90% less than fresh input");
    expect(content.caching).toContain("25% above the normal input rate");
  });

  it("says when every provider charges the same", () => {
    expect(content.hosts).toContain("all of them charge the same list price");
  });

  it("renders markdown with the canonical link and every provider", () => {
    const md = modelPageMarkdown(sonnet, content, "https://agentcost.tech");
    expect(md.startsWith(`# ${content.title}`)).toBe(true);
    expect(md).toContain("Canonical HTML: https://agentcost.tech/llm-pricing/claude-sonnet-5-5");
    for (const l of sonnet.listings) expect(md).toContain(l.entry.model_name);
  });

  it("reports a host's retirement as the host's, not the model's", () => {
    const gpt = pages.find((p) => p.slug === "gpt-5-5")!;
    const c = modelPageContent(gpt, pages, TODAY);
    expect(gpt.retiresOn).toBeNull();
    expect(c.retirement).toBeNull();
    expect(c.hosts).toContain("Azure lists a retirement date of September 29, 2027 for its own GPT-5.5 deployment; OpenAI lists none.");
  });

  it("states a retirement as a dated fact", () => {
    const retired = findModelPage(catalog, "gpt-4-5-preview", TODAY)!;
    const c = modelPageContent(retired, pages, TODAY);
    expect(c.retirement).toContain("was retired on July 14, 2026");
  });
});

describe("perMillion", () => {
  it.each([
    [0.002, "$2.00"],
    [0.0001, "$0.10"],
    [0.000075, "$0.075"],
    [0.03, "$30.00"],
    [null, "—"],
  ])("%s per 1k → %s per 1M", (rate, expected) => {
    expect(perMillion(rate)).toBe(expected);
  });
});
