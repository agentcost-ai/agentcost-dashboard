import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { INTEGRATIONS_PATH, integrationGuides } from "@/lib/integration-guides";
import { codingAgentGuides } from "@/lib/coding-agent-guides";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

const TITLE = "AgentCost Integrations: Agent Frameworks and Coding Agents";
const DESCRIPTION =
  "Track LLM cost per agent and run in the OpenAI Agents SDK, LangGraph, the Vercel AI SDK, Claude Code and Codex, plus the OpenAI, Anthropic and Gemini SDKs directly.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: INTEGRATIONS_PATH },
};

const PROVIDERS = [
  { name: "OpenAI (and OpenAI-compatible gateways)", href: "/docs/sdk" },
  { name: "Anthropic", href: "/docs/sdk" },
  { name: "Google Gemini", href: "/docs/sdk" },
  { name: "LangChain", href: "/docs/sdk" },
];

export default function IntegrationsIndex() {
  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: "Integrations", path: INTEGRATIONS_PATH },
  ]);
  const card =
    "block rounded-2xl border border-white/10 bg-white/2 p-5 transition-colors hover:border-white/20";
  return (
    <main className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <Navbar />
      <article className="mx-auto max-w-4xl px-4 pt-32 pb-20 sm:px-6 lg:px-8">
        <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-sky-400/80">Integrations</p>
        <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">
          Cost tracking for the frameworks you build agents with
        </h1>
        <p className="mt-6 text-base leading-relaxed text-neutral-400 sm:text-lg">{DESCRIPTION}</p>

        <h2 className="mt-12 mb-4 text-xl font-semibold text-white">Agent frameworks</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {integrationGuides.map((g) => (
            <Link key={g.slug} href={`${INTEGRATIONS_PATH}/${g.slug}`} className={card}>
              <p className="font-medium text-white">{g.framework}</p>
              <p className="mt-1 text-[13px] text-neutral-500">{g.language}</p>
            </Link>
          ))}
        </div>

        <h2 className="mt-12 mb-4 text-xl font-semibold text-white">Coding agents</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {codingAgentGuides.map((g) => (
            <Link key={g.slug} href={`/${g.slug}`} className={card}>
              <p className="font-medium text-white">{g.product}</p>
              <p className="mt-1 text-[13px] text-neutral-500">One command per machine, or OpenTelemetry</p>
            </Link>
          ))}
        </div>

        <h2 className="mt-12 mb-4 text-xl font-semibold text-white">Model provider SDKs</h2>
        <ul className="space-y-2 text-[15px] text-neutral-300">
          {PROVIDERS.map((p) => (
            <li key={p.name}>
              <Link href={p.href} className="hover:text-sky-300">
                {p.name}
              </Link>
            </li>
          ))}
        </ul>
      </article>
      <Footer />
    </main>
  );
}
