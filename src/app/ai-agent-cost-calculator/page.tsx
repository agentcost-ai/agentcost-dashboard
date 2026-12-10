import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { AgentCostCalculator } from "@/components/calculator/AgentCostCalculator";
import { getCatalog } from "@/lib/catalog";
import {
  MONTH_DAYS,
  SCENARIOS,
  calculatorModels,
  featuredModels,
  formatTokens,
  formatUsd,
  monthlyCost,
  runCost,
  runTokens,
} from "@/lib/agent-cost";
import { familyKey, modelPages } from "@/lib/model-pages";
import { SITE_URL } from "@/lib/site";
import { ORGANIZATION_ID, breadcrumbList, jsonLd } from "@/lib/structured-data";

const PATH = "/ai-agent-cost-calculator";
const TITLE = "AI Agent Cost Calculator: What an Agent Costs per Run";
const DESCRIPTION =
  "Estimate what an AI agent costs per run, per day and per month on Claude, GPT, Gemini, Grok and DeepSeek, with live pricing for every major model. See why multi-step agents cost more than the token math suggests.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: PATH, title: TITLE, description: DESCRIPTION },
};

// Same daily ISR window as /docs/models: prices come from the live catalogue at
// build time and refresh once a day, so the table never quotes stale rates for long.
export const revalidate = 86400;

const RUNS_PER_DAY = 1000;

