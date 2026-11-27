"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/* ─────────────────────────────────────────────
   Where visitors stop. Fires section_viewed once
   per section per page view, once it has really
   been on screen, and scroll_depth at 25/50/75/
   100%. Renders nothing.
   ───────────────────────────────────────────── */
export function SectionViews() {
  useEffect(() => {
    const seen = new Set<string>();
    const sections = Array.from(document.querySelectorAll<HTMLElement>("section[id]"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).id;
          if (!e.isIntersecting || seen.has(id)) continue;
          // Viewed = 40% of the section on screen, or, for a section taller
          // than the screen, half the screen filled by it.
          const needed = Math.min(e.boundingClientRect.height * 0.4, window.innerHeight * 0.5);
          if (e.intersectionRect.height < needed) continue;
          seen.add(id);
          track("section_viewed", { section: id, order: sections.indexOf(e.target as HTMLElement) + 1 });
          io.unobserve(e.target);
        }
      },
      // Many steps, so a tall section is re-checked as it fills the screen.
      { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1] },
    );
    sections.forEach((s) => io.observe(s));

    const marks = [25, 50, 75, 100];
    const hit = new Set<number>();
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - window.innerHeight;
        if (max <= 0) return;
        const pct = (window.scrollY / max) * 100;
        for (const m of marks) {
          if (pct >= m - 1 && !hit.has(m)) {
            hit.add(m);
            track("scroll_depth", { percent: m });
          }
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return null;
}
