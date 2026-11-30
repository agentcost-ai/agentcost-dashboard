"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy } from "lucide-react";
import {
  SCENARIOS,
  type AgentWorkload,
  type ModelRates,
  formatTokens,
  formatUsd,
  monthlyCost,
  runCost,
} from "@/lib/agent-cost";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";

type Props = {
  models: ModelRates[];
  /** Models compared side by side under the result; a subset of `models` is fine. */
  compareModels: ModelRates[];
  defaultModel: string;
};

const RUN_PRESETS = [100, 1_000, 10_000, 100_000];

/* Money with whole dollars once it is large enough that cents are noise. */
const money = (n: number) => (Math.abs(n) >= 1000 ? `$${Math.round(n).toLocaleString("en-US")}` : formatUsd(n));

function NumberField({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  suffix,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  step?: number;
  suffix?: string;
}) {
  return (
    <label className="block rounded-2xl border border-white/8 bg-black/30 px-4 py-3 transition-colors focus-within:border-white/25">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-neutral-300">{label}</span>
        {suffix && <span className="text-[11.5px] text-neutral-600">{suffix}</span>}
      </span>
      <input
        type="number"
        inputMode="numeric"
        className="mt-1 w-full bg-transparent text-[22px] font-medium tracking-[-0.02em] text-white tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          onChange(Number.isFinite(next) ? Math.min(Math.max(next, min), max) : 0);
        }}
      />
      <span className="mt-0.5 block text-[12px] leading-snug text-neutral-500">{hint}</span>
    </label>
  );
}

