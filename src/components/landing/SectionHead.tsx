import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────
   The one way a homepage section opens: a quiet
   pill, a large sans heading (an optional second
   line in grey), and at most two lines of copy.
   ───────────────────────────────────────────── */
export function SectionHead({
  label,
  title,
  muted,
  sub,
  align = "center",
  className,
  children,
}: {
  label: string;
  title: ReactNode;
  muted?: ReactNode;
  sub?: ReactNode;
  align?: "center" | "left";
  className?: string;
  children?: ReactNode;
}) {
  const center = align === "center";
  return (
    <div className={cn(center && "text-center", className)}>
      <span className="inline-flex items-center rounded-full border border-white/10 px-3.5 py-1 text-[12.5px] text-neutral-400">
        {label}
      </span>
      <h2
        className={cn(
          "font-display mt-7 text-[2.25rem] font-medium leading-[1.02] tracking-[-0.04em] text-white sm:text-[3.25rem] lg:text-[4rem]",
          center ? "mx-auto max-w-[22ch]" : "max-w-[22ch]",
        )}
      >
        {title}
        {muted && <span className="block text-neutral-500">{muted}</span>}
      </h2>
      {sub && (
        <p className={cn("mt-6 max-w-[48ch] text-[16px] leading-7 text-neutral-400 sm:text-[17px]", center && "mx-auto")}>
          {sub}
        </p>
      )}
      {children}
    </div>
  );
}
