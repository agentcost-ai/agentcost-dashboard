"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Ban, ArrowDownRight, Bell, Eye, Check, Plus, X, Search } from "lucide-react";
import { api, type AgentCompliance, type GuardrailPolicyInput, type LimitMode, type ToolAccessTag } from "@/lib/api";
import { FilterMenu } from "@/components/docs/FilterMenu";
import { Segmented, Toggle, fieldClass, monoFieldClass, buttonPrimary, buttonSecondary, buttonDanger } from "@/components/ui/Panels";
import { formatNumber, formatCurrency, parseApiError, cn } from "@/lib/utils";
import { BREACH_COPY, MODES, MODE_COPY, RUN_KINDS, plural, reachNote } from "./shared";
import { cheaperThan, pricePerMillion, useModelCatalog } from "./useModelCatalog";
import { BreachList, Label, ModelsPanel, RunsPanel, ToolsPanel } from "./DetailPanels";

const NEW_AGENT = "__new__";

const MODE_ICON: Record<LimitMode, typeof Ban> = { block: Ban, downgrade: ArrowDownRight, warn: Bell, observe: Eye };

export interface EditorSeed {
  agent?: AgentCompliance;
  name?: string;
  /** Per-run limits to start from, e.g. the agent's p95. */
  maxToolCalls?: string;
  maxCost?: string;
}

interface Draft {
  agent_name: string;
  isNew: boolean;
  mode: LimitMode;
  fallback: string;
  restrictTools: boolean;
  tools: string[];
  read_only: boolean;
  restrictModels: boolean;
  models: string[];
  maxToolCalls: string;
  maxCost: string;
}

function draftFrom(seed: EditorSeed): Draft {
  const agent = seed.agent;
  const declared = Boolean(agent && agent.status !== "no_guardrail");
  return {
    agent_name: agent?.agent_name ?? seed.name ?? "",
    isNew: !declared,
    mode: declared ? (agent!.mode ?? "observe") : "observe",
    fallback: (declared && agent!.fallback_model) || "",
    restrictTools: declared ? agent!.allowed_tools !== null : false,
    // A new boundary starts from what the agent already uses.
    tools: agent?.allowed_tools ?? [...new Set([...(agent?.observed_tools ?? []), ...(agent?.known_tools ?? [])])].sort(),
    read_only: agent?.read_only ?? false,
    restrictModels: declared ? agent!.allowed_models !== null : false,
    models: agent?.allowed_models ?? agent?.observed_models ?? [],
    maxToolCalls: seed.maxToolCalls ?? agent?.max_tool_calls_per_run?.toString() ?? "",
    maxCost: seed.maxCost ?? agent?.max_cost_per_run_usd?.toString() ?? "",
  };
}

/** The payload, or the reason it cannot be sent yet. */
function payloadOf(d: Draft): GuardrailPolicyInput | string {
  const name = d.agent_name.trim();
  if (!name) return "Choose or name the agent.";
  const maxToolCalls = d.maxToolCalls.trim() ? Number(d.maxToolCalls) : null;
  const maxCost = d.maxCost.trim() ? Number(d.maxCost) : null;
  if (maxToolCalls !== null && (!Number.isInteger(maxToolCalls) || maxToolCalls < 1))
    return "Tool calls per run must be a whole number, at least 1.";
  if (maxCost !== null && (!Number.isFinite(maxCost) || maxCost <= 0)) return "Cost per run must be more than zero.";
  if (d.mode === "downgrade" && !d.fallback.trim()) return "Pick the model to switch to.";
  return {
    agent_name: name,
    allowed_tools: d.restrictTools ? d.tools : null,
    read_only: d.read_only,
    allowed_models: d.restrictModels ? d.models : null,
    max_tool_calls_per_run: maxToolCalls,
    max_cost_per_run_usd: maxCost,
    enabled: true,
    mode: d.mode,
    fallback_model: d.mode === "downgrade" ? d.fallback.trim() : null,
  };
}

function SectionTitle({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15 text-[11px] tabular-nums text-neutral-400">
        {n}
      </span>
      <div>
        <h3 className="text-[14px] font-medium text-white">{title}</h3>
        {hint && <p className="mt-0.5 text-[12.5px] leading-relaxed text-neutral-500">{hint}</p>}
      </div>
    </div>
  );
}

