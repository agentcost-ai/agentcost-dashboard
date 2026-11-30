import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pin the workspace root to this app. Left to infer it, Turbopack resolved
  // CSS imports from the parent folder (F:\AgentCost holds the backend, SDK
  // and admin repos side by side) and failed with "Can't resolve
  // 'tailwindcss'", leaving every page unstyled in dev.
  turbopack: { root: path.resolve(__dirname) },
  async rewrites() {
    return [
      // The OpenAPI spec is published at both paths agent tooling looks for.
      // Served from public/ rather than public/api/ so a static file can never
      // shadow (or be shadowed by) the /api route handlers.
      { source: "/api/openapi.yaml", destination: "/openapi.yaml" },
      { source: "/api/openapi.json", destination: "/openapi.json" },
    ];
  },
  async headers() {
    return [
      {
        // /demo is a client-side redirect into the app. The app routes
        // themselves are noindexed by metadata in app/(dashboard)/layout.tsx,
        // which covers new routes automatically; a hand-kept list here had
        // already missed /guardrails and /workflows.
        source: "/demo",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        // Every public page has two representations (HTML and Markdown, chosen
        // in proxy.ts), so a shared cache should key on Accept.
        //
        // Best-effort: under `next start` this lands on static files but NOT on
        // App Router page renders, because base-server.js setVaryHeader writes
        // the RSC Vary last and replaces the key. Vercel applies routing-layer
        // headers at a different point, so it may stick there -- re-check with
        // scripts/verify-agent-endpoints.mjs after a deploy. The markdown branch
        // is a rewrite either way, so the two variants never share a cache key.
        // Excluding /_next/ keeps build assets from being cache-fragmented.
        source: "/((?!_next/).*)",
        headers: [{ key: "Vary", value: "Accept" }],
      },
      {
        // The published spec is meant to be fetched cross-origin by agent
        // tooling, and re-fetched rarely.
        source: "/openapi.:ext(json|yaml)",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" },
        ],
      },
    ];
  },
};

export default nextConfig;
