import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WorkspaceTask = {
  id: string;
  title: string;
  done: boolean;
};

export type WorkspacePreferences = {
  greetingName: string;
  noteHtml: string;
  activeScene: number;
  customBackground: string;
  clock24Hour: boolean;
  showGreeting: boolean;
  focusMinutes: number;
  breakMinutes: number;
};

export type WorkspaceSessionCounters = Record<string, number>;

export const defaultWorkspacePreferences: WorkspacePreferences = {
  greetingName: "there",
  noteHtml: "",
  activeScene: 0,
  customBackground: "",
  clock24Hour: true,
  showGreeting: true,
  focusMinutes: 30,
  breakMinutes: 5,
};

export const workspaceDirtyStorageKey = "xstate-workspace-dirty";
const workspaceStoragePrefix = "xstate-workspace:";
const workspaceScopedDirtyPrefix = `${workspaceDirtyStorageKey}:`;
let activeWorkspaceScope = "guest";
let activeWorkspaceStorageName: string | null = null;
let pendingWorkspaceScope: { name: string; promise: Promise<void> } | null = null;
let switchingWorkspaceScope = false;

function markWorkspaceDirty() {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(`${workspaceScopedDirtyPrefix}${activeWorkspaceScope}`, "true");
  }
}

export function getWorkspaceDirtyStorageKey() {
  return `${workspaceScopedDirtyPrefix}${activeWorkspaceScope}`;
}

export function isWorkspaceStorageScopeActive(scope: "guest" | `account:${string}`) {
  return activeWorkspaceScope === scope &&
    activeWorkspaceStorageName === `${workspaceStoragePrefix}${scope}`;
}

type WorkspaceState = {
  tasks: WorkspaceTask[];
  completedSessions: number;
  sessionCounters: WorkspaceSessionCounters;
  preferences: WorkspacePreferences;
  addTask: (title: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  completeSession: () => void;
  updatePreferences: (preferences: Partial<WorkspacePreferences>) => void;
};

const sessionCounterDeviceKey = "xstate-session-counter-device";

function getSessionCounterDeviceId() {
  let deviceId = window.sessionStorage.getItem(sessionCounterDeviceKey);
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    window.sessionStorage.setItem(sessionCounterDeviceKey, deviceId);
  }
  return deviceId;
}

function readLegacyPreferences(): WorkspacePreferences {
  if (typeof window === "undefined") return { ...defaultWorkspacePreferences };

  const storage = window.localStorage;
  const savedScene = Number(storage.getItem("xstate-scene"));
  const savedFocusMinutes = Number(storage.getItem("xstate-focus-minutes"));
  const savedBreakMinutes = Number(storage.getItem("xstate-break-minutes"));
  const savedShowGreeting = storage.getItem("xstate-show-greeting");
  const savedClock24Hour = storage.getItem("xstate-clock-24h");

  return {
    greetingName: storage.getItem("xstate-name") ?? defaultWorkspacePreferences.greetingName,
    noteHtml: storage.getItem("xstate-note") ?? defaultWorkspacePreferences.noteHtml,
    activeScene: Number.isInteger(savedScene) && savedScene >= 0 ? savedScene : defaultWorkspacePreferences.activeScene,
    customBackground: storage.getItem("xstate-custom-background") ?? defaultWorkspacePreferences.customBackground,
    clock24Hour: savedClock24Hour === null ? defaultWorkspacePreferences.clock24Hour : savedClock24Hour === "true",
    showGreeting: savedShowGreeting === null ? defaultWorkspacePreferences.showGreeting : savedShowGreeting === "true",
    focusMinutes: Number.isInteger(savedFocusMinutes) && savedFocusMinutes >= 1 && savedFocusMinutes <= 180
      ? savedFocusMinutes
      : defaultWorkspacePreferences.focusMinutes,
    breakMinutes: Number.isInteger(savedBreakMinutes) && savedBreakMinutes >= 1 && savedBreakMinutes <= 60
      ? savedBreakMinutes
      : defaultWorkspacePreferences.breakMinutes,
  };
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      tasks: [],
      completedSessions: 0,
      sessionCounters: {},
      preferences: { ...defaultWorkspacePreferences },
      addTask: (title) => {
        markWorkspaceDirty();
        set((state) => ({
          tasks: [...state.tasks, { id: crypto.randomUUID(), title, done: false }],
        }));
      },
      toggleTask: (id) => {
        markWorkspaceDirty();
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, done: !task.done } : task,
          ),
        }));
      },
      removeTask: (id) => {
        markWorkspaceDirty();
        set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) }));
      },
      completeSession: () => {
        const deviceId = getSessionCounterDeviceId();
        markWorkspaceDirty();
        set((state) => {
          const sessionCounters = {
            ...state.sessionCounters,
            [deviceId]: (state.sessionCounters[deviceId] ?? 0) + 1,
          };
          return {
            completedSessions: state.completedSessions + 1,
            sessionCounters,
          };
        });
      },
      updatePreferences: (preferences) => {
        markWorkspaceDirty();
        set((state) => ({ preferences: { ...state.preferences, ...preferences } }));
      },
    }),
    {
      name: "xstate-workspace",
      version: 3,
      migrate: (persistedState) => {
        const persisted = persistedState && typeof persistedState === "object"
          ? persistedState as Partial<WorkspaceState>
          : {};
        const completedSessions = typeof persisted.completedSessions === "number" &&
          Number.isSafeInteger(persisted.completedSessions) &&
          persisted.completedSessions >= 0
          ? persisted.completedSessions
          : 0;
        const sessionCounters = persisted.sessionCounters && typeof persisted.sessionCounters === "object" &&
          !Array.isArray(persisted.sessionCounters)
          ? Object.fromEntries(Object.entries(persisted.sessionCounters).filter(([, count]) =>
            typeof count === "number" && Number.isSafeInteger(count) && count >= 0,
          )) as WorkspaceSessionCounters
          : {};
        return {
          tasks: Array.isArray(persisted.tasks) ? persisted.tasks : [],
          completedSessions,
          sessionCounters,
          preferences: {
            ...defaultWorkspacePreferences,
            ...(persisted.preferences ?? {}),
          },
        };
      },
      merge: (persistedState, currentState) => {
        const persisted = persistedState && typeof persistedState === "object"
          ? persistedState as Partial<WorkspaceState>
          : {};
        const emptyState = switchingWorkspaceScope
          ? {
            tasks: [],
            completedSessions: 0,
            sessionCounters: {},
            preferences: { ...defaultWorkspacePreferences },
          }
          : {};
        return {
          ...currentState,
          ...emptyState,
          ...persisted,
        };
      },
      skipHydration: true,
    },
  ),
);

