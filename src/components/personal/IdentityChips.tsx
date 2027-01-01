"use client";

import { Check } from "lucide-react";
import type { DeveloperLabel } from "@/lib/personal";
import { cn } from "@/lib/utils";

/** The names on this project's calls. More than one can be the same person. */
export function IdentityChips({
  choices,
  selected,
  onChange,
}: {
  choices: DeveloperLabel[];
  selected: string[];
  onChange: (labels: string[]) => void;
}) {
  // Someone whose last call is older than the list still sees their own label.
  const older = selected.filter((s) => !choices.some((c) => c.label === s));
  const labels = [
    ...choices.filter((c) => c.likely).map((c) => c.label),
    ...older,
    ...choices.filter((c) => !c.likely).map((c) => c.label),
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {labels.map((label) => {
        const on = selected.includes(label);
        return (
          <button
            key={label}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? selected.filter((s) => s !== label) : [...selected, label])}
            className={cn(
              "inline-flex min-h-11 max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition-colors sm:min-h-8",
              on
                ? "border-indigo-300/40 bg-indigo-300/12 text-white"
                : "border-white/10 text-neutral-300 hover:border-white/25 hover:text-white",
            )}
          >
            {on && <Check size={13} aria-hidden className="shrink-0 text-indigo-300" />}
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
