import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SectionHead } from "./SectionHead";

/* ─────────────────────────────────────────────
   Privacy. The proof is the product's own Events
   log (public/landing/events-log.webp): what a
   call cost and how, with no prompt or response
   in it. Every claim mirrors
   /docs/privacy, which links to the SDK source
   that builds each field.
   ───────────────────────────────────────────── */

const PROOF: Array<[string, string]> = [
  [
    "Verifiable, not promised",
    "The wire payload is documented field by field, and each field links to the open-source SDK line that builds it.",
  ],
  [
    "Hashed, not stored",
    "Duplicate detection uses a SHA-256 digest computed locally from the prompt. Only the one-way digest leaves your process.",
  ],
  [
    "Self-host for zero exposure",
    "The same MIT-licensed stack runs on your infrastructure with Docker. No telemetry, no phone-home.",
  ],
];

export function TrustSection() {
  return (
    <section id="privacy" className="relative py-28 sm:py-36">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHead
          label="Privacy"
          title="Built to know what your agents cost."
          muted="Never what they said."
          sub="The SDK is a metadata-only tracker. Below is the event log as you'd see it: what each call cost, and how. Look for the prompt or the response. Neither is there."
        />

        <div className="mt-16 grid grid-cols-1 gap-4 lg:mt-20 lg:grid-cols-12">
          <figure className="flex min-w-0 flex-col overflow-hidden rounded-[28px] border border-white/8 bg-[#111113] lg:col-span-7">
            <figcaption className="flex items-center justify-between gap-4 p-7 sm:p-9">
              <span>
                <span className="block text-[15px] font-medium text-white">One call, as stored</span>
                <span className="mt-1 block text-[14px] text-neutral-500">
                  Agent, model, tokens, cost, latency, status.
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-[12px] text-neutral-300">
                <span className="size-1.5 rounded-full bg-brand" aria-hidden />
                Events page
              </span>
            </figcaption>
            <div className="mt-auto min-w-0 px-7 sm:px-9">
              <div className="h-[320px] overflow-hidden rounded-t-2xl border-x border-t border-white/10 bg-[#0a0a0b] sm:h-[420px]">
                <img
                  src="/landing/events-log.webp"
                  width={1500}
                  height={1551}
                  alt="The demo project's Events log: agent, model, tokens in and out, cost, latency and status for each call. No prompt or response column."
                  loading="lazy"
                  decoding="async"
                  className="block h-auto w-full"
                />
              </div>
            </div>
          </figure>

          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            {PROOF.map(([title, body]) => (
              <div key={title} className="flex-1 rounded-[22px] border border-white/8 bg-[#111113] px-7 py-6">
                <p className="text-[15px] font-medium text-white">{title}</p>
                <p className="mt-1.5 text-[14px] leading-6 text-neutral-500">{body}</p>
              </div>
            ))}
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/docs/privacy"
                className="inline-flex items-center rounded-full bg-white px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-neutral-200"
              >
                Read the data contract
              </Link>
              <Link
                href="/privacy"
                className="group inline-flex items-center gap-1.5 rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
              >
                Privacy policy
                <ArrowUpRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
