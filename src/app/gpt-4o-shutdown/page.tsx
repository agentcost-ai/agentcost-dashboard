import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { WatchForm } from "@/components/landing/CTASection";
import { CodeBlock } from "@/components/docs/primitives";
import { getCatalog } from "@/lib/catalog";
import { FEATURED_MODELS, featuredModels } from "@/lib/agent-cost";
import { perMillion } from "@/lib/model-pages";
import { SCAN, codeUrl, defaults, issueUrl } from "@/lib/shutdown-scan";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

const PATH = "/gpt-4o-shutdown";
const SHUTDOWN = "2027-01-14";
const REPLACEMENT = "gpt-6-luna";
const OPENAI_DEPRECATIONS = "https://developers.openai.com/api/docs/deprecations";
const OPENAI_LUNA = "https://developers.openai.com/api/docs/models/gpt-6-luna";
const OPENAI_REASONING = "https://developers.openai.com/api/docs/guides/reasoning";

const TITLE = "GPT-4o and GPT-4.1 API Shutdown, January 14: Find Every Call";
const DESCRIPTION =
  "OpenAI turns off gpt-4o, gpt-4o-mini, gpt-4.1 and gpt-4.1-mini in its API on January 14, 2027. Find every use in your code with one command, see what the replacement costs, and avoid the four changes that break when you only rename the model.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: "article", url: PATH, title: TITLE, description: DESCRIPTION },
};

// Prices come from the live catalogue, and the headline changes on the day.
export const revalidate = 3600;

const GOING = [
  { model: "gpt-4o", snapshots: "gpt-4o-2024-08-06, gpt-4o-2024-11-20" },
  { model: "gpt-4o-mini", snapshots: "gpt-4o-mini-2024-07-18" },
  { model: "gpt-4.1", snapshots: "gpt-4.1-2025-04-14" },
  { model: "gpt-4.1-mini", snapshots: "gpt-4.1-mini-2025-04-14" },
];

const SCAN_COMMAND = `curl -O https://agentcost.tech/check_retirements.py
python check_retirements.py . --within 30`;

const MIGRATE = `client.chat.completions.create(
    model="${REPLACEMENT}",
    reasoning_effort="none",  # closest to GPT-4o, and required for tools here
    messages=messages,
    tools=tools,
)`;

const CI = `# .github/workflows/model-retirements.yml
on:
  schedule: [{ cron: "0 9 * * 1" }]
  pull_request:
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: curl -sO https://agentcost.tech/check_retirements.py
      - run: python3 check_retirements.py . --within 30`;

const FAQS = [
  {
    q: "What happens to a call after January 14?",
    a: "It fails. OpenAI does not send requests for a retired model to its replacement, so any code, config or environment variable that still names one has to change first.",
  },
  {
    q: "Are fine-tuned GPT-4o and GPT-4.1 models affected?",
    a: "Yes. Our catalog lists fine-tunes of gpt-4o, gpt-4o-mini, gpt-4.1 and gpt-4.1-mini with the same January 14, 2027 date.",
  },
  {
    q: "Does this apply to Azure OpenAI?",
    a: "Azure runs its own schedule. Most of its GPT-4o and GPT-4.1 deployments are listed for April 14, 2027, but gpt-4o-2024-05-13 is listed for January 14. Check the retirement date of your own deployment.",
  },
  {
    q: "Is gpt-4.1-nano shutting down too?",
    a: "It is not part of the January 14 group on OpenAI's page. The four affected models are gpt-4o, gpt-4o-mini, gpt-4.1 and gpt-4.1-mini, with their dated snapshots.",
  },
  {
    q: "Does the scanner upload my code?",
    a: "No. It downloads the list of retirement dates and compares it with your files on your machine. It is one Python file using only the standard library, so you can read it before you run it.",
  },
];

const change = (from: number, to: number) => `${Math.round((1 - to / from) * 100)}% less`;

