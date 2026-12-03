"use client";

import { useEffect, useState } from "react";

export interface CatalogModel {
  name: string;
  provider: string;
  /** USD per 1,000 tokens. */
  input: number;
  output: number;
}

let cached: Promise<CatalogModel[]> | null = null;

/** The public catalogue, served same-origin and cached by the edge for a day.
 *  Chat models only, no retired ones; loaded once per tab. */
function loadCatalog(): Promise<CatalogModel[]> {
  if (!cached) {
    cached = fetch("/api/v1/pricing")
      .then((r) => (r.ok ? r.json() : { pricing: {} }))
      .then((data: { pricing?: Record<string, { input?: number; output?: number; provider?: string; mode?: string | null; deprecation_date?: string | null }> }) => {
        const today = new Date().toISOString().slice(0, 10);
        return Object.entries(data.pricing ?? {})
          .filter(([, p]) => (p.mode ?? "chat") === "chat" && !(p.deprecation_date && p.deprecation_date < today))
          .map(([name, p]) => ({
            name,
            provider: p.provider ?? "unknown",
            input: p.input ?? 0,
            output: p.output ?? 0,
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
      })
      .catch(() => {
        cached = null;
        return [];
      });
  }
  return cached;
}

export function useModelCatalog(): CatalogModel[] {
  const [models, setModels] = useState<CatalogModel[]>([]);
  useEffect(() => {
    let live = true;
    loadCatalog().then((m) => live && setModels(m));
    return () => {
      live = false;
    };
  }, []);
  return models;
}

/** Cheaper models from the same provider, closest in price first: the
 *  sensible things to switch an expensive call to. */
export function cheaperThan(catalog: CatalogModel[], model: string | undefined, limit = 4): CatalogModel[] {
  if (!model) return [];
  const current = catalog.find((m) => m.name === model);
  if (!current) return [];
  return catalog
    .filter(
      (m) =>
        m.provider === current.provider &&
        m.name !== current.name &&
        !m.name.includes("/") === !current.name.includes("/") &&
        m.output > 0 &&
        m.output < current.output,
    )
    .sort((a, b) => b.output - a.output)
    .slice(0, limit);
}

export function pricePerMillion(m: CatalogModel): string {
  const fmt = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(2).replace(/\.00$/, "") : n.toFixed(2));
  return `$${fmt(m.input * 1000)} / $${fmt(m.output * 1000)} per 1M`;
}
