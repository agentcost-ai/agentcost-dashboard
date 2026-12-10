import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { CodeBlock } from "@/components/docs/primitives";
import { INTEGRATIONS_PATH, getIntegrationGuide, integrationGuides } from "@/lib/integration-guides";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return integrationGuides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const g = getIntegrationGuide(slug);
  if (!g) return { title: "Integration Not Found" };
  const path = `${INTEGRATIONS_PATH}/${g.slug}`;
  return {
    title: { absolute: g.title },
    description: g.description,
    alternates: { canonical: path },
    openGraph: { type: "article", url: path, title: g.title, description: g.description },
  };
}

export default async function IntegrationPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const g = getIntegrationGuide(slug);
  if (!g) notFound();
  const path = `${INTEGRATIONS_PATH}/${g.slug}`;

  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: "Integrations", path: INTEGRATIONS_PATH },
    { name: g.framework, path },
  ]);
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: g.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  const others = integrationGuides.filter((o) => o.slug !== g.slug);

  return (
    <main className="min-h-screen bg-[#0a0a0b] text-neutral-100">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(faqLd)} />
      <Navbar />

      <article className="mx-auto max-w-4xl px-4 pt-32 pb-20 sm:px-6 lg:px-8">
        <nav className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-sky-400/80">
          <Link href={INTEGRATIONS_PATH} className="hover:text-sky-300">
            Integrations
          </Link>{" "}
          / {g.language}
        </nav>
        <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-white sm:text-5xl">{g.h1}</h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-neutral-300 sm:text-lg">
          {g.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">Set it up</h2>
        <div className="space-y-5">
          <CodeBlock code={g.install} />
          {g.code.map((c) => (
            <CodeBlock key={c.title} code={c.code} language={c.language} title={c.title} />
          ))}
        </div>

        <h2 className="mt-14 mb-4 text-2xl font-bold tracking-tight text-white">What is recorded</h2>
        <ul className="space-y-3">
          {g.recorded.map((r) => (
            <li key={r} className="flex gap-2.5 text-[15px] text-neutral-300">
              <Check className="mt-1 size-4 shrink-0 text-sky-400" />
              {r}
            </li>
          ))}
        </ul>

        <h2 className="mt-14 mb-4 text-2xl font-bold tracking-tight text-white">Good to know</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {g.notes.map((n) => (
            <div key={n.title} className="rounded-2xl border border-white/10 bg-white/2 p-5">
              <h3 className="text-[15px] font-medium text-white">{n.title}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">{n.body}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-14 mb-5 text-2xl font-bold tracking-tight text-white">Frequently asked questions</h2>
        <div className="space-y-6">
          {g.faqs.map((f) => (
            <div key={f.q}>
              <h3 className="text-[15px] font-medium text-white">{f.q}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">{f.a}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-2xl border border-sky-500/20 bg-sky-500/4 p-6 sm:p-8">
          <h2 className="text-xl font-semibold text-white">Track {g.framework} costs</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-neutral-400">
            Free hosted cloud. The SDKs are open source and MIT licensed.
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
              href={g.language === "TypeScript" ? "/docs/typescript" : "/docs/sdk"}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:border-white/20 hover:text-white"
            >
              SDK reference
            </Link>
          </div>
        </div>

        <div className="mt-12 border-t border-white/6 pt-6">
          <p className="mb-3 text-[13px] text-neutral-500">Other integrations</p>
          <div className="flex flex-wrap gap-3">
            {[
              ...others.map((o) => ({ href: `${INTEGRATIONS_PATH}/${o.slug}`, label: o.framework })),
              { href: "/claude-code-cost-tracking", label: "Claude Code" },
              { href: "/codex-cost-tracking", label: "Codex" },
              { href: "/llm-pricing", label: "LLM API pricing" },
            ].map((l) => (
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
