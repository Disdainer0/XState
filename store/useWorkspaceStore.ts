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

function markWorkspaceDirty() {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(workspaceDirtyStorageKey, "true");
  }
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
      preferences: readLegacyPreferences(),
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
            ...readLegacyPreferences(),
            ...(persisted.preferences ?? {}),
          },
        };
      },
    },
  ),
);