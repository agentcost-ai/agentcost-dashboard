import { findAgentPage, notFoundMarkdown } from "@/lib/agent-content";
import { getCatalog } from "@/lib/catalog";
import { findModelPage, modelPages, perMillion } from "@/lib/model-pages";
import { MODELS_PATH, modelPageContent, modelPageMarkdown } from "@/lib/model-page-content";
import { SITE_URL } from "@/lib/site";

/**
 * The markdown representation of a public page.
 *
 * Reached only by rewrite from middleware.ts when a request negotiated
 * `text/markdown`; nothing links here directly. Unknown paths answer 404 with
 * the recovery block rather than an empty body, so an agent that followed a
 * dead link is told where to look next.
 */

export const revalidate = 3600;

const HEADERS = {
  "Content-Type": "text/markdown; charset=utf-8",
  // Same Vary the HTML variant carries -- without it a CDN can serve one
  // representation to a client that asked for the other.
  Vary: "Accept, Accept-Encoding",
  "Access-Control-Allow-Origin": "*",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug?: string[] }> },
) {
  const { slug } = await params;
  const pathname = `/${(slug ?? []).join("/")}`;

  const page = findAgentPage(pathname);
  const markdown = page?.markdown ?? (await modelMarkdown(pathname));
  if (markdown == null) {
    return new Response(notFoundMarkdown(pathname), {
      status: 404,
      headers: { ...HEADERS, "Cache-Control": "no-store" },
    });
  }

  return new Response(markdown, {
    status: 200,
    headers: {
      ...HEADERS,
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}

/**
 * /llm-pricing and /llm-pricing/{slug} are built from the live catalogue, so they are not
 * in the static registry. Same content as the HTML pages.
 */
async function modelMarkdown(pathname: string): Promise<string | null> {
  const route = pathname.replace(/\/+$/, "");
  if (route !== MODELS_PATH && !route.startsWith(`${MODELS_PATH}/`)) return null;

  const today = new Date().toISOString().slice(0, 10);
  const { models } = await getCatalog();
  const pages = modelPages(models, today);

  if (route === MODELS_PATH) {
    return [
      "# LLM API Pricing: Cost per Token and per Agent Run",
      "",
      "> Current API prices for the models people build agents on, with each model's price across providers, prompt-caching rates and retirement dates. Updated daily.",
      "",
      `Canonical HTML: ${SITE_URL}${MODELS_PATH}`,
      "",
      "| Model | Maker | Input / 1M | Output / 1M | Providers |",
      "|---|---|---|---|---|",
      ...pages.map(
        (p) =>
          `| [${p.name}](${SITE_URL}${MODELS_PATH}/${p.slug}) | ${p.maker} | ${perMillion(p.primary.entry.input)} | ${perMillion(p.primary.entry.output)} | ${p.listings.length} |`,
      ),
      "",
      `Full catalogue (all entries): ${SITE_URL}/docs/models`,
      "",
    ].join("\n");
  }

  const slug = route.slice(MODELS_PATH.length + 1);
  const page = findModelPage(models, slug, today);
  if (!page) return null;
  return modelPageMarkdown(page, modelPageContent(page, pages, today), SITE_URL);
}