export async function setWorkspaceStorageScope(scope: "guest" | `account:${string}`) {
  if (typeof window === "undefined") return;
  const storageName = `${workspaceStoragePrefix}${scope}`;
  if (activeWorkspaceStorageName === storageName) return;
  if (pendingWorkspaceScope?.name === storageName) return pendingWorkspaceScope.promise;

  const previousScope = pendingWorkspaceScope?.promise.catch(() => undefined) ?? Promise.resolve();
  const promise = previousScope.then(async () => {
    if (activeWorkspaceStorageName === storageName) return;
    const storage = window.localStorage;
    storage.removeItem("xstate-workspace-recovery");
    const scopedValue = storage.getItem(storageName);
    const legacyOwner = storage.getItem("xstate-workspace-owner");
    const legacyGuestMode = storage.getItem("xstate-guest-mode") === "true";
    const canMigrateLegacy = scope === "guest"
      ? !legacyOwner
      : legacyOwner === scope.slice("account:".length) && !legacyGuestMode;
    const legacyValue = scopedValue === null ? storage.getItem("xstate-workspace") : null;
    let legacyPreferences: WorkspacePreferences | null = null;
    let migratedLegacyWorkspace = false;

    if (scopedValue === null && canMigrateLegacy) {
      if (legacyValue !== null) {
        storage.setItem(storageName, legacyValue);
        migratedLegacyWorkspace = true;
      }
      const legacyDirty = storage.getItem(workspaceDirtyStorageKey);
      if (legacyDirty === "true") {
        storage.setItem(`${workspaceScopedDirtyPrefix}${scope}`, "true");
      }
      if (scope === "guest" && legacyValue === null && !(legacyOwner && legacyGuestMode)) {
        legacyPreferences = readLegacyPreferences();
      }
    }
    if (legacyOwner && legacyGuestMode && legacyValue !== null) {
      storage.setItem("xstate-workspace:legacy-unassigned", legacyValue);
      storage.removeItem("xstate-workspace");
      storage.removeItem(workspaceDirtyStorageKey);
    }

    switchingWorkspaceScope = true;
    try {
      useWorkspaceStore.persist.setOptions({ name: storageName });
      await useWorkspaceStore.persist.rehydrate();
      activeWorkspaceScope = scope;
      activeWorkspaceStorageName = storageName;
      if (legacyPreferences) {
        useWorkspaceStore.setState({ preferences: legacyPreferences });
      }
      if (migratedLegacyWorkspace) {
        storage.removeItem("xstate-workspace");
        storage.removeItem(workspaceDirtyStorageKey);
      }
    } finally {
      switchingWorkspaceScope = false;
    }
  });
  pendingWorkspaceScope = { name: storageName, promise };
  try {
    await promise;
  } finally {
    if (pendingWorkspaceScope?.promise === promise) pendingWorkspaceScope = null;
  }
}