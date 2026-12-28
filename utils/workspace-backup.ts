import {
  defaultWorkspacePreferences,
  useWorkspaceStore,
  type WorkspaceSessionCounters,
  type WorkspacePreferences,
  type WorkspaceTask,
} from "@/store/useWorkspaceStore";

export type WorkspaceBackup = {
  version: 3;
  tasks: WorkspaceTask[];
  completedSessions: number;
  sessionCounters: WorkspaceSessionCounters;
  preferences: WorkspacePreferences;
};

export type WorkspaceRecoveryBackup = {
  id: string;
  createdAt: string;
  sourceUserId: string | null;
  backup: WorkspaceBackup;
};

const recoveryStorageKey = "xstate-workspace-recovery";

type LegacyWorkspaceBackup = {
  version: 1;
  tasks: WorkspaceTask[];
  completedSessions: number;
  local: Record<string, string | undefined>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function parseTasks(value: unknown): WorkspaceTask[] {
  if (!Array.isArray(value) || !value.every((task) =>
    isRecord(task) &&
    typeof task.id === "string" &&
    typeof task.title === "string" &&
    typeof task.done === "boolean",
  )) {
    throw new Error("The saved workspace task list has an invalid format.");
  }
  return value as WorkspaceTask[];
}

function parseCompletedSessions(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("The saved workspace session count has an invalid format.");
  }
  return value;
}

function parseSessionCounters(value: unknown): WorkspaceSessionCounters {
  if (!isRecord(value) || !Object.values(value).every((count) =>
    typeof count === "number" && Number.isSafeInteger(count) && count >= 0,
  )) {
    throw new Error("The saved workspace session counters have an invalid format.");
  }
  return value as WorkspaceSessionCounters;
}

function sessionCounterTotal(counters: WorkspaceSessionCounters) {
  return Object.values(counters).reduce((total, count) => total + count, 0);
}

function mergeSessionCounts(backups: WorkspaceBackup[]) {
  const sessionCounters: WorkspaceSessionCounters = {};
  let legacyCompletedSessions = 0;
  for (const backup of backups) {
    legacyCompletedSessions = Math.max(
      legacyCompletedSessions,
      backup.completedSessions - sessionCounterTotal(backup.sessionCounters),
    );
    for (const [deviceId, count] of Object.entries(backup.sessionCounters)) {
      sessionCounters[deviceId] = Math.max(sessionCounters[deviceId] ?? 0, count);
    }
  }
  return {
    sessionCounters,
    completedSessions: legacyCompletedSessions + sessionCounterTotal(sessionCounters),
  };
}

function parseLegacyBackup(value: Record<string, unknown>): WorkspaceBackup {
  if (!isRecord(value.local) || !Object.values(value.local).every((item) => item === undefined || typeof item === "string")) {
    throw new Error("The saved workspace settings have an invalid format.");
  }

  const local = value.local as LegacyWorkspaceBackup["local"];
  const scene = Number(local["xstate-scene"]);
  const focusMinutes = Number(local["xstate-focus-minutes"]);
  const breakMinutes = Number(local["xstate-break-minutes"]);
  const showGreeting = local["xstate-show-greeting"];

  return {
    version: 3,
    tasks: parseTasks(value.tasks),
    completedSessions: parseCompletedSessions(value.completedSessions),
    sessionCounters: {},
    preferences: {
      greetingName: local["xstate-name"] ?? defaultWorkspacePreferences.greetingName,
      noteHtml: local["xstate-note"] ?? defaultWorkspacePreferences.noteHtml,
      activeScene: Number.isInteger(scene) && scene >= 0 ? scene : defaultWorkspacePreferences.activeScene,
      customBackground: local["xstate-custom-background"] ?? defaultWorkspacePreferences.customBackground,
      clock24Hour: local["xstate-clock-24h"] === undefined
        ? defaultWorkspacePreferences.clock24Hour
        : local["xstate-clock-24h"] === "true",
      showGreeting: showGreeting === undefined ? defaultWorkspacePreferences.showGreeting : showGreeting === "true",
      focusMinutes: Number.isInteger(focusMinutes) && focusMinutes >= 1 && focusMinutes <= 180
        ? focusMinutes
        : defaultWorkspacePreferences.focusMinutes,
      breakMinutes: Number.isInteger(breakMinutes) && breakMinutes >= 1 && breakMinutes <= 60
        ? breakMinutes
        : defaultWorkspacePreferences.breakMinutes,
    },
  };
}

