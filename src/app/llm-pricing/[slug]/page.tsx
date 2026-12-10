import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { getCatalog } from "@/lib/catalog";
import { formatUsd } from "@/lib/agent-cost";
import { findModelPage, modelPages, perMillion } from "@/lib/model-pages";
import { MODELS_PATH, RUNS_PER_DAY, formatDate, modelPageContent } from "@/lib/model-page-content";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

type Params = { slug: string };

// Prices refresh daily from the live catalogue, like /docs/models.
export const revalidate = 86400;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function generateStaticParams(): Promise<Params[]> {
  const { models } = await getCatalog();
  return modelPages(models, today()).map((p) => ({ slug: p.slug }));
}

async function load(slug: string) {
  const { models } = await getCatalog();
  const now = today();
  const page = findModelPage(models, slug, now);
  if (!page) return null;
  return { page, content: modelPageContent(page, modelPages(models, now), now), now };
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const loaded = await load(slug);
  if (!loaded) return { title: "Model Not Found" };
  const { content } = loaded;
  return {
    title: { absolute: content.title },
    description: content.description,
    alternates: { canonical: content.path },
    openGraph: { type: "article", url: content.path, title: content.title, description: content.description },
  };
}

const th = "px-4 py-3 font-medium";
const td = "px-4 py-3";

