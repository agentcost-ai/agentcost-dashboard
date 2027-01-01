"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveProject } from "@/contexts/ActiveProjectContext";
import type { PersonalState, Preferences } from "@/lib/personal";
import { track } from "@/lib/analytics";

/** Often enough to know when a visit ended, rarely enough to cost nothing. */
const VISIT_EVERY_MS = 5 * 60_000;

const NOT_CHOSEN: Preferences = { focus: null, default_range: null, sidebar_collapsed: null };

interface PersonalContextValue {
  /** Null until loaded, and on a backend without the personal endpoints: every
      page then looks as it does for someone who chose nothing. */
  state: PersonalState | null;
  preferences: Preferences;
  followed: string[];
  isFollowed: (agent: string) => boolean;
  toggleFollow: (agent: string) => void;
  setIdentities: (labels: string[] | null) => Promise<void>;
  setPreferences: (changes: Partial<Preferences>) => void;
  /** Resolves to where the next catch-up starts, or null if it was not saved. */
  caughtUp: () => Promise<string | null>;
  /** A choice did not reach the server; it was undone. */
  saveFailed: boolean;
  panelOpen: boolean;
  openPanel: () => void;
  closePanel: () => void;
}

const PersonalContext = createContext<PersonalContextValue | null>(null);

/* The last known preferences, so a page opens on the right range straight away
   instead of loading 7 days first and then the chosen one. */
const cacheKey = (userId: string) => `agentcost_preferences_${userId}`;

function readCache(userId: string | undefined): Preferences {
  if (!userId || typeof window === "undefined") return NOT_CHOSEN;
  try {
    return { ...NOT_CHOSEN, ...JSON.parse(localStorage.getItem(cacheKey(userId)) ?? "{}") };
  } catch {
    return NOT_CHOSEN;
  }
}

function writeCache(userId: string | undefined, preferences: Preferences): void {
  if (!userId) return;
  try {
    localStorage.setItem(cacheKey(userId), JSON.stringify(preferences));
  } catch {
    // A blocked store costs the head start, not the preference.
  }
}

export function PersonalProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { activeProject } = useActiveProject();
  const pathname = usePathname();
  const projectId = activeProject?.id ?? null;
  const userId = user?.id;

  const [loaded, setLoaded] = useState<PersonalState | null>(null);
  const [cached] = useState(() => readCache(userId));
  const [saveFailed, setSaveFailed] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const lastVisit = useRef<{ project: string; at: number } | null>(null);

  // What another project's answer says is not about this one.
  const state = loaded && loaded.project_id === projectId ? loaded : null;
  const preferences = loaded?.preferences ?? cached;

  const visit = useCallback(() => {
    if (!projectId || document.visibilityState !== "visible") return;
    const last = lastVisit.current;
    if (last?.project === projectId && Date.now() - last.at < VISIT_EVERY_MS) return;
    lastVisit.current = { project: projectId, at: Date.now() };
    api
      .recordVisit(projectId)
      .then((next) => {
        if (!next?.project_id) return;
        writeCache(userId, next.preferences);
        setLoaded(next);
      })
      // Personal touches are never worth an error on someone's dashboard.
      .catch(() => {});
  }, [projectId, userId]);

  // Only when someone is looking: a tab left open overnight is not a visit.
  useEffect(() => {
    visit();
    document.addEventListener("visibilitychange", visit);
    return () => document.removeEventListener("visibilitychange", visit);
  }, [visit, pathname]);

  /** Show the change at once; put it back if the server refuses it. */
  const save = useCallback(
    async (optimistic: PersonalState | null, request: () => Promise<PersonalState | Preferences>) => {
      const before = loaded;
      setSaveFailed(false);
      if (optimistic) setLoaded(optimistic);
      try {
        const saved = await request();
        if (!("project_id" in saved)) return null;
        setLoaded(saved);
        return saved;
      } catch {
        setLoaded(before);
        if (before) writeCache(userId, before.preferences);
        setSaveFailed(true);
        return null;
      }
    },
    [loaded, userId],
  );

  const setPreferences = useCallback(
    (changes: Partial<Preferences>) => {
      if (!state) return;
      const next = { ...state.preferences, ...changes };
      writeCache(userId, next);
      if (changes.focus) track("personalize_focus", { focus: changes.focus });
      save({ ...state, preferences: next, focus: next.focus ?? state.focus }, () =>
        api.updatePreferences(changes),
      );
    },
    [save, state, userId],
  );

  const toggleFollow = useCallback(
    (agent: string) => {
      if (!state) return;
      const following = state.followed_agents.includes(agent);
      const followed_agents = following
        ? state.followed_agents.filter((a) => a !== agent)
        : [...state.followed_agents, agent];
      track(following ? "agent_unfollowed" : "agent_followed");
      save({ ...state, followed_agents }, () =>
        api.updatePersonalProject(state.project_id, { followed_agents }),
      );
    },
    [save, state],
  );

  const setIdentities = useCallback(
    async (labels: string[] | null) => {
      if (!state) return;
      track("identity_set", { count: labels?.length ?? 0 });
      await save(null, () => api.updatePersonalProject(state.project_id, { identities: labels }));
    },
    [save, state],
  );

  const caughtUp = useCallback(async () => {
    if (!state) return null;
    track("brief_caught_up");
    const saved = await save(null, () => api.markCaughtUp(state.project_id));
    return saved?.since ?? null;
  }, [save, state]);

  const value = useMemo<PersonalContextValue>(
    () => ({
      state,
      preferences,
      followed: state?.followed_agents ?? [],
      isFollowed: (agent) => !!state?.followed_agents.includes(agent),
      toggleFollow,
      setIdentities,
      setPreferences,
      caughtUp,
      saveFailed,
      panelOpen,
      openPanel: () => setPanelOpen(true),
      closePanel: () => setPanelOpen(false),
    }),
    [state, preferences, toggleFollow, setIdentities, setPreferences, caughtUp, saveFailed, panelOpen],
  );

  return <PersonalContext.Provider value={value}>{children}</PersonalContext.Provider>;
}

export function usePersonal(): PersonalContextValue {
  const context = useContext(PersonalContext);
  if (!context) throw new Error("usePersonal must be used inside PersonalProvider");
  return context;
}

/** A page's time range: the one picked here, else the viewer's own default. */
export function usePageRange(): [string, (range: string) => void] {
  const { preferences } = usePersonal();
  const [picked, setPicked] = useState<string | null>(null);
  return [picked ?? preferences.default_range ?? "7d", setPicked];
}
