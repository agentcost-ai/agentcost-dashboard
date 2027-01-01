import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { CodeBlock } from "@/components/docs/primitives";
import { PR_EXAMPLE } from "@/lib/pr-example";
import { breadcrumbList, jsonLd } from "@/lib/structured-data";

const PATH = "/ai-cost-per-pull-request";
const TITLE = "AI Cost per Pull Request for Claude Code and Codex";
const DESCRIPTION =
  "One command adds up the Claude Code and Codex calls behind a branch and puts the total on its pull request. No account and no server: it reads the logs already on your machine. Free and open source.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | AgentCost` },
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: PATH, title: TITLE, description: DESCRIPTION },
};

const COMMANDS = `pip install agentcost

agentcost pr          # what this branch cost, printed here
agentcost pr --post   # the same, as a comment on its pull request`;

const FAQS = [
  {
    q: "Do I need an account?",
    a: "No. agentcost pr reads the session logs on your machine and prints the result. Posting uses the GitHub CLI you are already signed in to. Nothing goes to AgentCost: the only request it makes to us downloads the public price list, once a day.",
  },
  {
    q: "Does the comment show my prompts or code?",
    a: "No. It holds totals: sessions, calls, tokens and cost for each model. Prompts, replies, file names, folder names and session titles are left out.",
  },
  {
    q: "I am on a subscription. What does the cost mean?",
    a: "It is what the same usage would have cost at API list prices. The comment says so when Claude Code or Codex runs on a plan, because it is a measure of usage and not a bill.",
  },
  {
    q: "What if several people work on one pull request?",
    a: "Each person's machine only knows its own sessions, so each gets one comment, which is updated rather than repeated.",
  },
  {
    q: "Why is the number lower than I expected?",
    a: "Claude Code deletes its logs after 30 days unless you change that, so older work on a long-lived branch is missing. Sessions on another machine, and agents other than Claude Code and Codex, are not counted either.",
  },
  {
    q: "Does it work with GitLab or Bitbucket?",
    a: "Printing works in any git repository. Posting is for GitHub; elsewhere, agentcost pr --markdown prints the comment for you to paste or send from a script.",
  },
];

