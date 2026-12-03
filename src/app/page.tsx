import type { Metadata } from "next";
import { Navbar } from "@/components/landing/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { TrustedBySection } from "@/components/landing/TrustedBySection";
import { EvidenceLedgerSection } from "@/components/landing/EvidenceLedgerSection";
import { LimitsSection } from "@/components/landing/LimitsSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { TrySection, type TeamSnapshot } from "@/components/landing/TrySection";
import { IntegrationSection } from "@/components/landing/IntegrationSection";
import { WeekOneSection, type Finding } from "@/components/landing/WeekOneSection";
import { TrustSection } from "@/components/landing/TrustSection";
import { FAQSection } from "@/components/landing/FAQSection";
import { faqs } from "@/components/landing/faq-data";
import { CTASection } from "@/components/landing/CTASection";
import { Footer } from "@/components/landing/Footer";
import { SectionViews } from "@/components/landing/SectionViews";
import { getCatalog } from "@/lib/catalog";
import { FEATURED_MODELS, featuredModels } from "@/lib/agent-cost";
import { demoAgentSummaries } from "@/lib/demo/demoAgents";
import { demoOptimizationSummary, demoOverview } from "@/lib/demo/demoData";

export const metadata: Metadata = {
  // `absolute` opts out of the root title.template — the homepage title is
  // already brand-first and must not become "AgentCost — … | AgentCost".
  title: { absolute: "AgentCost: Open-Source LLM Cost Tracking for AI Agents" },
  alternates: { canonical: "/" },
};

// Live model prices for the "Try it" estimator, refreshed daily like
// /ai-agent-cost-calculator. An empty catalogue degrades to a calculator link.
export const revalidate = 86400;

const FLAG_KINDS = new Set(["repeated_work", "failed_spend", "breach"]);

/** A week of the demo project: the same numbers /demo shows. */
function teamSnapshot(): TeamSnapshot {
  const overview = demoOverview("7d");
  const agents = demoAgentSummaries("7d", 6);
  const prev = overview.previous_total_cost;
  return {
    total: overview.total_cost,
    change: prev ? ((overview.total_cost - prev) / prev) * 100 : null,
    agents: agents.map((a) => {
      const s = a.signal;
      const parts = [s.title, s.detail].filter(Boolean).join(": ");
      const amount = s.amount ? `, $${s.amount.toFixed(2)} this week` : "";
      return {
        name: a.agent_name,
        cost: a.total_cost,
        change: a.cost_change_percent,
        note: FLAG_KINDS.has(s.kind) ? `${parts}${amount}.` : null,
      };
    }),
  };
}

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

/**
 * The week-one cards: the findings the demo project raises right now, read
 * from the same generators /demo uses, so a visitor can check each one there.
 * A signal the demo stops producing simply drops its card.
 */
function weekOneFindings(): Finding[] {
  const agents = demoAgentSummaries("7d", 50);
  const opt = demoOptimizationSummary();
  const out: Finding[] = [];

  if (opt.total_potential_savings_monthly > 0) {
    out.push({
      figure: `${usd(opt.total_potential_savings_monthly)}`,
      caption: `a month in savings across ${opt.suggestion_count} suggestions: ${Math.round(opt.total_potential_savings_percent)}% of the project's spend, each with the change to make.`,
      where: "whole project",
      by: "Optimizations",
    });
  }

  const spike = [...agents].sort((a, b) => (b.cost_change_percent ?? -1e9) - (a.cost_change_percent ?? -1e9))[0];
  if (spike?.cost_change_percent && spike.cost_change_percent > 5) {
    out.push({
      figure: `+${Math.round(spike.cost_change_percent * 10) / 10}%`,
      caption: `week on week for ${spike.agent_name}, the fastest-growing line on the bill.`,
      where: spike.agent_name,
      by: "Agents",
    });
  }

  for (const a of agents) {
    const s = a.signal;
    if (s.kind === "repeated_work") {
      const runs = s.detail?.match(/^([\d,]+) runs/)?.[1];
      if (runs)
        out.push({
          figure: runs,
          caption: `runs re-ran a call they had already made, word for word${s.amount ? `: $${s.amount.toFixed(2)} this week for nothing new` : ""}.`,
          where: a.agent_name,
          by: "Repeated work",
        });
    } else if (s.kind === "failed_spend") {
      const share = s.title.match(/^([\d.]+%)/)?.[1];
      if (share)
        out.push({
          figure: share,
          caption: `of calls fail and are billed anyway${s.detail ? `: ${s.detail}` : ""} this week.`,
          where: a.agent_name,
          by: "Failed spend",
        });
    } else if (s.kind === "classification") {
      const max = s.detail?.match(/above (\d+) tokens across (\d+) calls/);
      if (max)
        out.push({
          figure: `${max[1]} tok`,
          caption: `the longest answer in ${Number(max[2]).toLocaleString("en-US")} calls. It classifies; it never needed a model priced to write.`,
          where: a.agent_name,
          by: "Model fit",
        });
    } else if (s.kind === "breach" && s.detail?.includes("read-only")) {
      const n = s.title.match(/^(\d+)/)?.[1];
      if (n)
        out.push({
          figure: n,
          caption: `guardrail breaches this week: ${s.detail}.`,
          where: a.agent_name,
          by: "Guardrails",
        });
    }
  }
  return out.slice(0, 6);
}

// Server component so the full marketing page (headline, H1, copy) is in the
// server-rendered HTML for crawlers. The sections are client components and
// render fine underneath. Do NOT gate this behind an auth/loading spinner —
// that would ship an empty page to search engines.
export default async function LandingPage() {
  const today = new Date().toISOString().slice(0, 10);
  const { models } = await getCatalog();
  const featured = featuredModels(models, today);
  const team = teamSnapshot();

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs
      .flatMap((group) => group.questions)
      .map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
  };

  return (
    // overflow-x-clip, not -hidden: hidden makes this div a scroll container,
    // which silently breaks position: sticky in the How it works section.
    <div className="min-h-screen overflow-x-clip bg-[#0a0a0b] text-neutral-100">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
      />
      <SectionViews />
      <Navbar />
      <HeroSection />
      <TrySection models={featured} team={team} />
      <TrustedBySection />
      <EvidenceLedgerSection />
      <FeaturesSection />
      <LimitsSection />
      <WeekOneSection findings={weekOneFindings()} />
      <IntegrationSection />
      <TrustSection />
      <FAQSection />
      <CTASection models={featured.length ? featured.map((m) => m.model_name) : FEATURED_MODELS} />
      <Footer />
    </div>
  );
}
