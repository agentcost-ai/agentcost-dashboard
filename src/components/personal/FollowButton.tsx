"use client";

import { Star } from "lucide-react";
import { usePersonal } from "@/contexts/PersonalContext";
import { cn } from "@/lib/utils";

/** Follow an agent: it leads the sidebar, the Overview and the catch-up. */
export function FollowButton({ agent, compact = false }: { agent: string; compact?: boolean }) {
  const { state, isFollowed, toggleFollow } = usePersonal();
  if (!state) return null;
  const on = isFollowed(agent);
  return (
    <button
      type="button"
      onClick={() => toggleFollow(agent)}
      aria-pressed={on}
      aria-label={on ? `Stop following ${agent}` : `Follow ${agent}`}
      title={on ? "Following" : "Follow: leads your sidebar and catch-up"}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center transition-colors",
        compact
          ? "size-8 rounded-lg hover:bg-white/8"
          : "min-h-11 gap-2 rounded-lg border px-3 text-[13px] font-medium sm:min-h-9",
        !compact && (on ? "border-indigo-300/30 bg-indigo-300/10 text-indigo-100" : "border-white/10 text-neutral-300 hover:border-white/20 hover:text-white"),
      )}
    >
      <Star
        size={compact ? 14 : 15}
        strokeWidth={1.75}
        aria-hidden
        className={on ? "fill-indigo-300 text-indigo-300" : "text-neutral-500"}
      />
      {!compact && (on ? "Following" : "Follow")}
    </button>
  );
}