/** Toggleable chips over a known set, plus a way to add a name not seen yet. */
function ChipPicker({
  options,
  selected,
  onChange,
  addLabel,
  describe,
  mono = true,
}: {
  options: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  addLabel: string;
  describe?: (name: string) => string | undefined;
  mono?: boolean;
}) {
  const [adding, setAdding] = useState("");
  const all = [...new Set([...options, ...selected])];
  const toggle = (name: string) =>
    onChange(selected.includes(name) ? selected.filter((s) => s !== name) : [...selected, name]);
  const add = () => {
    const name = adding.trim();
    if (name && !selected.includes(name)) onChange([...selected, name]);
    setAdding("");
  };
  return (
    <div>
      {all.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {all.map((name) => {
            const on = selected.includes(name);
            const note = describe?.(name);
            return (
              <button
                key={name}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(name)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-[12.5px] transition-colors",
                  mono && "font-mono",
                  on
                    ? "border-white/35 bg-white/10 text-white"
                    : "border-white/8 text-neutral-500 line-through decoration-neutral-600 hover:border-white/20 hover:text-neutral-300",
                )}
              >
                {on ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
                {name}
                {note && <span className="font-sans text-[11px] text-neutral-500 no-underline">{note}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-2 flex gap-2">
        <input
          type="text"
          value={adding}
          onChange={(e) => setAdding(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={addLabel}
          className={cn(monoFieldClass, "h-8 text-[12.5px]")}
        />
        <button type="button" onClick={add} disabled={!adding.trim()} className={cn(buttonSecondary, "h-8 px-2.5")} aria-label="Add">
          <Plus size={13} />
        </button>
      </div>
    </div>
  );
}

/** Search the public catalogue for a model name. */
function ModelSearch({ onPick, exclude, placeholder }: { onPick: (name: string) => void; exclude: string[]; placeholder: string }) {
  const catalog = useModelCatalog();
  const [q, setQ] = useState("");
  const matches = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    return catalog.filter((m) => m.name.toLowerCase().includes(term) && !exclude.includes(m.name)).slice(0, 8);
  }, [catalog, q, exclude]);
  return (
    <div className="relative">
      <Search size={13} className="pointer-events-none absolute left-2.5 top-2.5 text-neutral-600" aria-hidden />
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && q.trim()) {
            e.preventDefault();
            onPick(matches[0]?.name ?? q.trim());
            setQ("");
          }
        }}
        placeholder={placeholder}
        className={cn(monoFieldClass, "h-8 pl-8 text-[12.5px]")}
      />
      {matches.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-white/10 bg-[#141418] py-1 shadow-xl">
          {matches.map((m) => (
            <li key={m.name}>
              <button
                type="button"
                onClick={() => {
                  onPick(m.name);
                  setQ("");
                }}
                className="flex w-full cursor-pointer items-center justify-between gap-3 px-3 py-1.5 text-left text-[12.5px] hover:bg-white/5"
              >
                <span className="truncate font-mono text-neutral-200">{m.name}</span>
                <span className="shrink-0 text-[11px] text-neutral-500">{pricePerMillion(m)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface Props {
  seed: EditorSeed;
  agents: AgentCompliance[];
  toolTags: ToolAccessTag[];
  projectId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}

export function RuleEditor({ seed, agents, toolTags, projectId, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(seed));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<AgentCompliance | "loading" | null>(null);
  const catalog = useModelCatalog();

  const agent = agents.find((a) => a.agent_name === draft.agent_name.trim());
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // The 7-day check runs by itself as the rule is edited, for an agent with history.
  const payload = payloadOf(draft);
  const payloadKey = typeof payload === "string" ? null : JSON.stringify(payload);
  const latest = useRef(0);
  useEffect(() => {
    if (!payloadKey || !projectId || !agent) {
      setPreview(null);
      return;
    }
    const ticket = ++latest.current;
    setPreview("loading");
    const timer = setTimeout(async () => {
      try {
        const result = await api.previewGuardrail(projectId, JSON.parse(payloadKey));
        if (ticket === latest.current) setPreview(result);
      } catch {
        if (ticket === latest.current) setPreview(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [payloadKey, projectId, agent]);

  const toolOptions = useMemo(
    () =>
      [
        ...new Set([
          ...(agent?.observed_tools ?? []),
          ...(agent?.known_tools ?? []),
          ...(agent?.allowed_tools ?? []),
        ]),
      ].sort(),
    [agent],
  );
  const callsByTool = useMemo(() => new Map((agent?.tool_usage ?? []).map((t) => [t.tool_name, t.calls])), [agent]);
  const costByModel = useMemo(() => new Map((agent?.model_usage ?? []).map((m) => [m.model, m.cost])), [agent]);
  const writeTools = toolTags.filter((t) => t.access === "write").map((t) => t.tool_name);
  const topModel = agent?.model_usage.slice().sort((a, b) => b.cost - a.cost)[0]?.model;
  const fallbackIdeas = cheaperThan(catalog, topModel);
  const stats = agent?.run_stats;

  async function save() {
    if (typeof payload === "string") {
      setError(payload);
      return;
    }
    if (!projectId) return;
    setSaving(true);
    setError(null);
    try {
      await api.upsertGuardrail(projectId, payload);
      onSaved();
    } catch (err) {
      setError(parseApiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!projectId) return;
    setError(null);
    try {
      await api.deleteGuardrail(projectId, draft.agent_name);
      onSaved();
    } catch (err) {
      setError(parseApiError(err));
    }
  }

  const previewed = preview && preview !== "loading" ? preview : null;
  const wouldCalls = previewed?.breaches.filter((b) => !RUN_KINDS.has(b.kind)).reduce((s, b) => s + b.count, 0) ?? 0;
  const wouldRuns = previewed?.breaches.filter((b) => RUN_KINDS.has(b.kind)).reduce((s, b) => s + b.count, 0) ?? 0;
  const verb =
    draft.mode === "block" ? "stopped" : draft.mode === "downgrade" ? "switched or stopped" : "flagged, and still run";

  return (
    <div className="fixed inset-0 z-60">
      <button type="button" aria-label="Close editor" onClick={onClose} className="absolute inset-0 cursor-default bg-black/60" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="guardrail-editor-title"
        className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col border-l border-white/10 bg-[#0c0c0e] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/6 px-6 py-4">
          <div className="min-w-0">
            <h2 id="guardrail-editor-title" className="text-[16px] font-semibold text-white">
              {draft.isNew ? "Set limits" : "Edit limits"}
              {!draft.isNew && <span className="ml-2 font-mono text-[14px] font-normal text-neutral-400">{draft.agent_name}</span>}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-neutral-500">What this agent may use, and what happens when it tries more.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-neutral-500 hover:bg-white/5 hover:text-white"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </header>

        <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
          {draft.isNew && (
            <div>
              <label className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Agent</label>
              <div className="mt-2 space-y-2">
                <FilterMenu
                  label="Agent"
                  value={agents.some((a) => a.agent_name === draft.agent_name) ? draft.agent_name : NEW_AGENT}
                  options={[NEW_AGENT, ...agents.filter((a) => a.status === "no_guardrail").map((a) => a.agent_name)]}
                  format={(v) => (v === NEW_AGENT ? "An agent not seen yet…" : v)}
                  searchable={agents.length > 6}
                  onChange={(v) => setDraft(draftFrom({ agent: agents.find((a) => a.agent_name === v), name: v === NEW_AGENT ? "" : v }))}
                />
                {!agents.some((a) => a.agent_name === draft.agent_name) && (
                  <input
                    type="text"
                    value={draft.agent_name}
                    onChange={(e) => set({ agent_name: e.target.value })}
                    placeholder="exactly as passed to track_costs.agent()"
                    className={monoFieldClass}
                    autoFocus
                  />
                )}
              </div>
            </div>
          )}

          {/* 1. The consequence, first: it is the decision that matters. */}
          <section className="space-y-3">
            <SectionTitle n={1} title="When a call goes over a limit" />
            <div className="grid gap-2 sm:grid-cols-2">
              {MODES.map((mode) => {
                const Icon = MODE_ICON[mode];
                const on = draft.mode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set({ mode })}
                    className={cn(
                      "flex cursor-pointer gap-3 rounded-lg border p-3 text-left transition-colors",
                      on ? "border-white/40 bg-white/[0.07]" : "border-white/8 hover:border-white/20",
                    )}
                  >
                    <Icon size={16} className={cn("mt-0.5 shrink-0", on ? "text-white" : "text-neutral-500")} aria-hidden />
                    <span>
                      <span className={cn("block text-[13.5px] font-medium", on ? "text-white" : "text-neutral-300")}>
                        {MODE_COPY[mode].label}
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-relaxed text-neutral-500">{MODE_COPY[mode].help}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {draft.mode === "downgrade" && (
              <div className="rounded-lg border border-white/8 bg-white/[0.02] p-3">
                <p className="text-[12.5px] text-neutral-300">Switch to</p>
                {fallbackIdeas.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {fallbackIdeas.map((m) => (
                      <button
                        key={m.name}
                        type="button"
                        onClick={() => set({ fallback: m.name })}
                        className={cn(
                          "cursor-pointer rounded-md border px-2 py-1 text-left text-[12px] transition-colors",
                          draft.fallback === m.name ? "border-white/40 bg-white/10 text-white" : "border-white/8 text-neutral-300 hover:border-white/20",
                        )}
                      >
                        <span className="font-mono">{m.name}</span>
                        <span className="ml-1.5 text-[11px] text-neutral-500">{pricePerMillion(m)}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="mt-2">
                  {draft.fallback && !fallbackIdeas.some((m) => m.name === draft.fallback) && (
                    <p className="mb-2 font-mono text-[12.5px] text-white">{draft.fallback}</p>
                  )}
                  <ModelSearch
                    onPick={(name) => set({ fallback: name })}
                    exclude={[]}
                    placeholder={fallbackIdeas.length ? "or search every model…" : "search models, e.g. mini"}
                  />
                </div>
                {topModel && fallbackIdeas.length > 0 && (
                  <p className="mt-2 text-[11.5px] text-neutral-600">Cheaper than {topModel}, its most expensive model here.</p>
                )}
              </div>
            )}

            <p className="text-[12px] leading-relaxed text-neutral-500">
              {reachNote(draft.agent_name.trim() || "agent")}
            </p>
          </section>

          {/* 2. Tools */}
          <section className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <SectionTitle n={2} title="Tools it may use" hint={draft.restrictTools ? "Crossed-out tools are refused." : undefined} />
              <Segmented<"any" | "only">
                label="Tool limit"
                value={draft.restrictTools ? "only" : "any"}
                onChange={(v) => set({ restrictTools: v === "only" })}
                options={[
                  { value: "any", label: "Any" },
                  { value: "only", label: "Only these" },
                ]}
              />
            </div>
            {draft.restrictTools && (
              <ChipPicker
                options={toolOptions}
                selected={draft.tools}
                onChange={(tools) => set({ tools })}
                addLabel="add a tool it has not used yet"
                describe={(t) => (callsByTool.get(t) ? `${formatNumber(callsByTool.get(t)!)}×` : undefined)}
              />
            )}
            <div className="flex items-center justify-between gap-4 rounded-lg border border-white/6 px-3 py-2.5">
              <div>
                <p className="text-[13px] text-neutral-200">Read-only</p>
                <p className="text-[12px] text-neutral-500">
                  {writeTools.length > 0
                    ? `Refuses tools tagged as writing: ${writeTools.slice(0, 4).join(", ")}${writeTools.length > 4 ? "…" : ""}.`
                    : "Refuses tools tagged as writing. None are tagged yet: tag them under Tool access."}
                </p>
              </div>
              <Toggle label="Read-only agent" checked={draft.read_only} onChange={(v) => set({ read_only: v })} />
            </div>
          </section>

          {/* 3. Models */}
          <section className="space-y-3">
            <div className="flex items-start justify-between gap-4">
              <SectionTitle n={3} title="Models it may use" hint={draft.restrictModels ? "Crossed-out models are refused." : undefined} />
              <Segmented<"any" | "only">
                label="Model limit"
                value={draft.restrictModels ? "only" : "any"}
                onChange={(v) => set({ restrictModels: v === "only" })}
                options={[
                  { value: "any", label: "Any" },
                  { value: "only", label: "Only these" },
                ]}
              />
            </div>
            {draft.restrictModels && (
              <>
                <ChipPicker
                  options={agent?.observed_models ?? []}
                  selected={draft.models}
                  onChange={(models) => set({ models })}
                  addLabel="type an exact model name"
                  describe={(m) => (costByModel.get(m) ? formatCurrency(costByModel.get(m)!) : undefined)}
                />
                <ModelSearch
                  onPick={(name) => !draft.models.includes(name) && set({ models: [...draft.models, name] })}
                  exclude={draft.models}
                  placeholder="or search the catalogue to allow a model"
                />
              </>
            )}
          </section>

          {/* 4. Per run */}
          <section className="space-y-3">
            <SectionTitle
              n={4}
              title="How much one run may do"
              hint="A run is the calls inside one workflow() or one coding-agent session. Blank means no limit."
            />
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[12.5px] text-neutral-300">Tool calls</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  inputMode="numeric"
                  value={draft.maxToolCalls}
                  onChange={(e) => set({ maxToolCalls: e.target.value })}
                  placeholder="no limit"
                  className={cn(fieldClass, "mt-1 tabular-nums")}
                />
              </label>
              <label className="block">
                <span className="text-[12.5px] text-neutral-300">Cost (USD)</span>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  inputMode="decimal"
                  value={draft.maxCost}
                  onChange={(e) => set({ maxCost: e.target.value })}
                  placeholder="no limit"
                  className={cn(fieldClass, "mt-1 tabular-nums")}
                />
              </label>
            </div>
            {stats && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-neutral-500">
                <span>
                  Its runs so far: 95% used up to {formatNumber(Math.ceil(stats.p95_tool_calls))} tool calls and {formatCurrency(stats.p95_cost)}; the
                  largest used {formatNumber(stats.max_tool_calls)} and {formatCurrency(stats.max_cost)}.
                </span>
                <button
                  type="button"
                  onClick={() =>
                    set({
                      maxToolCalls: String(Math.max(1, Math.ceil(stats.p95_tool_calls))),
                      maxCost: String(Math.max(0.01, Math.ceil(stats.p95_cost * 100) / 100)),
                    })
                  }
                  className="cursor-pointer text-neutral-300 underline decoration-white/20 underline-offset-2 hover:text-white"
                >
                  Use these
                </button>
              </div>
            )}
          </section>

          {/* The check against history */}
          <section
            aria-live="polite"
            className={cn(
              "rounded-lg border px-4 py-3",
              previewed && (wouldCalls || wouldRuns) ? "border-amber-500/25 bg-amber-500/[0.04]" : "border-white/8 bg-white/[0.02]",
            )}
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">Against the last 7 days</p>
            {!agent ? (
              <p className="mt-1.5 text-[12.5px] text-neutral-500">No history for this agent yet, so there is nothing to check against.</p>
            ) : typeof payload === "string" ? (
              <p className="mt-1.5 text-[12.5px] text-neutral-500">{payload}</p>
            ) : preview === "loading" ? (
              <p className="mt-1.5 text-[12.5px] text-neutral-500">Checking…</p>
            ) : !previewed ? (
              <p className="mt-1.5 text-[12.5px] text-neutral-500">Could not check right now.</p>
            ) : wouldCalls + wouldRuns === 0 ? (
              <p className="mt-1.5 text-[13px] text-neutral-200">Nothing this agent did would have broken these limits.</p>
            ) : (
              <>
                <p className="mt-1.5 text-[13px] text-neutral-100">
                  {wouldCalls > 0 && `${formatNumber(wouldCalls)} ${plural(wouldCalls, "call")}`}
                  {wouldCalls > 0 && wouldRuns > 0 && " and "}
                  {wouldRuns > 0 && `${formatNumber(wouldRuns)} ${plural(wouldRuns, "run")}`} would have been {verb}.
                </p>
                <ul className="mt-2 space-y-1 text-[12.5px] text-neutral-400">
                  {previewed.breaches.map((b) => (
                    <li key={`${b.kind}-${b.subject}`}>
                      <span className="tabular-nums text-neutral-200">{formatNumber(b.count)}</span> · {BREACH_COPY[b.kind]}
                      {!RUN_KINDS.has(b.kind) && <span className="font-mono text-neutral-300"> {b.subject}</span>}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {agent && agent.total_calls > 0 && (
            <details className="group rounded-lg border border-white/8">
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] text-neutral-300 hover:text-white">
                What it did in this period
                <span className="text-[12px] text-neutral-500 group-open:hidden">
                  {formatNumber(agent.total_calls)} {plural(agent.total_calls, "call")} · {formatCurrency(agent.total_cost)}
                </span>
              </summary>
              <div className="space-y-6 border-t border-white/6 px-4 py-4">
                <ToolsPanel agent={agent} />
                <ModelsPanel agent={agent} />
                <RunsPanel
                  agent={agent}
                  onSuggest={(s) =>
                    set({
                      maxToolCalls: String(Math.max(1, Math.ceil(s.p95_tool_calls))),
                      maxCost: String(Math.max(0.01, Math.ceil(s.p95_cost * 100) / 100)),
                    })
                  }
                />
                {agent.breaches.length > 0 && (
                  <div>
                    <Label>Breaches</Label>
                    <div className="mt-2">
                      <BreachList agent={agent} />
                    </div>
                  </div>
                )}
              </div>
            </details>
          )}

          {error && (
            <div className="rounded-lg border border-red-900/40 bg-red-950/20 px-4 py-3 text-[13px] text-red-300">{error}</div>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-white/6 px-6 py-4">
          {!draft.isNew ? (
            <button type="button" onClick={remove} className={buttonDanger}>
              Remove limits
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className={buttonSecondary}>
              Cancel
            </button>
            <button type="button" onClick={save} disabled={saving || !projectId} className={buttonPrimary}>
              {saving ? "Saving…" : draft.mode === "block" || draft.mode === "downgrade" ? "Save and enforce" : "Save"}
            </button>
          </div>
        </footer>
      </aside>
    </div>
  );
}