function parsePreferences(value: unknown): WorkspacePreferences {
  if (!isRecord(value)) throw new Error("The saved workspace preferences have an invalid format.");
  const preferences = { ...defaultWorkspacePreferences };

  for (const key of ["greetingName", "noteHtml", "customBackground"] as const) {
    const item = value[key];
    if (item !== undefined && typeof item !== "string") {
      throw new Error(`The saved workspace preference "${key}" has an invalid format.`);
    }
    if (typeof item === "string") preferences[key] = item;
  }

  for (const key of ["clock24Hour", "showGreeting"] as const) {
    const item = value[key];
    if (item !== undefined && typeof item !== "boolean") {
      throw new Error(`The saved workspace preference "${key}" has an invalid format.`);
    }
    if (typeof item === "boolean") preferences[key] = item;
  }

  for (const [key, minimum, maximum] of [
    ["activeScene", 0, Number.MAX_SAFE_INTEGER],
    ["focusMinutes", 1, 180],
    ["breakMinutes", 1, 60],
  ] as const) {
    const item = value[key];
    if (item !== undefined && (typeof item !== "number" || !Number.isSafeInteger(item) || item < minimum || item > maximum)) {
      throw new Error(`The saved workspace preference "${key}" has an invalid format.`);
    }
    if (typeof item === "number") preferences[key] = item;
  }

  return preferences;
}

export function createWorkspaceBackup(): WorkspaceBackup {
  const state = useWorkspaceStore.getState();
  return {
    version: 3,
    tasks: state.tasks,
    completedSessions: state.completedSessions,
    sessionCounters: state.sessionCounters,
    preferences: { ...state.preferences },
  };
}

export function createEmptyWorkspaceBackup(): WorkspaceBackup {
  return {
    version: 3,
    tasks: [],
    completedSessions: 0,
    sessionCounters: {},
    preferences: { ...defaultWorkspacePreferences },
  };
}

export function parseWorkspaceBackup(value: unknown): WorkspaceBackup {
  if (!isRecord(value)) throw new Error("The saved workspace data has an invalid format.");
  if (value.version === 1) return parseLegacyBackup(value);
  if (value.version !== 2 && value.version !== 3) throw new Error("This workspace backup version is not supported.");

  const sessionCounters = value.version === 3 ? parseSessionCounters(value.sessionCounters) : {};
  const completedSessions = parseCompletedSessions(value.completedSessions);
  const mergedSessionCounts = mergeSessionCounts([{
    version: 3,
    tasks: [],
    completedSessions,
    sessionCounters,
    preferences: { ...defaultWorkspacePreferences },
  }]);
  return {
    version: 3,
    tasks: parseTasks(value.tasks),
    completedSessions: value.version === 3 ? mergedSessionCounts.completedSessions : completedSessions,
    sessionCounters,
    preferences: parsePreferences(value.preferences),
  };
}

export function isCurrentWorkspaceBackup(value: unknown): boolean {
  return isRecord(value) && value.version === 3;
}

export function readWorkspaceRecoveryBackups(): WorkspaceRecoveryBackup[] {
  const raw = localStorage.getItem(recoveryStorageKey);
  if (!raw) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new Error("The local workspace recovery archive has an invalid format.");
  return value.map((item) => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.createdAt !== "string" ||
      (item.sourceUserId !== null && typeof item.sourceUserId !== "string")) {
      throw new Error("The local workspace recovery archive has an invalid format.");
    }
    return {
      id: item.id,
      createdAt: item.createdAt,
      sourceUserId: item.sourceUserId,
      backup: parseWorkspaceBackup(item.backup),
    };
  });
}

export function archiveWorkspaceBackup(backup: WorkspaceBackup, sourceUserId: string | null) {
  const archives = readWorkspaceRecoveryBackups();
  const snapshot = parseWorkspaceBackup(backup);
  const existing = archives.find((archive) =>
    archive.sourceUserId === sourceUserId && sameValue(archive.backup, snapshot),
  );
  if (existing) return archives;

  const archive = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    sourceUserId,
    backup: snapshot,
  };
  const nextArchives = [...archives, archive];
  localStorage.setItem(recoveryStorageKey, JSON.stringify(nextArchives));
  return nextArchives;
}

export function removeWorkspaceRecoveryBackup(id: string) {
  const archives = readWorkspaceRecoveryBackups();
  localStorage.setItem(recoveryStorageKey, JSON.stringify(archives.filter((archive) => archive.id !== id)));
}