function ExampleComment() {
  return (
    <figure>
      <div className="overflow-hidden rounded-xl border border-white/12 bg-[#0d1117] text-[14px] text-[#e6edf3]">
        <div className="border-b border-white/10 bg-[#151b23] px-4 py-2.5 text-[13px] text-[#9198a1]">
          <span className="font-semibold text-[#e6edf3]">you</span> commented
        </div>
        <div className="p-4 sm:p-5">
          <p className="border-b border-white/10 pb-2 text-[17px] font-semibold sm:text-[19px]">
            AI cost of this pull request: {PR_EXAMPLE.total}
          </p>
          <p className="mt-4">{PR_EXAMPLE.summary}</p>
          <div className="mt-4 overflow-x-auto">
            <table className="text-left">
              <thead>
                <tr>
                  {["Agent", "Model", "Calls", "Cost"].map((h, i) => (
                    <th key={h} className={`border border-white/12 px-3 py-1.5 font-semibold ${i > 1 ? "text-right" : ""}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PR_EXAMPLE.rows.map((r) => (
                  <tr key={r.agent + r.model}>
                    <td className="whitespace-nowrap border border-white/12 px-3 py-1.5">{r.agent}</td>
                    <td className="border border-white/12 px-3 py-1.5">
                      <code className="whitespace-nowrap rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[12px]">{r.model}</code>
                    </td>
                    <td className="border border-white/12 px-3 py-1.5 text-right tabular-nums">{r.calls}</td>
                    <td className="border border-white/12 px-3 py-1.5 text-right tabular-nums">{r.cost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4">
            <span className="font-semibold">Spent on:</span> {PR_EXAMPLE.spentOn}
          </p>
          <p className="mt-4 text-[12px] text-[#9198a1]">
            At API list prices. Counted on the author&apos;s machine by AgentCost; prompts and code are not included.
          </p>
        </div>
      </div>
      <figcaption className="mt-3 text-[12.5px] text-neutral-600">
        An example branch, as the command prints it.
      </figcaption>
    </figure>
  );
}

export default function PullRequestCostPage() {
  const crumbs = breadcrumbList([
    { name: "AgentCost", path: "/" },
    { name: TITLE, path: PATH },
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
          See what each pull request cost in AI
        </h1>
        <p className="mt-6 text-base leading-relaxed text-neutral-300 sm:text-lg">
          One command adds up the Claude Code and Codex calls behind a branch and puts the total on its pull
          request. There is no account and no server. It reads the logs those tools already keep on your machine.
        </p>
        <div className="mt-6">
          <CodeBlock code={COMMANDS} title="Run it on the pull request's branch" />
        </div>

        <div className="mt-10">
          <ExampleComment />
        </div>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">Keep it current</h2>
        <p className="mb-5 text-[15px] leading-relaxed text-neutral-400">
          Switch it on for a repository, and whenever an agent finishes a turn on a branch with an open pull
          request, the same comment is updated. Other repositories are left alone.
        </p>
        <CodeBlock code="agentcost pr --auto on" />

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">What it counts</h2>
        <ul className="list-disc space-y-3 pl-5 text-[15px] leading-relaxed text-neutral-300 marker:text-neutral-600">
          <li>
            Every call made inside the repository while the branch was checked out. Git&apos;s own history of
            checkouts decides that, so it is right for worktrees and for Codex, which only logs the branch a session
            started on.
          </li>
          <li>
            The planning just before the branch existed: calls from the same session on the base branch, since the
            last commit there and at most a day back. The comment shows that part separately.
          </li>
          <li>
            Each call once, even when a resumed session copies its history. If a branch name is reused, counting
            starts after its last merge.
          </li>
          <li>
            Prices for each model, including cached input and cache writes, from the same{" "}
            <Link href="/llm-pricing" className="text-white underline decoration-white/30 underline-offset-2 hover:decoration-white">
              catalog
            </Link>{" "}
            the rest of AgentCost uses.
          </li>
        </ul>

        <h2 className="mt-14 mb-3 text-2xl font-bold tracking-tight text-white">Why per pull request</h2>
        <p className="text-[15px] leading-relaxed text-neutral-400">
          A monthly invoice says what AI coding cost. It does not say what the money bought. Teams have started to
          divide one by the other: Jellyfish{" "}
          <a
            href="https://jellyfishresearch.substack.com/p/tokens-are-the-cheap-part"
            className="text-neutral-200 underline decoration-white/30 underline-offset-2 hover:text-white"
          >
            put AI at about 2.5% of the cost of a merged pull request
          </a>{" "}
          in November 2026 across more than 1,300 companies, and one 1,000-engineer firm{" "}
          <a
            href="https://www.digiusher.com/blog/dollar5255-per-merged-pull-request-how-one-1000-engineer-firm-priced-its-own-ai-spend/"
            className="text-neutral-200 underline decoration-white/30 underline-offset-2 hover:text-white"
          >
            put its own AI spend at $52.55 for each one it merged
          </a>
          . An average hides the few that cost far more than the rest. A number on each pull request shows them,
          while the author still remembers why.
        </p>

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
          <h2 className="text-xl font-bold tracking-tight text-white">Want the whole team in one place?</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-neutral-400">
            Connect each machine to a free AgentCost project to see spend by developer, session and model, and stop
            a session that passes the limit you set.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              Start free
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
            <a
              href="https://github.com/agentcost-ai/agentcost-sdk"
              className="inline-flex items-center rounded-full border border-white/12 px-5 py-2.5 text-[14px] font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
            >
              Read the source
            </a>
          </div>
        </div>
      </article>
      <Footer />
    </main>
  );
}