export default async function ShutdownPage() {
  const today = new Date().toISOString().slice(0, 10);
  const over = today >= SHUTDOWN;
  const { models } = await getCatalog();
  const find = (name: string) => models.find((m) => m.model_name === name && m.provider === "openai");
  const next = find(REPLACEMENT);
  const watchable = featuredModels(models, today).map((m) => m.model_name);

  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: "GPT-4o and GPT-4.1 shutdown", path: PATH },
  ]);
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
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
        <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">
          {over
            ? "GPT-4o and GPT-4.1 are gone from OpenAI's API"
            : "GPT-4o and GPT-4.1 stop working on January 14"}
        </h1>
        <p className="mt-6 text-base leading-relaxed text-neutral-300 sm:text-lg">
          OpenAI {over ? "turned" : "turns"} off four of the most widely hard-coded models in its API on January
          14, 2027, and calls to them fail from then on. This finds every place your code names one:
        </p>
        <div className="mt-6">
          <CodeBlock code={SCAN_COMMAND} title="Run it in your project folder" />
        </div>
        <p className="mt-3 text-[14px] leading-relaxed text-neutral-400">
          It prints the file and line of each model retiring in the next 30 days. No key and no account, and your
          code stays on your machine.
        </p>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">
          What goes, and what the replacement costs
        </h2>
        <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
          OpenAI recommends <code className="font-mono text-neutral-200">{REPLACEMENT}</code> for all four
          {next ? (
            <>
              {" "}
              at {perMillion(next.input)} in and {perMillion(next.output)} out per million tokens, which is less than
              any of them
            </>
          ) : null}
          .
        </p>
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-140 text-left text-[14px]">
            <thead className="bg-white/3 text-neutral-400">
              <tr>
                <th className="px-4 py-3 font-medium">Model</th>
                <th className="px-4 py-3 text-right font-medium">Input / output per 1M</th>
                <th className="px-4 py-3 text-right font-medium">{REPLACEMENT}: input</th>
                <th className="px-4 py-3 text-right font-medium">Output</th>
              </tr>
            </thead>
            <tbody>
              {GOING.map((g) => {
                const now = find(g.model);
                return (
                  <tr key={g.model} className="border-t border-white/6 align-top">
                    <td className="px-4 py-3">
                      <span className="font-mono text-neutral-100">{g.model}</span>
                      <span className="mt-0.5 block font-mono text-[12px] text-neutral-500">{g.snapshots}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-neutral-400">
                      {now ? `${perMillion(now.input)} / ${perMillion(now.output)}` : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sky-300">
                      {now && next ? change(now.input, next.input) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sky-300">
                      {now && next ? change(now.output, next.output) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] text-neutral-600">
          Dates and replacement from{" "}
          <a href={OPENAI_DEPRECATIONS} className="underline underline-offset-2 hover:text-neutral-300">
            OpenAI&apos;s deprecations page
          </a>
          . List prices from the AgentCost catalog, updated daily.
        </p>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">Renaming the model is not enough</h2>
        <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
          {REPLACEMENT} is a reasoning model and GPT-4o is not. Four things change with it:
        </p>
        <ul className="mb-6 space-y-3 text-[15px] leading-relaxed text-neutral-300">
          <li>
            <strong className="font-medium text-white">It reasons unless told not to.</strong> The default effort is
            medium, and reasoning is billed as output, so a lower price per token can still mean a higher bill.
          </li>
          <li>
            <strong className="font-medium text-white">Tools can stop working.</strong> Chat Completions supports
            function calling on this model only with <code className="font-mono text-[13.5px]">reasoning_effort</code>{" "}
            set to <code className="font-mono text-[13.5px]">none</code>. To reason and call tools, move that call to
            the Responses API.
          </li>
          <li>
            <strong className="font-medium text-white">Sampling settings can be refused.</strong> With reasoning on,
            sending <code className="font-mono text-[13.5px]">temperature</code> or{" "}
            <code className="font-mono text-[13.5px]">top_p</code> can return a 400 error.
          </li>
          <li>
            <strong className="font-medium text-white">Small output limits can cut the answer off.</strong> Reasoning
            tokens count towards the limit, so one that fitted GPT-4o may leave no room for the reply.
          </li>
        </ul>
        <CodeBlock code={MIGRATE} language="python" title="The closest match to a GPT-4o call" />
        <p className="mt-3 text-[12.5px] text-neutral-600">
          From OpenAI&apos;s pages on{" "}
          <a href={OPENAI_LUNA} className="underline underline-offset-2 hover:text-neutral-300">
            {REPLACEMENT}
          </a>{" "}
          and{" "}
          <a href={OPENAI_REASONING} className="underline underline-offset-2 hover:text-neutral-300">
            reasoning models
          </a>
          , read on December 28, 2026.
        </p>

        <h2 id="popular-projects" className="mt-14 mb-3 scroll-mt-24 text-2xl font-bold tracking-tight text-white">
          {defaults.length} popular AI projects still used one by default
        </h2>
        <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
          On December 28 we read the code of {SCAN.scanned} of the {SCAN.attempted} most-starred AI repositories on
          GitHub. {SCAN.inCode} still named one of the four models outside their tests, docs and examples. In the{" "}
          {defaults.length} below, some part of the project calls one unless you choose another model. Defaults age
          quietly, and {defaults.filter((d) => d.tracked).length} of these already had an open issue about the shutdown.
        </p>
        <div className="overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full min-w-160 text-left text-[14px]">
            <thead className="bg-white/3 text-neutral-400">
              <tr>
                <th className="px-4 py-3 font-medium">Project</th>
                <th className="px-4 py-3 font-medium">Where it is used</th>
                <th className="px-4 py-3 font-medium">Model</th>
                <th className="px-4 py-3 font-medium">Issue</th>
              </tr>
            </thead>
            <tbody>
              {defaults.map((d) => (
                <tr key={d.repo} className="border-t border-white/6 align-top">
                  <td className="px-4 py-3 text-neutral-100">{d.repo}</td>
                  <td className="px-4 py-3 text-neutral-400">
                    <a href={codeUrl(d)} className="underline decoration-white/20 underline-offset-2 hover:text-white">
                      {d.where}
                    </a>
                  </td>
                  <td className="px-4 py-3 font-mono text-[13px] text-neutral-400">{d.model}</td>
                  <td className="px-4 py-3 font-mono text-[13px] text-neutral-400">
                    {d.tracked ? (
                      <a href={issueUrl(d)} className="inline-flex items-center gap-1 hover:text-white">
                        #{d.tracked}
                        <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ) : (
                      "None found"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12.5px] leading-relaxed text-neutral-600">
          Repositories tagged ai-agents, llm, agents or rag, written mainly in Python, TypeScript or JavaScript. Each
          project above was checked by reading the code, and links to the version we read, so it may be fixed by now.
          Price lists, token counting, code samples and Azure defaults are not counted. Maintain one of these?{" "}
          <Link href="/contact" className="underline underline-offset-2 hover:text-neutral-300">
            Tell us
          </Link>{" "}
          and we will update the table.
        </p>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">Catch the next one in CI</h2>
        <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
          The scanner knows every announced retirement date in our catalog, across providers. Run weekly and on
          each pull request, it fails the check a month before a model you use goes away, and marks the lines. If
          your docs mention old models on purpose, point it at your source folder instead.
        </p>
        <CodeBlock code={CI} language="yaml" title=".github/workflows/model-retirements.yml" />

        <div className="mt-14">
          <WatchForm alone models={watchable.length ? watchable : FEATURED_MODELS} />
        </div>

        <h2 className="mt-14 mb-5 text-2xl font-bold tracking-tight text-white">Questions</h2>
        <div className="space-y-6">
          {FAQS.map((f) => (
            <div key={f.q}>
              <h3 className="text-[15px] font-medium text-white">{f.q}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-neutral-400">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-white/10 bg-white/3 p-6 sm:p-8">
          <h2 className="text-xl font-bold tracking-tight text-white">See what the switch does to your bill</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-400">
            AgentCost records what every call costs by agent and model, so you can compare the week before the change
            with the week after. Free and open source.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              Start free
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
            <Link
              href="/docs/mcp"
              className="inline-flex items-center rounded-full border border-white/12 px-5 py-2.5 text-[14px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
            >
              Give your coding agent these dates
            </Link>
          </div>
        </div>
      </article>
      <Footer />
    </main>
  );
}
