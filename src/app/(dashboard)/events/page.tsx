"use client";

import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/Card";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { api, Event } from "@/lib/api";
import {
  formatCurrency,
  formatNumber,
  formatLatency,
  formatRelativeTime,
} from "@/lib/utils";
import { List, RefreshCw, Filter, X, Wrench } from "lucide-react";
import {
  useApiConfiguration,
  OnboardingScreen,
  LoadingSpinner,
} from "@/hooks/useApiConfiguration";

export default function EventsPage() {
  const { isConfigured } = useApiConfiguration();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Filters
  const [agentFilter, setAgentFilter] = useState("");
  const [modelFilter, setModelFilter] = useState("");
  const [agentOptions, setAgentOptions] = useState<string[]>([]);
  const [modelOptions, setModelOptions] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const pageSize = 50;

  // Fetch distinct agent names and models for filter dropdowns
  const fetchFilterOptions = useCallback(async () => {
    try {
      // Fetch a larger batch of events to extract unique values
      const allEvents = await api.getEvents(1000, 0);
      const agents = [...new Set(allEvents.map((e) => e.agent_name))].sort();
      const models = [...new Set(allEvents.map((e) => e.model))].sort();
      setAgentOptions(agents);
      setModelOptions(models);
    } catch {
      // Silently fail - filters just won't have options
    }
  }, []);

  const fetchData = useCallback(async () => {
    if (!api.hasProjectAccess()) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const [eventsData, countData] = await Promise.all([
        api.getEvents(
          pageSize,
          page * pageSize,
          agentFilter || undefined,
          modelFilter || undefined,
        ),
        api.getEventCount(),
      ]);

      setEvents(eventsData);
      setTotalCount(countData.count);
      setShowOnboarding(false);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch data";
      if (
        errorMessage.includes("401") ||
        errorMessage.includes("Invalid API key")
      ) {
        setShowOnboarding(true);
        setError(null);
      } else {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  }, [page, agentFilter, modelFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (api.hasProjectAccess()) {
      fetchFilterOptions();
    }
  }, [fetchFilterOptions]);

  // Reset page when filters change
  useEffect(() => {
    setPage(0);
  }, [agentFilter, modelFilter]);

  // Show onboarding if not configured or invalid API key
  if (isConfigured === false || showOnboarding) return <OnboardingScreen />;
  if (isConfigured === null) return <LoadingSpinner />;

  const totalPages = Math.ceil(totalCount / pageSize);
  const hasActiveFilters = agentFilter || modelFilter;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Events</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Raw event log of all LLM calls
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex min-h-11 items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors sm:min-h-0 ${
              hasActiveFilters
                ? "border-primary-600 bg-primary-900/30 text-primary-400"
                : "border-neutral-700 bg-neutral-800/50 text-neutral-200 hover:border-neutral-600 hover:bg-neutral-800"
            }`}
          >
            <Filter size={16} />
            Filters
            {hasActiveFilters && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-semibold text-neutral-900">
                {(agentFilter ? 1 : 0) + (modelFilter ? 1 : 0)}
              </span>
            )}
          </button>
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-neutral-700 bg-neutral-800/50 px-4 py-2 text-sm font-medium text-neutral-200 hover:border-neutral-600 hover:bg-neutral-800 disabled:opacity-50 sm:min-h-0"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <Card>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-50 flex-1">
              <label className="mb-1.5 block text-sm font-medium text-neutral-300">
                Agent Name
              </label>
              <select
                value={agentFilter}
                onChange={(e) => setAgentFilter(e.target.value)}
                className="w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-neutral-200 focus:border-primary-500 focus:outline-none"
              >
                <option value="">All Agents</option>
                {agentOptions.map((agent) => (
                  <option key={agent} value={agent}>
                    {agent}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-50 flex-1">
              <label className="mb-1.5 block text-sm font-medium text-neutral-300">
                Model
              </label>
              <select
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
                className="w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-sm text-neutral-200 focus:border-primary-500 focus:outline-none"
              >
                <option value="">All Models</option>
                {modelOptions.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>
            {hasActiveFilters && (
              <button
                onClick={() => {
                  setAgentFilter("");
                  setModelFilter("");
                }}
                className="flex items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-800/50 px-3 py-2 text-sm text-neutral-400 hover:border-neutral-600 hover:text-neutral-200"
              >
                <X size={14} />
                Clear
              </button>
            )}
          </div>
        </Card>
      )}

      {/* Error State */}
      {error && (
        <Card className="border-red-900/50 bg-red-950/20">
          <p className="text-red-400">{error}</p>
        </Card>
      )}

      {/* Stats */}
      <Card>
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-900/30 text-primary-400">
            <List size={24} />
          </div>
          <div>
            <p className="text-sm text-neutral-400">Total Events</p>
            <p className="text-2xl font-semibold text-white">
              {formatNumber(totalCount)}
            </p>
          </div>
        </div>
      </Card>

      {/* Events Table */}
      <Card padding="none">
        <div className="border-b border-neutral-800 px-4 py-4 sm:px-6">
          <h3 className="text-lg font-medium text-white">Event Log</h3>
        </div>
        {loading ? (
          <div className="p-6">
            <TableSkeleton rows={10} />
          </div>
        ) : events.length > 0 ? (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Workflow / Step</TableHead>
                  <TableHead>Model</TableHead>
                  <TableHead className="text-right">
                    <span title="Input tokens / Output tokens">
                      Tokens (In/Out)
                    </span>
                  </TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Latency</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell>
                      <span
                        className="text-neutral-400"
                        title={new Date(event.timestamp).toLocaleString()}
                      >
                        {formatRelativeTime(event.timestamp)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium text-white">
                        {event.agent_name}
                      </span>
                    </TableCell>
                    <TableCell>
                      {event.step_name ? (
                        <div className="min-w-0 leading-tight">
                          <span
                            className="block truncate text-sm text-neutral-300"
                            title={`${event.workflow ?? ""} / ${event.step_name}`}
                          >
                            {event.step_name}
                            {event.tool_name && (
                              <Wrench
                                size={11}
                                className="ml-1.5 inline text-neutral-500"
                                aria-label="tool"
                              />
                            )}
                          </span>
                          {event.workflow && (
                            <span className="block truncate text-xs text-neutral-500">
                              {event.workflow}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-neutral-600">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-sm text-neutral-300">
                        {event.model}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div
                        className="font-mono text-sm"
                        title={`Input: ${event.input_tokens} tokens, Output: ${event.output_tokens} tokens`}
                      >
                        <span className="text-sky-400">
                          {formatNumber(event.input_tokens)}
                        </span>
                        <span className="text-neutral-600 mx-1">/</span>
                        <span className="text-emerald-400">
                          {formatNumber(event.output_tokens)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-emerald-400">
                      {event.cost_source === "unpriced" ? (
                        <span className="text-amber-300">Unpriced</span>
                      ) : event.extra_data?.usage_source === "missing" && !event.cost ? (
                        <span className="text-amber-300">Usage missing</span>
                      ) : (
                        <>
                          {formatCurrency(event.cost)}
                          <span className="block text-xs text-neutral-400">
                            {event.billing === "subscription" ? "Plan value" :
                              event.cost_source === "database-fuzzy" ? "Similar model" :
                              event.extra_data?.usage_source === "estimated" ? "Estimated usage" :
                              event.cost_source === "client-sdk" && event.cost > 0 ? "SDK estimate" :
                              event.cost_source === "database-exact" ? "Catalog rate" : null}
                          </span>
                        </>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatLatency(event.latency_ms)}
                    </TableCell>
                    <TableCell>
                      {event.success ? (
                        <Badge variant="success">Success</Badge>
                      ) : (
                        <Badge variant="error">Failed</Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex flex-col gap-3 border-t border-neutral-800 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <p className="text-sm text-neutral-400">
                  Showing {page * pageSize + 1} to{" "}
                  {Math.min((page + 1) * pageSize, totalCount)} of {totalCount}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(Math.max(0, page - 1))}
                    disabled={page === 0}
                    className="min-h-11 rounded-lg border border-neutral-700 bg-neutral-800/50 px-3 py-1.5 text-sm font-medium text-neutral-200 hover:border-neutral-600 disabled:opacity-50 sm:min-h-0"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                    disabled={page >= totalPages - 1}
                    className="min-h-11 rounded-lg border border-neutral-700 bg-neutral-800/50 px-3 py-1.5 text-sm font-medium text-neutral-200 hover:border-neutral-600 disabled:opacity-50 sm:min-h-0"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-64 items-center justify-center text-neutral-500">
            No events recorded yet
          </div>
        )}
      </Card>
    </div>
  );
}
