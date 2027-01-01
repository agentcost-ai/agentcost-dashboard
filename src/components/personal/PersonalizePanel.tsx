"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { FollowButton } from "@/components/personal/FollowButton";
import { IdentityChips } from "@/components/personal/IdentityChips";
import { usePersonal } from "@/contexts/PersonalContext";
import { api } from "@/lib/api";
import { FOCUS_OPTIONS, type DeveloperLabel, type RangeKey } from "@/lib/personal";
import { cn } from "@/lib/utils";

const RANGES: { value: RangeKey; label: string }[] = [
  { value: "24h", label: "24 hours" },
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

function Group({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-white/6 px-6 py-6 last:border-b-0">
      <h3 className="text-[14px] font-medium text-white">{title}</h3>
      {note && <p className="mt-1 text-[12.5px] leading-5 text-neutral-500">{note}</p>}
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function Choice({ on, label, says, onPick }: { on: boolean; label: string; says?: string; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        "flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors",
        on ? "border-indigo-300/40 bg-indigo-300/8" : "border-white/8 hover:border-white/20",
      )}
    >
      <span
        aria-hidden
        className={cn("size-3.5 shrink-0 rounded-full border", on ? "border-[4px] border-indigo-300" : "border-white/25")}
      />
      <span className="min-w-0">
        <span className="block text-[13.5px] text-neutral-100">{label}</span>
        {says && <span className="block text-[12px] text-neutral-500">{says}</span>}
      </span>
    </button>
  );
}

function Panel() {
  const { state, preferences, followed, setPreferences, setIdentities, saveFailed, closePanel } = usePersonal();
  const [choices, setChoices] = useState<DeveloperLabel[]>([]);
  const dialog = useRef<HTMLDivElement>(null);
  const projectId = state?.project_id;

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    api
      .getMyUsage(projectId)
      .then((usage) => {
        if (!cancelled) setChoices(usage?.choices ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  // Focus moves in, stays in, and goes back to where it was.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
      if (event.key !== "Tab" || !dialog.current) return;
      const inside = dialog.current.querySelectorAll<HTMLElement>("button, a[href]");
      const first = inside[0];
      const last = inside[inside.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [closePanel]);

  if (!state) return null;
  const range = preferences.default_range ?? "7d";

  return (
    <div className="fixed inset-0 z-50 flex justify-end print:hidden">
      <div aria-hidden onClick={closePanel} className="absolute inset-0 bg-black/60" />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="personalize-title"
        tabIndex={-1}
        className="relative flex h-dvh w-full max-w-md flex-col border-l border-white/10 bg-[#101013] outline-none"
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/6 px-6 py-5">
          <div>
            <h2 id="personalize-title" className="text-[17px] font-semibold tracking-tight text-white">
              Personalize
            </h2>
            <p className="mt-1 text-[12.5px] text-neutral-500">
              Only for you. Saved to your account, so it is the same on every device.
            </p>
          </div>
          <button
            type="button"
            onClick={closePanel}
            aria-label="Close"
            className="-mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-400 hover:bg-white/5 hover:text-white sm:size-9"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          {saveFailed && (
            <p role="alert" className="mx-6 mt-5 rounded-lg border border-red-900/40 bg-red-950/20 px-3.5 py-2.5 text-[13px] text-red-300">
              That change was not saved. Check your connection and try again.
            </p>
          )}
          <Group
            title="Show first on the Overview"
            note={preferences.focus === null ? "Set from your role in this project until you choose." : undefined}
          >
            <div role="radiogroup" aria-label="Show first on the Overview" className="space-y-2">
              {FOCUS_OPTIONS.map((o) => (
                <Choice
                  key={o.value}
                  on={state.focus === o.value}
                  label={o.label}
                  says={o.says}
                  onPick={() => setPreferences({ focus: o.value })}
                />
              ))}
            </div>
          </Group>

          <Group title="Open every page on the last">
            <div role="radiogroup" aria-label="Default time range" className="grid grid-cols-2 gap-2">
              {RANGES.map((o) => (
                <Choice
                  key={o.value}
                  on={range === o.value}
                  label={o.label}
                  onPick={() => setPreferences({ default_range: o.value })}
                />
              ))}
            </div>
          </Group>

          <Group
            title="You, in this project"
            note={
              state.identity_source === "email"
                ? "Matched to your email address. Change it if that is wrong."
                : "The names on calls that are yours. Pick more than one if you use several machines."
            }
          >
            {choices.length > 0 || state.identities.length > 0 ? (
              <IdentityChips choices={choices} selected={state.identities} onChange={setIdentities} />
            ) : (
              <p className="text-[13px] leading-5 text-neutral-400">
                No call in the last 30 days carries a name. Add <code className="font-mono text-[12px] text-neutral-200">--user</code>{" "}
                when you run <code className="font-mono text-[12px] text-neutral-200">agentcost connect</code>.
              </p>
            )}
          </Group>

          <Group
            title="Agents you follow"
            note="They lead your sidebar and Overview, and smaller changes in them reach your catch-up."
          >
            {followed.length > 0 ? (
              <ul className="divide-y divide-white/5 rounded-xl border border-white/8">
                {followed.map((agent) => (
                  <li key={agent} className="flex items-center justify-between gap-3 py-1.5 pl-3.5 pr-2">
                    <span className="min-w-0 truncate text-[13.5px] text-neutral-200">{agent}</span>
                    <FollowButton agent={agent} compact />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] leading-5 text-neutral-400">
                None yet. Select the star beside an agent on the{" "}
                <Link href="/agents" onClick={closePanel} className="text-neutral-200 underline decoration-white/25 underline-offset-4 hover:text-white">
                  Agents page
                </Link>
                .
              </p>
            )}
          </Group>
        </div>
      </div>
    </div>
  );
}

/** Every personal setting in one place, opened from the Overview and the account menu. */
export function PersonalizePanel() {
  const { panelOpen } = usePersonal();
  return panelOpen ? <Panel /> : null;
}
