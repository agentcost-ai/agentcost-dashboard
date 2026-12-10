import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { CodeBlock } from "@/components/docs/primitives";
import { getCatalog } from "@/lib/catalog";
import { SCENARIOS, formatUsd, runCost } from "@/lib/agent-cost";
import { type CodingAgentGuide } from "@/lib/coding-agent-guides";
import { modelPages, perMillion } from "@/lib/model-pages";
import { MODELS_PATH } from "@/lib/model-page-content";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

/** Sessions per developer per working day, for the monthly column. Stated on the page. */
export const SESSIONS_PER_DAY = 10;
export const WORKING_DAYS = 21;

export function guideMetadata(guide: CodingAgentGuide): Metadata {
  const path = `/${guide.slug}`;
  return {
    title: { absolute: guide.title },
    description: guide.description,
    alternates: { canonical: path },
    openGraph: { type: "article", url: path, title: guide.title, description: guide.description },
  };
}

const CAPABILITIES = (product: string) => [
  `Cost per developer, session, model, subagent and tool, priced per model`,
  `${product} sessions next to the rest of your LLM spend, in one place`,
  `Subscription usage shown at API rates but kept out of your budget`,
  `Guardrails that refuse a tool, model or overspend before the call runs`,
  `Prompts, replies and code never leave the machine`,
];