function syncedOn(lastUpdated: string | null | undefined): string | null {
  if (!lastUpdated) return null;
  const date = new Date(lastUpdated);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export default async function AgentCostCalculatorPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { models, syncStatus } = await getCatalog();
  const featured = featuredModels(models, today);
  const pageSlugs = new Set(modelPages(models, today).map((p) => p.slug));
  const pickerModels = calculatorModels(models, today);
  // The picker must contain every model the comparison can select.
  const pickerNames = new Set(pickerModels.map((m) => m.model_name));
  const allPickable = [...pickerModels, ...featured.filter((m) => !pickerNames.has(m.model_name))];
  const defaultModel =
    featured.find((m) => m.model_name === "claude-sonnet-5-5")?.model_name ??
    featured[0]?.model_name ??
    allPickable[0]?.model_name ??
    "";
  const pricingDate = syncedOn(syncStatus?.last_updated);

  const research = SCENARIOS[1];
  const researchCosts = featured.map((m) => runCost(research.workload, m).total);
  const cheapest = researchCosts.length ? Math.min(...researchCosts) : null;
  const priciest = researchCosts.length ? Math.max(...researchCosts) : null;

  const tableRows = featured.map((m) => ({
    model: m,
    perRun: SCENARIOS.map((s) => runCost(s.workload, m).total),
  }));

  const coding = SCENARIOS[2];
  const codingTokens = runTokens(coding.workload);
  const codingGrowthShare = Math.round((codingTokens.growthInput / codingTokens.input) * 100);

  const faqs = [
    {
      q: "How much does an AI agent cost to run?",
      a:
        cheapest != null && priciest != null
          ? `It depends on the model and on how many steps the agent takes. A 10-step research agent costs about ${formatUsd(cheapest)} to ${formatUsd(priciest)} per run across today's major models${pricingDate ? ` (pricing as of ${pricingDate})` : ""}, which is ${formatUsd(monthlyCost(cheapest, RUNS_PER_DAY))} to ${formatUsd(monthlyCost(priciest, RUNS_PER_DAY))} a month at ${RUNS_PER_DAY.toLocaleString("en-US")} runs a day. Use the calculator above with your own step count and token sizes.`
          : "It depends on the model and on how many steps the agent takes. Enter your step count and token sizes in the calculator above to get a per-run, per-day and per-month estimate.",
    },
    {
      q: "Why do AI agents cost more than a single LLM call?",
      a: `Because every step re-sends the whole conversation. An agent's context grows with each tool result and each answer, and the model bills all of it as input again on the next step, so input tokens grow with the square of the step count. In the 30-step coding agent above, ${codingGrowthShare}% of the input tokens are context re-sent from earlier steps.`,
    },
    {
      q: "Does prompt caching reduce AI agent cost?",
      a: "Yes, when the provider publishes a cached-input rate. The system prompt and tool definitions are identical on every step, so after the first step they can be read from cache at a fraction of the input price. Turn on prompt caching in the calculator to see the difference for your model. Some providers also charge a premium to write the cache; that is not included here.",
    },
    {
      q: "How accurate is this AI agent cost calculator?",
      a: "The rates are the providers' published per-token prices, synced daily from AgentCost's model catalog. The workload is an assumption you control: real agents vary step count from run to run, retry failed calls and loop. To see the actual cost of each run, per agent, instrument the agent with AgentCost.",
    },
    {
      q: "Which model is cheapest for AI agents?",
      a: "Per token, the small models (Haiku, Flash-Lite, Nano, DeepSeek Flash) are an order of magnitude cheaper than flagship models. Per completed task, a cheaper model that needs more steps or more retries can cost more. Compare models on the same workload in the calculator, then measure real runs before switching.",
    },
  ];

  const pageLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": `${SITE_URL}${PATH}#calculator`,
    name: "AI Agent Cost Calculator",
    url: `${SITE_URL}${PATH}`,
    description: DESCRIPTION,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@id": ORGANIZATION_ID },
    ...(syncStatus?.last_updated ? { dateModified: syncStatus.last_updated } : {}),
  };
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: "AI Agent Cost Calculator", path: PATH },
  ]);

  // Cheapest model per scenario column, marked in the table.
  const cheapestPerScenario = SCENARIOS.map((_, i) =>
    tableRows.length ? Math.min(...tableRows.map((r) => r.perRun[i])) : null,
  );

  return (
    <main className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(pageLd)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <Navbar />

      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(ellipse_45%_60%_at_50%_0%,rgba(56,189,248,0.10),transparent_70%)]"
      />

      <div className="relative mx-auto max-w-6xl px-5 pt-32 pb-24 sm:px-6 lg:px-8 lg:pt-40">
        <header className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3.5 py-1 text-[12.5px] text-neutral-400">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden />
            Free tool · live pricing
          </span>
          <h1 className="font-display mx-auto mt-7 max-w-[16ch] text-[2.75rem] font-medium leading-[1] tracking-[-0.045em] text-white sm:text-[4rem] lg:text-[4.75rem]">
            AI agent cost calculator
          </h1>
          <p className="mx-auto mt-6 max-w-[52ch] text-[16px] leading-7 text-neutral-400 sm:text-[18px]">
            {cheapest != null && priciest != null ? (
              <>
                A 10-step AI agent costs between{" "}
                <strong className="font-medium text-white">{formatUsd(cheapest)}</strong> and{" "}
                <strong className="font-medium text-white">{formatUsd(priciest)}</strong> per run on
                today&apos;s major models. The model is only half of it: agents re-send their whole context
                on every step, so cost grows faster than the step count. Set your own workload below.
              </>
            ) : (
              <>
                Estimate what your agent costs per run, per day and per month. Agents re-send their whole
                context on every step, so cost grows faster than the step count.
              </>
            )}
          </p>
          {pricingDate && (
            <p className="mt-4 text-[13px] text-neutral-600">
              Rates for {pickerModels.length} models, synced {pricingDate}.
            </p>
          )}
        </header>

        <section className="mt-14" aria-label="Calculator">
          <AgentCostCalculator models={allPickable} compareModels={featured} defaultModel={defaultModel} />
        </section>

        {tableRows.length > 0 && (
          <section className="mt-28">
            <div className="max-w-3xl">
              <h2 className="font-display text-[2rem] font-medium leading-[1.05] tracking-[-0.035em] text-white sm:text-[2.6rem]">
                What an AI agent costs per run, by model
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-neutral-400">
                Three typical agents on current models, without prompt caching. Monthly figures assume{" "}
                {RUNS_PER_DAY.toLocaleString("en-US")} runs a day for {MONTH_DAYS} days.
              </p>
            </div>
            <div className="mt-8 overflow-x-auto rounded-[28px] border border-white/8 bg-[#111113]">
              <table className="w-full min-w-180 text-left text-[14px]">
                <thead className="text-[12.5px] text-neutral-500">
                  <tr className="border-b border-white/8">
                    <th className="px-6 py-4 font-normal">Model</th>
                    {SCENARIOS.map((s) => (
                      <th key={s.id} className="px-4 py-4 text-right font-normal">
                        <span className="text-neutral-300">{s.name}</span>
                        <span className="block text-[11.5px] text-neutral-600">{s.workload.steps} steps</span>
                      </th>
                    ))}
                    <th className="px-6 py-4 text-right font-normal">
                      <span className="text-neutral-300">Research agent / month</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => (
                    <tr key={row.model.model_name} className="border-t border-white/6 transition-colors first:border-t-0 hover:bg-white/[0.02]">
                      <td className="px-6 py-3.5">
                        {pageSlugs.has(familyKey(row.model.model_name)) ? (
                          <Link
                            href={`/llm-pricing/${familyKey(row.model.model_name)}`}
                            className="font-mono text-[13px] text-white hover:text-sky-300"
                          >
                            {row.model.model_name}
                          </Link>
                        ) : (
                          <span className="font-mono text-[13px] text-white">{row.model.model_name}</span>
                        )}
                        <span className="block text-[12px] text-neutral-600">{row.model.provider}</span>
                      </td>
                      {row.perRun.map((cost, i) => (
                        <td
                          key={SCENARIOS[i].id}
                          className={`px-4 py-3.5 text-right tabular-nums ${cost === cheapestPerScenario[i] ? "text-brand" : "text-neutral-300"}`}
                        >
                          {formatUsd(cost)}
                        </td>
                      ))}
                      <td className="px-6 py-3.5 text-right font-medium tabular-nums text-white">
                        {formatUsd(monthlyCost(row.perRun[1], RUNS_PER_DAY))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="mt-5 grid gap-3 text-[13px] leading-relaxed text-neutral-500 md:grid-cols-3">
              {SCENARIOS.map((s) => {
                const t = runTokens(s.workload);
                return (
                  <li key={s.id} className="rounded-2xl border border-white/8 px-4 py-3">
                    <span className="block text-neutral-200">{s.name}:</span> {s.description}{" "}
                    {formatTokens(t.input)} input and {formatTokens(t.output)} output tokens per run.
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="mt-28 grid gap-4 lg:grid-cols-2">
          <div className="rounded-[28px] border border-white/8 bg-[#111113] p-7 sm:p-10">
            <h2 className="font-display text-[1.75rem] font-medium leading-[1.08] tracking-[-0.035em] text-white sm:text-[2.1rem]">
              How AI agent cost is calculated
            </h2>
            <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-neutral-400">
              <p>
                An LLM bills per token: input tokens at one rate, output tokens at a higher one. A chatbot
                makes one call per question, so its cost is easy to predict. An agent makes many calls per
                task, and each call carries everything that came before it.
              </p>
              <pre className="overflow-x-auto rounded-2xl border border-white/10 bg-black/40 p-4 font-mono text-[13px] leading-6 text-neutral-200">
{`input  = steps × base + growth × steps × (steps − 1) / 2
output = steps × output_per_step
cost   = input × input_rate + output × output_rate`}
              </pre>
              <p>
                The second term is the one that surprises people. Double the steps and the re-sent context
                roughly quadruples. In the 30-step coding agent above,{" "}
                <span className="text-white">{codingGrowthShare}%</span> of the input tokens are context the
                model has already seen.
              </p>
            </div>
          </div>
          <div className="rounded-[28px] border border-white/8 bg-[#111113] p-7 sm:p-10">
            <h2 className="font-display text-[1.75rem] font-medium leading-[1.08] tracking-[-0.035em] text-white sm:text-[2.1rem]">
              What drives the bill, and how to cut it
            </h2>
            <ul className="mt-6 divide-y divide-white/8 text-[15px] leading-relaxed text-neutral-400">
              <li className="pb-4">
                <strong className="font-medium text-white">Step count.</strong> Fewer, better-planned steps beat a
                cheaper model that wanders. Cap iterations and stop loops early.
              </li>
              <li className="py-4">
                <strong className="font-medium text-white">Tool result size.</strong> A search that returns 5,000
                tokens is paid for on every later step. Trim, summarise or drop old results.
              </li>
              <li className="py-4">
                <strong className="font-medium text-white">Prompt caching.</strong> Put the system prompt and tool
                schemas first and keep them stable, so the provider can serve them from cache.
              </li>
              <li className="py-4">
                <strong className="font-medium text-white">Model per step.</strong> Routing and extraction rarely need
                a flagship model. Use a small one for those steps and keep the large one for reasoning.
              </li>
              <li className="pt-4">
                <strong className="font-medium text-white">Retries.</strong> A failed call still bills. Retries and
                silent loops are the most common cause of an unexplained spike.
              </li>
            </ul>
          </div>
        </section>

        <section className="mt-28 grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <h2 className="font-display text-[2rem] font-medium leading-[1.05] tracking-[-0.035em] text-white sm:text-[2.6rem]">
            Questions
          </h2>
          <div className="divide-y divide-white/8 border-y border-white/8">
            {faqs.map((f) => (
              <div key={f.q} className="py-6">
                <h3 className="text-[17px] font-medium text-white">{f.q}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-neutral-400">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="relative mt-28 overflow-hidden rounded-[32px] border border-white/8 bg-[#111113] p-8 sm:p-12">
          <div
            aria-hidden
            className="pointer-events-none absolute -left-40 -top-40 size-[30rem] rounded-full bg-brand/15 blur-[120px]"
          />
          <div className="relative">
            <h2 className="font-display max-w-[20ch] text-[2rem] font-medium leading-[1.02] tracking-[-0.04em] text-white sm:text-[3rem]">
              Stop estimating. See what each agent actually spent.
            </h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-7 text-neutral-400">
              AgentCost records every LLM call with its real token counts and cost, and attributes it to the
              agent and step that made it. Python or TypeScript, free and open source.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/auth/register"
                className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-[#7dd3fc]"
              >
                Start free <ArrowRight className="size-3.5" aria-hidden />
              </Link>
              <Link
                href="/docs/models"
                className="inline-flex items-center gap-2 rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
              >
                Browse all model prices
              </Link>
              <Link
                href="/docs/coding-agents"
                className="inline-flex items-center gap-2 rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
              >
                Track Claude Code &amp; Codex costs
              </Link>
            </div>
          </div>
        </section>
      </div>
      <Footer />
    </main>
  );
}
