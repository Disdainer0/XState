import { useWorkspaceStore, type WorkspaceTask } from "@/store/useWorkspaceStore";

const localKeys = [
  "xstate-name",
  "xstate-note",
  "xstate-scene",
  "xstate-custom-background",
  "xstate-clock-24h",
] as const;

export type WorkspaceBackup = {
  version: 1;
  tasks: WorkspaceTask[];
  completedSessions: number;
  local: Partial<Record<(typeof localKeys)[number], string>>;
};

export function createWorkspaceBackup(): WorkspaceBackup {
  const state = useWorkspaceStore.getState();
  const local: WorkspaceBackup["local"] = {};
  for (const key of localKeys) {
    const value = localStorage.getItem(key);
    if (value !== null) local[key] = value;
  }
  return { version: 1, tasks: state.tasks, completedSessions: state.completedSessions, local };
}

export function parseWorkspaceBackup(value: unknown): WorkspaceBackup {
  if (!value || typeof value !== "object") throw new Error("The saved workspace data has an invalid format.");
  const backup = value as Record<string, unknown>;
  const local = backup.local;
  const knownLocalValues = local && typeof local === "object" ? local as Record<string, unknown> : null;
  if (
    backup.version !== 1 ||
    !Array.isArray(backup.tasks) ||
    !backup.tasks.every((task) =>
      !!task &&
      typeof task === "object" &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.done === "boolean",
    ) ||
    typeof backup.completedSessions !== "number" ||
    !Number.isSafeInteger(backup.completedSessions) ||
    backup.completedSessions < 0 ||
    !knownLocalValues ||
    !localKeys.every((key) => knownLocalValues[key] === undefined || typeof knownLocalValues[key] === "string")
  ) {
    throw new Error("The saved workspace data has an invalid format.");
  }
  return {
    version: 1,
    tasks: backup.tasks as WorkspaceTask[],
    completedSessions: backup.completedSessions,
    local: knownLocalValues as WorkspaceBackup["local"],
  };
}

export function mergeWorkspaceBackups(account: WorkspaceBackup, local: WorkspaceBackup): WorkspaceBackup {
  const tasks = new Map(account.tasks.map((task) => [task.id, task]));
  for (const task of local.tasks) tasks.set(task.id, task);
  return {
    version: 1,
    tasks: [...tasks.values()],
    completedSessions: Math.max(account.completedSessions, local.completedSessions),
    local: { ...account.local, ...local.local },
  };
}

export function applyWorkspaceBackup(backup: WorkspaceBackup) {
  useWorkspaceStore.setState({
    tasks: backup.tasks,
    completedSessions: backup.completedSessions,
  });
  for (const key of localKeys) {
    const value = backup.local[key];
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  }
}