export async function CodingAgentGuidePage({ guide }: { guide: CodingAgentGuide }) {
  const today = new Date().toISOString().slice(0, 10);
  const { models } = await getCatalog();
  const pages = modelPages(models, today);
  const coding = SCENARIOS.find((s) => s.id === "coding") ?? SCENARIOS[SCENARIOS.length - 1];

  // What one long coding session costs on each model, with the prompt cached
  // (both tools cache their prefix). Missing models drop out, never guessed.
  const rows = guide.models
    .map((slug) => pages.find((p) => p.slug === slug))
    .filter((p) => p != null)
    .map((p) => {
      const { model_name, provider, input, output, cached_input } = p.primary.entry;
      const rates = { model_name, provider, input, output, cached_input };
      const perSession = runCost({ ...coding.workload, cachePrefix: cached_input != null }, rates).total;
      return { page: p, perSession, perMonth: perSession * SESSIONS_PER_DAY * WORKING_DAYS };
    });

  const path = `/${guide.slug}`;
  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: guide.h1, path },
  ]);
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const other = guide.source === "claude-code"
    ? { href: "/codex-cost-tracking", label: "Codex cost tracking" }
    : { href: "/claude-code-cost-tracking", label: "Claude Code cost tracking" };

  return (
    <main className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />
      <Navbar />

      <article className="mx-auto max-w-4xl px-4 pt-32 pb-20 sm:px-6 lg:px-8">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-sky-400/80">Coding agents</p>
        <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">{guide.h1}</h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-neutral-300 sm:text-lg">
          {guide.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>

        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {CAPABILITIES(guide.product).map((c) => (
            <li key={c} className="flex gap-2.5 text-[14px] text-neutral-300">
              <Check className="mt-0.5 size-4 shrink-0 text-sky-400" />
              {c}
            </li>
          ))}
        </ul>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">
          Connect a machine in one command
        </h2>
        <CodeBlock code={guide.connect} />
        <ul className="mt-4 space-y-2 text-[14px] leading-relaxed text-neutral-400">
          {guide.connectNotes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">
          A whole team, with nothing installed
        </h2>
        <p className="mb-4 text-[15px] leading-relaxed text-neutral-400">
          {guide.product} can export its own OpenTelemetry. Point it at AgentCost:
        </p>
        <CodeBlock code={guide.otel} language={guide.otelLanguage} title={guide.otelTitle} />
        <p className="mt-4 text-[14px] leading-relaxed text-neutral-400">
          {guide.otelNote} This path tracks only; blocking calls needs the hook from the command above, with{" "}
          <code className="font-mono text-neutral-300">--enforce</code>.
        </p>

        {rows.length > 0 && (
          <>
            <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">
              What a {guide.product} session costs at API rates
            </h2>
            <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
              A long coding session, {coding.description.toLowerCase().replace(/\.$/, "")}, with the prompt
              prefix cached, priced at today&apos;s list rates. The monthly column assumes {SESSIONS_PER_DAY}{" "}
              sessions a day over {WORKING_DAYS} working days. Your real numbers are what AgentCost measures.
            </p>
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full min-w-140 text-left text-[14px]">
                <thead className="bg-white/3 text-neutral-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Model</th>
                    <th className="px-4 py-3 text-right font-medium">Input / output per 1M</th>
                    <th className="px-4 py-3 text-right font-medium">Per session</th>
                    <th className="px-4 py-3 text-right font-medium">
                      Per month, {SESSIONS_PER_DAY} sessions a day
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.page.slug} className="border-t border-white/6">
                      <td className="px-4 py-3">
                        <Link href={`${MODELS_PATH}/${r.page.slug}`} className="text-neutral-100 hover:text-sky-300">
                          {r.page.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-neutral-400">
                        {perMillion(r.page.primary.entry.input)} / {perMillion(r.page.primary.entry.output)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{formatUsd(r.perSession)}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatUsd(r.perMonth)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[12.5px] text-neutral-600">
              On a subscription these are not charges, but they show what the usage would cost on an API key.
              Try your own numbers in the{" "}
              <Link href="/ai-agent-cost-calculator" className="text-neutral-500 underline underline-offset-2 hover:text-neutral-300">
                AI agent cost calculator
              </Link>
              .
            </p>
          </>
        )}

        <h2 className="mt-14 mb-5 text-2xl font-bold tracking-tight text-white">
          Other ways to track {guide.product} usage
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-160 text-left text-[14px]">
            <thead className="bg-white/3 text-neutral-400">
              <tr>
                <th className="px-4 py-3 font-medium">Option</th>
                <th className="px-4 py-3 font-medium">What it gives you</th>
                <th className="px-4 py-3 font-medium">What it leaves out</th>
              </tr>
            </thead>
            <tbody>
              {guide.builtIn.map((b) => (
                <tr key={b.option} className="border-t border-white/6 align-top">
                  <td className="px-4 py-3 text-neutral-100">{b.option}</td>
                  <td className="px-4 py-3 text-neutral-400">{b.gives}</td>
                  <td className="px-4 py-3 text-neutral-400">{b.misses}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-neutral-600">
          Based on {guide.vendor}&apos;s documentation as of {guide.verifiedOn}. These change; check the source.
        </p>

        <h2 className="mt-14 mb-5 text-2xl font-bold tracking-tight text-white">Frequently asked questions</h2>
        <div className="space-y-6">
          {guide.faqs.map((f) => (
            <div key={f.q}>
              <h3 className="text-[15px] font-medium text-white">{f.q}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-sky-500/20 bg-sky-500/4 p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-white">Start tracking {guide.product}</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">
            Free hosted cloud. The SDK is open source and MIT licensed. Run{" "}
            <code className="font-mono text-neutral-300">agentcost sync --dry-run</code> first to see exactly what
            would be sent.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#0a0a0b] transition-colors hover:bg-neutral-100"
            >
              Get a project API key
              <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/docs/coding-agents"
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:border-white/20 hover:text-white"
            >
              Full setup reference
            </Link>
          </div>
        </div>

        <div className="mt-12 border-t border-white/6 pt-6">
          <p className="mb-3 text-[13px] text-neutral-500">Related</p>
          <div className="flex flex-wrap gap-3">
            {[other, { href: "/docs/coding-agents", label: "Coding agents docs" }, { href: MODELS_PATH, label: "LLM API pricing" }].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="rounded-full border border-white/10 px-4 py-1.5 text-[13px] text-neutral-400 transition-colors hover:border-white/20 hover:text-white"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </article>

      <Footer />
    </main>
  );
}