export default async function ModelPricingPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const loaded = await load(slug);
  if (!loaded) notFound();
  const { page, content } = loaded;
  const p = page.primary.entry;
  const anyCached = page.listings.some((l) => l.entry.cached_input != null);

  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: "Model pricing", path: MODELS_PATH },
    { name: page.name, path: content.path },
  ]);
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <main className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />
      <Navbar />

      <article className="mx-auto max-w-4xl px-4 pt-32 pb-20 sm:px-6 lg:px-8">
        <nav className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-sky-400/80">
          <Link href={MODELS_PATH} className="hover:text-sky-300">
            Model pricing
          </Link>{" "}
          / {page.maker}
        </nav>
        <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">
          {content.h1}
        </h1>
        <p className="mt-6 text-base leading-relaxed text-neutral-300 sm:text-lg">{content.summary}</p>

        {content.retirement && (
          <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/6 p-5 text-[14px] leading-relaxed text-amber-100">
            {content.retirement}{" "}
            <Link href="/blog/llm-model-retirements-find-them-in-your-code" className="underline underline-offset-2">
              Find every retiring model in your code
            </Link>
            .
          </div>
        )}

        {/* Headline rates */}
        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          {[
            { label: "Input", value: perMillion(p.input) },
            { label: "Output", value: perMillion(p.output) },
            {
              label: "Cached input",
              value: p.cached_input != null && p.cached_input < p.input ? perMillion(p.cached_input) : "Not listed",
            },
          ].map((r) => (
            <div key={r.label} className="rounded-2xl border border-white/10 bg-white/2 p-5">
              <p className="text-[13px] text-neutral-500">{r.label}</p>
              <p className="mt-1 font-mono text-2xl text-white">{r.value}</p>
              <p className="mt-1 text-[12px] text-neutral-600">per million tokens, {page.primary.label}</p>
            </div>
          ))}
        </div>

        {/* Every place it is sold */}
        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">
          {page.name} price by provider
        </h2>
        {content.hosts && <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">{content.hosts}</p>}
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-160 text-left text-[14px]">
            <thead className="bg-white/3 text-neutral-400">
              <tr>
                <th className={th}>Provider</th>
                <th className={th}>Model ID</th>
                <th className={`${th} text-right`}>Input / 1M</th>
                <th className={`${th} text-right`}>Output / 1M</th>
                {anyCached && <th className={`${th} text-right`}>Cached / 1M</th>}
              </tr>
            </thead>
            <tbody>
              {page.listings.map((l, i) => (
                <tr key={l.provider} className="border-t border-white/6">
                  <td className={`${td} text-neutral-100`}>
                    {l.label}
                    {i === 0 && page.listings.length > 1 && (
                      <span className="ml-2 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">
                        cheapest
                      </span>
                    )}
                  </td>
                  <td className={`${td} font-mono text-[12.5px] text-neutral-500`}>{l.entry.model_name}</td>
                  <td className={`${td} text-right font-mono`}>{perMillion(l.entry.input)}</td>
                  <td className={`${td} text-right font-mono`}>{perMillion(l.entry.output)}</td>
                  {anyCached && (
                    <td className={`${td} text-right font-mono text-neutral-400`}>
                      {l.entry.cached_input != null ? perMillion(l.entry.cached_input) : "—"}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-neutral-600">
          List prices in USD from the AgentCost model catalog, synced daily from provider price lists
          {page.updatedOn ? `; last price change recorded ${formatDate(page.updatedOn)}` : ""}. Check the
          provider&apos;s own page before committing to a contract.
        </p>

        {/* Agent run cost: the number no provider page gives */}
        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">
          What an AI agent costs on {page.name}
        </h2>
        <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
          Per-token prices understate agent bills: every step re-sends the whole conversation, so input grows
          with each tool result. These are the three workloads from our{" "}
          <Link href="/ai-agent-cost-calculator" className="text-sky-400 hover:text-sky-300">
            AI agent cost calculator
          </Link>
          , priced on {page.primary.label}.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-160 text-left text-[14px]">
            <thead className="bg-white/3 text-neutral-400">
              <tr>
                <th className={th}>Workload</th>
                <th className={`${th} text-right`}>Per run</th>
                <th className={`${th} text-right`}>With prompt caching</th>
                <th className={`${th} text-right`}>Per month, {RUNS_PER_DAY.toLocaleString("en-US")} runs/day</th>
              </tr>
            </thead>
            <tbody>
              {content.scenarios.map((s) => (
                <tr key={s.id} className="border-t border-white/6">
                  <td className={td}>
                    <span className="text-neutral-100">{s.name}</span>
                    <span className="block text-[12.5px] text-neutral-500">{s.description}</span>
                  </td>
                  <td className={`${td} text-right font-mono`}>{formatUsd(s.perRun)}</td>
                  <td className={`${td} text-right font-mono text-neutral-400`}>
                    {s.perRunCached != null ? formatUsd(s.perRunCached) : "—"}
                  </td>
                  <td className={`${td} text-right font-mono`}>{formatUsd(s.monthly)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">Prompt caching</h2>
        <p className="text-[15px] leading-relaxed text-neutral-400">{content.caching}</p>

        {/* FAQ: matches the FAQPage JSON-LD above */}
        <h2 className="mt-14 mb-5 text-2xl font-bold tracking-tight text-white">Frequently asked questions</h2>
        <div className="space-y-6">
          {content.faqs.map((f) => (
            <div key={f.q}>
              <h3 className="text-[15px] font-medium text-white">{f.q}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">{f.a}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-14 rounded-2xl border border-sky-500/20 bg-sky-500/4 p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-white">See what {page.name} really costs you</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">
            Estimates use fixed workloads. AgentCost records the actual cost of every call, per agent, run and
            step, from two lines of Python or TypeScript. Open source and MIT licensed.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/docs/sdk"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0a0a0b] transition-colors hover:bg-neutral-100"
            >
              Track your LLM costs
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/ai-agent-cost-calculator"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:border-white/20 hover:text-white"
            >
              Open the calculator
            </Link>
          </div>
        </div>

        {/* Internal links: never leave a page as a crawl dead end */}
        <div className="mt-12 border-t border-white/6 pt-6">
          <p className="mb-3 text-[13px] text-neutral-500">Models at a similar price</p>
          <div className="flex flex-wrap gap-3">
            {content.similar.map((m) => (
              <Link
                key={m.slug}
                href={`${MODELS_PATH}/${m.slug}`}
                className="rounded-full border border-white/10 px-4 py-1.5 text-[13px] text-neutral-400 transition-colors hover:border-white/20 hover:text-white"
              >
                {m.name} · {perMillion(m.primary.entry.input)} / {perMillion(m.primary.entry.output)}
              </Link>
            ))}
            <Link
              href={MODELS_PATH}
              className="rounded-full border border-white/10 px-4 py-1.5 text-[13px] text-neutral-400 transition-colors hover:border-white/20 hover:text-white"
            >
              All model prices
            </Link>
          </div>
        </div>
      </article>

      <Footer />
    </main>
  );
}
