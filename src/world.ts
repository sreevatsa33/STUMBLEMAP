export type ExperienceId = "unwind" | "focus" | "energise" | "sleep";

export type WorldSession = {
  id: string;
  experienceId: ExperienceId;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  status: "completed" | "interrupted";
};

export type ActiveWorldSession = {
  id: string;
  experienceId: ExperienceId;
  startedAt: string;
};

export type ExperienceProgress = {
  visits: number;
  totalSeconds: number;
  lastVisitedAt: string | null;
};

export type WorldState = {
  version: 1;
  createdAt: string;
  lastActiveAt: string;
  experiences: Record<ExperienceId, ExperienceProgress>;
  sessions: WorldSession[];
  activeSession: ActiveWorldSession | null;
  discoveries: string[];
};

const STORAGE_KEY = "state-play-world-v1";

function createEmptyProgress(): Record<ExperienceId, ExperienceProgress> {
  return {
    unwind: { visits: 0, totalSeconds: 0, lastVisitedAt: null },
    focus: { visits: 0, totalSeconds: 0, lastVisitedAt: null },
    energise: { visits: 0, totalSeconds: 0, lastVisitedAt: null },
    sleep: { visits: 0, totalSeconds: 0, lastVisitedAt: null }
  };
}

export function createWorldState(): WorldState {
  const now = new Date().toISOString();

  return {
    version: 1,
    createdAt: now,
    lastActiveAt: now,
    experiences: createEmptyProgress(),
    sessions: [],
    activeSession: null,
    discoveries: []
  };
}

function saveWorldState(state: WorldState): WorldState {
  const updated = {
    ...state,
    lastActiveAt: new Date().toISOString()
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    return updated;
  }

  return updated;
}

export function loadWorldState(): WorldState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return saveWorldState(createWorldState());
    }

    const parsed = JSON.parse(stored) as WorldState;

    if (
      parsed.version !== 1 ||
      !parsed.experiences ||
      !Array.isArray(parsed.sessions)
    ) {
      return saveWorldState(createWorldState());
    }

    const state: WorldState = {
      ...createWorldState(),
      ...parsed,
      experiences: {
        ...createEmptyProgress(),
        ...parsed.experiences
      },
      discoveries: Array.isArray(parsed.discoveries) ? parsed.discoveries : []
    };

    if (state.activeSession) {
      const startedAt = new Date(state.activeSession.startedAt).getTime();
      const elapsed = Number.isFinite(startedAt)
        ? Math.max(0, Math.min(14400, Math.floor((Date.now() - startedAt) / 1000)))
        : 0;

      const experience = state.experiences[state.activeSession.experienceId];

      if (experience) {
        experience.totalSeconds += elapsed;
      }

      state.sessions.unshift({
        ...state.activeSession,
        endedAt: new Date().toISOString(),
        durationSeconds: elapsed,
        status: "interrupted"
      });

      state.sessions = state.sessions.slice(0, 50);
      state.activeSession = null;
    }

    return saveWorldState(state);
  } catch {
    return saveWorldState(createWorldState());
  }
}

export function startWorldSession(
  state: WorldState,
  experienceId: ExperienceId
): WorldState {
  let next = state;

  if (next.activeSession) {
    next = endWorldSession(next, "interrupted");
  }

  const now = new Date().toISOString();
  const progress = next.experiences[experienceId];

  return saveWorldState({
    ...next,
    experiences: {
      ...next.experiences,
      [experienceId]: {
        ...progress,
        visits: progress.visits + 1,
        lastVisitedAt: now
      }
    },
    activeSession: {
      id: crypto.randomUUID(),
      experienceId,
      startedAt: now
    }
  });
}

export function endWorldSession(
  state: WorldState,
  status: "completed" | "interrupted" = "completed"
): WorldState {
  if (!state.activeSession) {
    return state;
  }

  const active = state.activeSession;
  const now = new Date();
  const started = new Date(active.startedAt).getTime();
  const durationSeconds = Number.isFinite(started)
    ? Math.max(0, Math.min(14400, Math.floor((now.getTime() - started) / 1000)))
    : 0;

  const progress = state.experiences[active.experienceId];

  return saveWorldState({
    ...state,
    experiences: {
      ...state.experiences,
      [active.experienceId]: {
        ...progress,
        totalSeconds: progress.totalSeconds + durationSeconds
      }
    },
    sessions: [
      {
        ...active,
        endedAt: now.toISOString(),
        durationSeconds,
        status
      },
      ...state.sessions
    ].slice(0, 50),
    activeSession: null
  });
}

export function recordWorldDiscovery(
  state: WorldState,
  discoveryId: string
): WorldState {
  if (state.discoveries.includes(discoveryId)) {
    return state;
  }

  return saveWorldState({
    ...state,
    discoveries: [...state.discoveries, discoveryId]
  });
}

export function getWorldStats(state: WorldState) {
  const progress = Object.values(state.experiences);
  const totalVisits = progress.reduce((sum, item) => sum + item.visits, 0);
  const totalSeconds = progress.reduce((sum, item) => sum + item.totalSeconds, 0);
  const discoveredWorlds = progress.filter(item => item.visits > 0).length;

  return {
    totalVisits,
    totalSeconds,
    discoveredWorlds,
    totalWorlds: progress.length,
    totalDiscoveries: state.discoveries.length,
    recentSessions: state.sessions.slice(0, 8)
  };
}

export function formatWorldDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }

  return `${minutes} min`;
}
