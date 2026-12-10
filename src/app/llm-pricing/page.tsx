import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { getCatalog } from "@/lib/catalog";
import { SCENARIOS, formatUsd, runCost } from "@/lib/agent-cost";
import { modelPages, perMillion } from "@/lib/model-pages";
import { MODELS_PATH, formatDate } from "@/lib/model-page-content";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

const TITLE = "LLM API Pricing: Cost per Token and per Agent Run";
const DESCRIPTION =
  "Current API prices for Claude, GPT, Gemini, Grok, DeepSeek, Llama, Qwen and more: per-token rates, cached-input rates, the same model's price across providers, and what an AI agent run costs on each. Updated daily.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: MODELS_PATH },
  openGraph: { type: "website", url: MODELS_PATH, title: TITLE, description: DESCRIPTION },
};

export const revalidate = 86400;

export default async function ModelsIndexPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { models, syncStatus } = await getCatalog();
  const pages = modelPages(models, today);
  const research = SCENARIOS.find((s) => s.id === "research") ?? SCENARIOS[0];

  const byMaker = new Map<string, typeof pages>();
  for (const page of pages) {
    const list = byMaker.get(page.maker);
    if (list) list.push(page);
    else byMaker.set(page.maker, [page]);
  }

  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: "Model pricing", path: MODELS_PATH },
  ]);

  return (
    <main className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <Navbar />

      <article className="mx-auto max-w-5xl px-4 pt-32 pb-20 sm:px-6 lg:px-8">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-sky-400/80">Model pricing</p>
        <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">
          LLM API pricing, per token and per agent run
        </h1>
        <p className="mt-6 max-w-3xl text-base leading-relaxed text-neutral-400 sm:text-lg">
          {pages.length} models with a page each: the maker&apos;s price, the same model&apos;s price at every
          provider that sells it, prompt-caching rates, announced retirement dates, and what a 10-step research
          agent costs per run. Prices are synced daily
          {syncStatus?.last_updated ? `, last on ${formatDate(syncStatus.last_updated.slice(0, 10))}` : ""}. For
          all {syncStatus?.total_models ? syncStatus.total_models.toLocaleString("en-US") : "4,000+"} catalog
          entries, see the{" "}
          <Link href="/docs/models" className="text-sky-400 hover:text-sky-300">
            full model catalog
          </Link>
          .
        </p>

        {[...byMaker.entries()].map(([maker, list]) => (
          <section key={maker} className="mt-12">
            <h2 className="mb-4 text-xl font-semibold text-white">{maker}</h2>
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-160 text-left text-[14px]">
                <thead className="bg-white/3 text-neutral-400">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Model</th>
                    <th className="px-4 py-2.5 text-right font-medium">Input / 1M</th>
                    <th className="px-4 py-2.5 text-right font-medium">Output / 1M</th>
                    <th className="px-4 py-2.5 text-right font-medium">Research agent run</th>
                    <th className="px-4 py-2.5 text-right font-medium">Providers</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((m) => {
                    const { model_name, provider, input, output, cached_input } = m.primary.entry;
                    const perRun = runCost(research.workload, { model_name, provider, input, output, cached_input }).total;
                    return (
                      <tr key={m.slug} className="border-t border-white/6">
                        <td className="px-4 py-2.5">
                          <Link href={`${MODELS_PATH}/${m.slug}`} className="text-neutral-100 hover:text-sky-300">
                            {m.name} pricing
                          </Link>
                          {m.retiresOn && (
                            <span className="ml-2 text-[12px] text-amber-300/80">retires {m.retiresOn}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono">{perMillion(input)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{perMillion(output)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-neutral-400">{formatUsd(perRun)}</td>
                        <td className="px-4 py-2.5 text-right text-neutral-500">{m.listings.length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}

        <p className="mt-10 text-[13px] leading-relaxed text-neutral-500">
          Prices shown are the maker&apos;s own where it sells the model directly, otherwise the cheapest
          provider. The research agent is {research.description.toLowerCase()} See how other workloads compare
          in the{" "}
          <Link href="/ai-agent-cost-calculator" className="text-sky-400 hover:text-sky-300">
            AI agent cost calculator
          </Link>
          .
        </p>
      </article>

      <Footer />
    </main>
  );
}
