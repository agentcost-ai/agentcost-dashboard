import { notFound } from "next/navigation";
import { CodingAgentGuidePage, guideMetadata } from "@/components/guides/CodingAgentGuidePage";
import { getCodingAgentGuide } from "@/lib/coding-agent-guides";

const guide = getCodingAgentGuide("claude-code-cost-tracking");

export const metadata = guide ? guideMetadata(guide) : {};

// The session-cost table reads live prices; refresh daily like /llm-pricing.
export const revalidate = 86400;

export default async function Page() {
  if (!guide) notFound();
  return <CodingAgentGuidePage guide={guide} />;
}