export function hasWorkspaceData(backup: WorkspaceBackup): boolean {
  return backup.tasks.length > 0 ||
    backup.completedSessions > 0 ||
    Object.entries(backup.preferences).some(([key, value]) =>
      value !== defaultWorkspacePreferences[key as keyof WorkspacePreferences],
    );
}

export function mergeWorkspaceBackups(account: WorkspaceBackup, local: WorkspaceBackup): WorkspaceBackup {
  const tasks = new Map(account.tasks.map((task) => [task.id, task]));
  for (const task of local.tasks) tasks.set(task.id, task);
  const preferences = { ...account.preferences };
  if (local.preferences.greetingName !== defaultWorkspacePreferences.greetingName) preferences.greetingName = local.preferences.greetingName;
  if (local.preferences.noteHtml !== defaultWorkspacePreferences.noteHtml) preferences.noteHtml = local.preferences.noteHtml;
  if (local.preferences.activeScene !== defaultWorkspacePreferences.activeScene) preferences.activeScene = local.preferences.activeScene;
  if (local.preferences.customBackground !== defaultWorkspacePreferences.customBackground) preferences.customBackground = local.preferences.customBackground;
  if (local.preferences.clock24Hour !== defaultWorkspacePreferences.clock24Hour) preferences.clock24Hour = local.preferences.clock24Hour;
  if (local.preferences.showGreeting !== defaultWorkspacePreferences.showGreeting) preferences.showGreeting = local.preferences.showGreeting;
  if (local.preferences.focusMinutes !== defaultWorkspacePreferences.focusMinutes) preferences.focusMinutes = local.preferences.focusMinutes;
  if (local.preferences.breakMinutes !== defaultWorkspacePreferences.breakMinutes) preferences.breakMinutes = local.preferences.breakMinutes;
  return {
    version: 3,
    tasks: [...tasks.values()],
    ...mergeSessionCounts([account, local]),
    preferences,
  };
}

function sameValue(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function mergeWorkspaceChanges(
  base: WorkspaceBackup,
  local: WorkspaceBackup,
  cloud: WorkspaceBackup,
): { backup: WorkspaceBackup; hasConflicts: boolean } {
  const tasks = new Map(cloud.tasks.map((task) => [task.id, task]));
  const baseTasks = new Map(base.tasks.map((task) => [task.id, task]));
  const localTasks = new Map(local.tasks.map((task) => [task.id, task]));
  const taskIds = new Set([...baseTasks.keys(), ...localTasks.keys()]);
  let hasConflicts = false;

  for (const id of taskIds) {
    const baseTask = baseTasks.get(id);
    const localTask = localTasks.get(id);
    if (sameValue(baseTask, localTask)) continue;
    const cloudTask = tasks.get(id);
    if (sameValue(cloudTask, baseTask)) {
      if (localTask) tasks.set(id, localTask);
      else tasks.delete(id);
    } else if (!sameValue(cloudTask, localTask)) {
      hasConflicts = true;
    }
  }

  let preferences = { ...cloud.preferences };
  for (const key of Object.keys(local.preferences) as (keyof WorkspacePreferences)[]) {
    if (sameValue(local.preferences[key], base.preferences[key])) continue;
    if (sameValue(cloud.preferences[key], base.preferences[key])) {
      preferences = { ...preferences, [key]: local.preferences[key] };
    } else if (!sameValue(cloud.preferences[key], local.preferences[key])) {
      hasConflicts = true;
    }
  }

  const sessionCounts = mergeSessionCounts([local, cloud]);
  const localLegacySessions = local.completedSessions - sessionCounterTotal(local.sessionCounters);
  const baseLegacySessions = base.completedSessions - sessionCounterTotal(base.sessionCounters);
  if (localLegacySessions !== baseLegacySessions && localLegacySessions < cloud.completedSessions - sessionCounterTotal(cloud.sessionCounters)) {
    hasConflicts = true;
  }

  return {
    backup: {
      version: 3,
      tasks: [...tasks.values()],
      ...sessionCounts,
      preferences,
    },
    hasConflicts,
  };
}

export function applyWorkspaceBackup(backup: WorkspaceBackup) {
  useWorkspaceStore.setState({
    tasks: backup.tasks,
    completedSessions: backup.completedSessions,
    sessionCounters: backup.sessionCounters,
    preferences: backup.preferences,
  });
}
