import type { Metadata } from "next";
import ModelCatalogContent from "./content";
import { getCatalog } from "@/lib/catalog";
import { familyKey, modelPages } from "@/lib/model-pages";

export const metadata: Metadata = {
  title: "Model Catalog: Supported LLMs & Live Pricing",
  description:
    "Browse and search every model AgentCost supports, with live per-token pricing across OpenAI, Anthropic, Google, and more.",
  alternates: { canonical: "https://agentcost.tech/docs/models" },
};

// Rebuild at most once a day: the catalog is fetched on the SERVER so every
// model name and price lands in the crawlable HTML. Previously this page
// fetched client-side, so search engines indexed an empty shell.
// Literal, not the shared CATALOG_REVALIDATE_SECONDS: Next requires segment
// config exports to be statically analysable. Keep the two in step.
export const revalidate = 86400;

export default async function ModelCatalogPage() {
  const { models, syncStatus } = await getCatalog();
  const slugs = new Set(modelPages(models, new Date().toISOString().slice(0, 10)).map((p) => p.slug));
  // Link each catalogue row to its model's pricing page, when it has one.
  const pricingPages = Object.fromEntries(
    models
      .map((m) => [m.model_name, familyKey(m.model_name)] as const)
      .filter(([, slug]) => slugs.has(slug)),
  );

  return (
    <ModelCatalogContent
      initialModels={models}
      initialSyncStatus={syncStatus}
      pricingPages={pricingPages}
    />
  );
}
