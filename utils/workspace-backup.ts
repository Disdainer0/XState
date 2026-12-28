import {
  defaultWorkspacePreferences,
  useWorkspaceStore,
  type WorkspacePreferences,
  type WorkspaceTask,
} from "@/store/useWorkspaceStore";

export type WorkspaceBackup = {
  version: 2;
  tasks: WorkspaceTask[];
  completedSessions: number;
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
    version: 2,
    tasks: parseTasks(value.tasks),
    completedSessions: parseCompletedSessions(value.completedSessions),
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
    version: 2,
    tasks: state.tasks,
    completedSessions: state.completedSessions,
    preferences: { ...state.preferences },
  };
}

export function parseWorkspaceBackup(value: unknown): WorkspaceBackup {
  if (!isRecord(value)) throw new Error("The saved workspace data has an invalid format.");
  if (value.version === 1) return parseLegacyBackup(value);
  if (value.version !== 2) throw new Error("This workspace backup version is not supported.");

  return {
    version: 2,
    tasks: parseTasks(value.tasks),
    completedSessions: parseCompletedSessions(value.completedSessions),
    preferences: parsePreferences(value.preferences),
  };
}

export function isCurrentWorkspaceBackup(value: unknown): boolean {
  return isRecord(value) && value.version === 2;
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
  const archive = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    sourceUserId,
    backup: parseWorkspaceBackup(backup),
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
    version: 2,
    tasks: [...tasks.values()],
    completedSessions: Math.max(account.completedSessions, local.completedSessions),
    preferences,
  };
}

export function applyWorkspaceBackup(backup: WorkspaceBackup) {
  useWorkspaceStore.setState({
    tasks: backup.tasks,
    completedSessions: backup.completedSessions,
    preferences: backup.preferences,
  });
}