function Pills<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T | null;
  onChange: (id: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-full border border-white/10 bg-black/30 p-1">
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={cn(
            "shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors",
            o.id === value ? "bg-white text-ink" : "text-neutral-400 hover:text-white",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AgentCostCalculator({ models, compareModels, defaultModel }: Props) {
  const [scenarioId, setScenarioId] = useState<string>("research");
  const [workload, setWorkload] = useState<AgentWorkload>(SCENARIOS[1].workload);
  const [modelName, setModelName] = useState(defaultModel);
  const [runsPerDay, setRunsPerDay] = useState(1000);
  const [copied, setCopied] = useState(false);

  const selected = models.find((m) => m.model_name === modelName) ?? models[0];

  const result = useMemo(() => (selected ? runCost(workload, selected) : null), [workload, selected]);

  const comparison = useMemo(() => {
    const pool = compareModels.some((m) => m.model_name === selected?.model_name)
      ? compareModels
      : selected
        ? [selected, ...compareModels]
        : compareModels;
    return pool
      .map((m) => ({ model: m, total: runCost(workload, m).total }))
      .sort((a, b) => a.total - b.total);
  }, [compareModels, selected, workload]);

  const providers = useMemo(() => {
    const groups = new Map<string, ModelRates[]>();
    for (const m of models) {
      const list = groups.get(m.provider) ?? [];
      list.push(m);
      groups.set(m.provider, list);
    }
    return [...groups.entries()];
  }, [models]);

  const update = (patch: Partial<AgentWorkload>) => {
    setScenarioId("custom");
    setWorkload((current) => ({ ...current, ...patch }));
  };

  if (!selected || !result) {
    return (
      <p className="rounded-[28px] border border-white/8 bg-[#111113] p-8 text-neutral-400">
        Live model pricing is temporarily unavailable. Reload in a minute, or read the rates from{" "}
        <Link href="/docs/models" className="text-white underline underline-offset-4">
          the model catalog
        </Link>
        .
      </p>
    );
  }

  const perMonth = monthlyCost(result.total, runsPerDay);

  // Where one run's money goes: the prompt every step re-sends, the context
  // earlier steps added (the part that grows with the square of the steps),
  // and what the model writes.
  const growthCost = (result.tokens.growthInput * selected.input) / 1000;
  const parts = [
    { key: "base", label: "Base prompt, every step", cost: Math.max(result.inputCost + result.cachedInputCost - growthCost, 0), tone: "bg-neutral-500" },
    { key: "growth", label: "Context re-sent from earlier steps", cost: growthCost, tone: "bg-brand" },
    { key: "output", label: "Output", cost: result.outputCost, tone: "bg-white" },
  ];
  const partsTotal = parts.reduce((sum, p) => sum + p.cost, 0) || 1;

  const analyze = `pip install agentcost && agentcost analyze ./agent --model ${selected.model_name}`;
  const copyAnalyze = async () => {
    try {
      await navigator.clipboard.writeText(analyze);
      setCopied(true);
      track("sdk_install_started", { location: "calculator_analyze" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard refused: the command is still selectable.
    }
  };

  return (
    <div className="overflow-hidden rounded-[28px] border border-white/8 bg-[#111113]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 px-5 py-4 sm:px-8">
        <Pills
          label="Start from a typical agent"
          options={SCENARIOS.map((s) => ({ id: s.id, label: s.name }))}
          value={scenarioId === "custom" ? null : scenarioId}
          onChange={(id) => {
            setScenarioId(id);
            setWorkload(SCENARIOS.find((s) => s.id === id)!.workload);
            track("calculator_scenario", { scenario: id });
          }}
        />
        {scenarioId === "custom" && <span className="text-[12.5px] text-neutral-500">Your own workload</span>}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Inputs */}
        <div className="p-5 sm:p-8">
          <label className="block">
            <span className="text-[13px] text-neutral-300">Model</span>
            <select
              className="mt-2 h-12 w-full rounded-2xl border border-white/10 bg-black/30 px-4 font-mono text-[14px] text-white outline-none transition-colors hover:border-white/20 focus:border-white/30"
              value={selected.model_name}
              onChange={(event) => {
                setModelName(event.target.value);
                track("calculator_model", { model: event.target.value });
              }}
            >
              {providers.map(([provider, list]) => (
                <optgroup key={provider} label={provider}>
                  {list.map((m) => (
                    <option key={m.model_name} value={m.model_name}>
                      {m.model_name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <span className="mt-2 block text-[12px] text-neutral-500 tabular-nums">
              ${(selected.input * 1000).toFixed(2)} in · ${(selected.output * 1000).toFixed(2)} out per 1M tokens
              {selected.cached_input != null && ` · cached $${(selected.cached_input * 1000).toFixed(3)}`}
            </span>
          </label>

          <div className="mt-6">
            <span className="text-[13px] text-neutral-300">Runs per day</span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Pills
                label="Runs per day"
                options={RUN_PRESETS.map((n) => ({ id: n, label: n >= 1000 ? `${n / 1000}k` : String(n) }))}
                value={RUN_PRESETS.includes(runsPerDay) ? runsPerDay : null}
                onChange={setRunsPerDay}
              />
              <input
                type="number"
                inputMode="numeric"
                aria-label="Runs per day, exact"
                className="h-10 w-28 rounded-full border border-white/10 bg-black/30 px-4 text-[13.5px] text-white tabular-nums outline-none focus:border-white/30"
                value={runsPerDay}
                min={0}
                max={10_000_000}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setRunsPerDay(Number.isFinite(n) ? Math.min(Math.max(n, 0), 10_000_000) : 0);
                }}
              />
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <NumberField
              label="Steps per run"
              hint="LLM calls to finish one task."
              value={workload.steps}
              max={500}
              onChange={(steps) => update({ steps })}
            />
            <NumberField
              label="Output / step"
              suffix="tokens"
              hint="What the model writes per call."
              value={workload.outputPerStep}
              max={200_000}
              step={50}
              onChange={(outputPerStep) => update({ outputPerStep })}
            />
            <NumberField
              label="Base prompt"
              suffix="tokens"
              hint="System prompt, tools, task. Sent every step."
              value={workload.baseInputTokens}
              max={2_000_000}
              step={500}
              onChange={(baseInputTokens) => update({ baseInputTokens })}
            />
            <NumberField
              label="Context growth / step"
              suffix="tokens"
              hint="Tool results and prior output added."
              value={workload.growthPerStep}
              max={500_000}
              step={100}
              onChange={(growthPerStep) => update({ growthPerStep })}
            />
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={workload.cachePrefix}
            onClick={() => update({ cachePrefix: !workload.cachePrefix })}
            className="mt-3 flex w-full items-center justify-between gap-4 rounded-2xl border border-white/8 bg-black/30 px-4 py-3 text-left transition-colors hover:border-white/20"
          >
            <span>
              <span className="block text-[13px] text-neutral-300">Prompt caching</span>
              <span className="block text-[12px] text-neutral-500">Serve the base prompt from cache after step 1.</span>
            </span>
            <span className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", workload.cachePrefix ? "bg-brand" : "bg-white/12")}>
              <span
                className={cn(
                  "absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform",
                  workload.cachePrefix ? "translate-x-5.5" : "translate-x-0.5",
                )}
              />
            </span>
          </button>
        </div>

        {/* Result */}
        <div className="border-t border-white/8 bg-black/20 p-5 sm:p-8 lg:border-l lg:border-t-0" aria-live="polite">
          <p className="text-[13px] text-neutral-500">
            <span className="font-mono text-neutral-300">{selected.model_name}</span> ·{" "}
            {runsPerDay.toLocaleString("en-US")} runs a day
          </p>
          <p className="font-display mt-3 text-[3.25rem] font-medium leading-none tracking-[-0.045em] text-white tabular-nums sm:text-[4.25rem]">
            {money(perMonth)}
            <span className="ml-2 text-[1rem] font-normal tracking-normal text-neutral-500">a month</span>
          </p>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/8 px-4 py-3">
              <p className="text-[12px] text-neutral-500">Per run</p>
              <p className="mt-0.5 text-[20px] font-medium text-white tabular-nums">{formatUsd(result.total)}</p>
            </div>
            <div className="rounded-2xl border border-white/8 px-4 py-3">
              <p className="text-[12px] text-neutral-500">Per day</p>
              <p className="mt-0.5 text-[20px] font-medium text-white tabular-nums">{money(result.total * runsPerDay)}</p>
            </div>
          </div>

          <div className="mt-7">
            <div className="flex items-baseline justify-between text-[12.5px]">
              <span className="text-neutral-300">Where one run&apos;s money goes</span>
              <span className="text-neutral-500 tabular-nums">
                {formatTokens(result.tokens.input)} in · {formatTokens(result.tokens.output)} out
              </span>
            </div>
            <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-white/6" aria-hidden>
              {parts.map((p) => (
                <span key={p.key} className={cn("h-full", p.tone)} style={{ width: `${(p.cost / partsTotal) * 100}%` }} />
              ))}
            </div>
            <ul className="mt-3 space-y-1.5 text-[12.5px]">
              {parts.map((p) => (
                <li key={p.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-neutral-400">
                    <span className={cn("size-2 rounded-full", p.tone)} aria-hidden />
                    {p.label}
                  </span>
                  <span className="tabular-nums text-neutral-200">
                    {formatUsd(p.cost)} · {Math.round((p.cost / partsTotal) * 100)}%
                  </span>
                </li>
              ))}
            </ul>
            {growthCost / partsTotal > 0.25 && (
              <p className="mt-4 text-[13px] leading-relaxed text-neutral-400">
                Most of this agent&apos;s cost is context it has already sent. Each extra step costs more than the one
                before it, so trimming tool results or capping steps saves more than a cheaper model.
              </p>
            )}
            {result.cachedBilledAtInputRate && (
              <p className="mt-3 text-[12px] text-neutral-500">
                {selected.model_name} publishes no cached-input rate, so caching saves nothing here.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Same agent, other models */}
      <div className="border-t border-white/8 p-5 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[15px] font-medium text-white">Same agent, other models</p>
          <p className="text-[12.5px] text-neutral-500">Per month at {runsPerDay.toLocaleString("en-US")} runs a day. Click one to switch.</p>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {comparison.map(({ model, total }) => {
            const isSelected = model.model_name === selected.model_name;
            const diff = result.total > 0 ? (total - result.total) / result.total : 0;
            return (
              <li key={model.model_name}>
                <button
                  type="button"
                  onClick={() => {
                    setModelName(model.model_name);
                    track("calculator_model", { model: model.model_name, from: "compare" });
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors",
                    isSelected ? "border-white/40 bg-white/[0.06]" : "border-white/8 hover:border-white/20",
                  )}
                >
                  <span className="min-w-0">
                    <span className={cn("block truncate font-mono text-[12.5px]", isSelected ? "text-white" : "text-neutral-300")}>
                      {model.model_name}
                    </span>
                    <span className="block text-[11.5px] text-neutral-600">{model.provider}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block text-[13.5px] text-white">{money(monthlyCost(total, runsPerDay))}</span>
                    {!isSelected && Math.abs(diff) >= 0.005 && (
                      <span className={cn("block text-[11.5px]", diff < 0 ? "text-brand" : "text-neutral-500")}>
                        {diff < 0 ? "−" : "+"}
                        {Math.round(Math.abs(diff) * 100)}%
                      </span>
                    )}
                    {isSelected && <span className="block text-[11.5px] text-neutral-500">selected</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* From estimate to your own numbers */}
      <div className="grid gap-6 border-t border-white/8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-white">Check this against your own agent, before it ships</p>
          <p className="mt-1 text-[13.5px] text-neutral-400">
            Prices the prompt and tool files your agent sends on every call, on the model above. Add a recorded
            run with <code className="font-mono text-[12.5px] text-neutral-300">--events</code> and{" "}
            <code className="font-mono text-[12.5px] text-neutral-300">--runs-per-day</code> to project it at your
            volume. Runs locally, nothing is sent.
          </p>
          <button
            type="button"
            onClick={copyAnalyze}
            className="group mt-3 flex w-full items-center justify-between gap-3 rounded-full border border-white/10 bg-black/40 py-2 pl-4 pr-2 text-left transition-colors hover:border-white/20"
          >
            <code className="min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[12.5px] text-neutral-200">
              <span className="select-none text-neutral-600">$ </span>
              {analyze}
            </code>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/8 px-3 py-1.5 text-[12px] text-neutral-300 group-hover:bg-white/12">
              {copied ? <Check className="size-3.5 text-emerald-400" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </span>
          </button>
        </div>
        <div className="flex flex-wrap gap-3 lg:flex-col">
          <Link
            href="/auth/register"
            onClick={() => track("click_signup", { location: "calculator" })}
            className="inline-flex items-center justify-center rounded-full bg-brand px-6 py-3 text-[14px] font-medium text-ink transition-colors hover:bg-[#7dd3fc]"
          >
            Measure the real cost, free
          </Link>
          <Link
            href="/docs/cli"
            className="inline-flex items-center justify-center rounded-full border border-white/12 px-6 py-3 text-[14px] font-medium text-neutral-200 transition-colors hover:border-white/25 hover:text-white"
          >
            How analyze works
          </Link>
        </div>
      </div>
    </div>
  );
}
