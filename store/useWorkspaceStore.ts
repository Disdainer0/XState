import { create } from "zustand";
import { persist } from "zustand/middleware";

export type WorkspaceTask = {
  id: string;
  title: string;
  done: boolean;
};

type WorkspaceState = {
  tasks: WorkspaceTask[];
  completedSessions: number;
  addTask: (title: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  completeSession: () => void;
};

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      tasks: [],
      completedSessions: 0,
      addTask: (title) =>
        set((state) => ({
          tasks: [...state.tasks, { id: crypto.randomUUID(), title, done: false }],
        })),
      toggleTask: (id) =>
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, done: !task.done } : task,
          ),
        })),
      removeTask: (id) =>
        set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) })),
      completeSession: () =>
        set((state) => ({ completedSessions: state.completedSessions + 1 })),
    }),
    { name: "xstate-workspace" },
  ),
);