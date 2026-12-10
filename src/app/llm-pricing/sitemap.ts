import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { modelPages } from "@/lib/model-pages";
import { MODELS_PATH } from "@/lib/model-page-content";
import { SITE_URL } from "@/lib/site";

/**
 * Served at /llm-pricing/sitemap.xml and listed in robots.txt.
 *
 * Separate from the main sitemap because these URLs come from the live
 * catalogue: the main sitemap stays static and testable, and this one follows
 * whichever models currently qualify for a page. lastmod is the model's real
 * last price change, never "today", so Google can trust it.
 */
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const today = new Date().toISOString().slice(0, 10);
  const { models } = await getCatalog();
  const pages = modelPages(models, today);
  const latest = pages.map((p) => p.updatedOn).filter((d): d is string => d != null).sort().at(-1);

  return [
    {
      url: `${SITE_URL}${MODELS_PATH}`,
      ...(latest ? { lastModified: latest } : {}),
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...pages.map((p) => ({
      url: `${SITE_URL}${MODELS_PATH}/${p.slug}`,
      ...(p.updatedOn ? { lastModified: p.updatedOn } : {}),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
