"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import NextImage from "next/image";
import {
  BarChart3, Check, ChevronRight, Cloud, HelpCircle, Home, Headphones,
  Image, List, LogOut, Mail, Maximize2, Music2, Pause, PenLine, Play,
  Plus, Quote, RotateCcw, Settings, Share2, ShieldCheck, SkipForward, Sun, Timer, Trash2,
  Upload, UserCircle, Users, Volume2, VolumeX, X, Sparkles, PlayCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { getWorkspaceDirtyStorageKey, isWorkspaceStorageScopeActive, setWorkspaceStorageScope, useWorkspaceStore } from "@/store/useWorkspaceStore";
import { applyWorkspaceBackup, createEmptyWorkspaceBackup, createWorkspaceBackup, mergeWorkspaceChanges, parseWorkspaceBackup, type WorkspaceBackup } from "@/utils/workspace-backup";
import AuthPanel from "./AuthPanel";
import NoteEditor from "./NoteEditor";
import { customWallpapers } from "./custom-wallpapers.generated";

const scenes = [
  { name: "Minimalist black", category: "Abstract", image: "" },
  { name: "Pixel cabin", category: "Pixel", image: "linear-gradient(150deg,#07152f 0%,#183f72 42%,#c99b63 43%,#7e4c32 62%,#10223d 63%,#06101f 100%)" },
  { name: "Pixel forest", category: "Pixel", image: "linear-gradient(135deg,#09121f 0 18%,#182e26 18% 35%,#4f7558 35% 45%,#b0a46e 45% 50%,#183128 50% 100%)" },
  { name: "Pixel coast", category: "Pixel", image: "linear-gradient(180deg,#8abdd8 0 28%,#5d91b8 28% 42%,#f4c98c 42% 48%,#b87751 48% 58%,#1e3f67 58% 100%)" },
  { name: "Pixel dusk", category: "Pixel", image: "linear-gradient(155deg,#17152d 0 32%,#5d3d75 32% 48%,#c56863 48% 58%,#1c2c49 58% 100%)" },
  { name: "Blue hour", category: "Gradients", image: "radial-gradient(circle at 72% 25%,#a9c2ca 0 8%,#5b7d93 25%,#17263d 58%,#070b12 100%)" },
  { name: "Copper fog", category: "Gradients", image: "linear-gradient(130deg,#141414 0 18%,#8d765f 42%,#d2b48c 58%,#1d1d1e 100%)" },
  { name: "Silver tide", category: "Gradients", image: "linear-gradient(145deg,#ecf0ed 0 8%,#8fa0a2 30%,#263640 58%,#090c0f 100%)" },
  { name: "Ember", category: "Gradients", image: "radial-gradient(circle at 78% 30%,#e5a26e 0 5%,#9d4f3d 24%,#3d2428 48%,#09090a 100%)" },
  { name: "Quiet alpine", category: "Nature", image: "photo-1470770841072-f978cf4d019e" },
  { name: "Forest after rain", category: "Nature", image: "photo-1441974231531-c6227db76b6e" },
  { name: "Open water", category: "Scenic", image: "photo-1518837695005-2083093ee35b" },
  { name: "Desert dusk", category: "Scenic", image: "photo-1509316785289-025f5b846b35" },
  { name: "Misty shoreline", category: "Scenic", image: "photo-1501785888041-af3ef285b470" },
  { name: "City at night", category: "Urban", image: "photo-1519608487953-e999c86e7455" },
  { name: "Aurora black", category: "Gradients", image: "linear-gradient(125deg,#05070b 0%,#102f35 28%,#5d8d83 43%,#b6d1bf 55%,#20263f 72%,#090a10 100%)" },
  { name: "Rose eclipse", category: "Gradients", image: "radial-gradient(circle at 72% 28%,#f0d1b5 0 4%,#bd7181 18%,#5b2e57 38%,#17152b 58%,#08090d 100%)" },
  { name: "Electric tide", category: "Gradients", image: "linear-gradient(145deg,#090b14 0%,#183b66 28%,#47b4bd 48%,#b6e8c8 58%,#263063 78%,#09090f 100%)" },
  { name: "Soft neon", category: "Gradients", image: "radial-gradient(circle at 26% 68%,#ef6fa4 0 8%,#8e64c7 28%,#5bc9d5 48%,#d3ddbd 64%,#171725 100%)" },
  { name: "Molten glass", category: "Gradients", image: "linear-gradient(135deg,#090909 0 14%,#49271e 28%,#c36d45 48%,#edb46f 58%,#3d2436 78%,#0b0b11 100%)" },
  { name: "Frozen mint", category: "Gradients", image: "linear-gradient(150deg,#d8ece5 0 7%,#86bdb2 24%,#3f6571 46%,#192b3a 68%,#090c12 100%)" },
  { name: "Midnight bloom", category: "Gradients", image: "radial-gradient(ellipse at 72% 72%,#d8b07b 0 3%,#9a5d73 21%,#3b315d 43%,#14162b 68%,#07080c 100%)" },
  { name: "Green aurora", category: "Gradients", image: "linear-gradient(118deg,#070b09 0 24%,#173d2e 42%,#58a66e 57%,#c8d7a7 66%,#1d3340 82%,#080a0d 100%)" },
  { name: "Blue fog", category: "Gradients", image: "linear-gradient(160deg,#0a1020 0 20%,#263f66 42%,#718aa8 58%,#c4cbd0 66%,#1a2638 82%,#08090d 100%)" },
  { name: "Solar rain", category: "Gradients", image: "radial-gradient(circle at 25% 70%,#cfc6ff 0 6%,#7f8bd1 24%,#d4a7a0 42%,#6d9c9d 68%,#111522 100%)" },
  { name: "Pixel aurora", category: "Pixel", image: "linear-gradient(180deg,#071019 0 22%,#123e49 22% 34%,#4e8d86 34% 42%,#b1d4b2 42% 48%,#263b58 48% 68%,#090d16 68% 100%)" },
  { name: "Pixel village", category: "Pixel", image: "linear-gradient(135deg,#a4c1cf 0 22%,#d1b98d 22% 34%,#694a3a 34% 48%,#293e55 48% 58%,#6d7d57 58% 72%,#172634 72% 100%)" },
  { name: "Pixel lighthouse", category: "Pixel", image: "linear-gradient(180deg,#b4cad0 0 28%,#6f96a8 28% 46%,#1d3b58 46% 58%,#b7b09a 58% 66%,#344450 66% 100%)" },
  { name: "Pixel ruins", category: "Pixel", image: "linear-gradient(145deg,#7e8d75 0 16%,#3f5546 16% 32%,#a69b78 32% 44%,#4b4038 44% 58%,#202e2b 58% 76%,#0c1112 76% 100%)" },
  { name: "Pixel canyon", category: "Pixel", image: "linear-gradient(150deg,#d2d0c1 0 18%,#a4755c 18% 32%,#704436 32% 48%,#b48b60 48% 58%,#3c3d38 58% 78%,#151818 78% 100%)" },
  { name: "Pixel neon city", category: "Pixel", image: "linear-gradient(180deg,#080812 0 30%,#1b1b3a 30% 48%,#65376d 48% 52%,#cf697c 52% 57%,#15243a 57% 78%,#07080c 78% 100%)" },
  { name: "Pixel snow temple", category: "Pixel", image: "linear-gradient(150deg,#dce4e7 0 18%,#91a9b7 18% 34%,#5f7888 34% 48%,#e2d4b5 48% 52%,#746a61 52% 66%,#26343e 66% 100%)" },
  { name: "Pixel sunset", category: "Pixel", image: "linear-gradient(180deg,#74516d 0 20%,#c57d72 20% 38%,#e9bd91 38% 46%,#8a9a72 46% 58%,#3f5c57 58% 72%,#19262b 72% 100%)" },
  { name: "Obsidian keep", category: "Dark Fantasy", image: "linear-gradient(150deg,#06070a 0 22%,#171321 22% 38%,#362638 38% 52%,#70555f 52% 58%,#17141d 58% 78%,#050608 78% 100%)" },
  { name: "Blood moon", category: "Dark Fantasy", image: "radial-gradient(circle at 70% 24%,#cf6b57 0 5%,#5f2830 18%,#24162a 38%,#0c0d14 62%,#050507 100%)" },
  { name: "Forsaken throne", category: "Dark Fantasy", image: "linear-gradient(145deg,#08080a 0 28%,#241517 28% 44%,#70413d 44% 53%,#b08b62 53% 57%,#24202a 57% 76%,#08090a 76% 100%)" },
  { name: "Witchwood", category: "Dark Fantasy", image: "radial-gradient(ellipse at 35% 70%,#7b8062 0 5%,#3e5141 24%,#1a3028 48%,#0c1514 68%,#050708 100%)" },
  { name: "Frozen citadel", category: "Dark Fantasy", image: "linear-gradient(150deg,#080b12 0 18%,#1d2b3e 34%,#68798a 50%,#bbc3c2 58%,#4b5362 72%,#08090d 100%)" },
  { name: "Dragon crypt", category: "Dark Fantasy", image: "radial-gradient(circle at 68% 68%,#d17d47 0 4%,#753d32 20%,#32242a 40%,#12151a 66%,#050608 100%)" },
  { name: "Void cathedral", category: "Dark Fantasy", image: "linear-gradient(160deg,#05050a 0 20%,#17122a 38%,#47305e 52%,#8a6e9d 58%,#21182e 72%,#06070a 100%)" },
  { name: "Grim forest", category: "Dark Fantasy", image: "linear-gradient(145deg,#050707 0 20%,#102019 38%,#2e4937 52%,#7c7151 58%,#1c2a24 74%,#050706 100%)" },
  ...customWallpapers,
];

const musicChoices = [
  { name: "Soft rain", frequency: 360 },
  { name: "Brown noise", frequency: 260 },
  { name: "Forest", frequency: 720 },
  { name: "Café room", frequency: 1100 },
  { name: "Night train", frequency: 440 },
  { name: "Soft piano", frequency: 1800 },
  { name: "Deep focus", frequency: 520 },
  { name: "Ocean", frequency: 640 },
];

const settingSections = [
  { name: "Themes", icon: Image }, { name: "Timer", icon: Timer },
  { name: "Clock", icon: Home }, { name: "Tasks", icon: List },
  { name: "Stats", icon: BarChart3 }, { name: "Quotes", icon: Quote },
  { name: "Extras", icon: Sun }, { name: "Rooms", icon: Users },
  { name: "Share", icon: Share2 }, { name: "Account", icon: UserCircle },
  { name: "Support", icon: HelpCircle },
  { name: "What's New", icon: Sparkles },
  { name: "Getting Started", icon: PlayCircle },
];

type PanelName = "tasks" | "music" | "notes" | "settings" | null;
type SettingName = (typeof settingSections)[number]["name"];
type WorkspaceSyncCheckpoint = { revision: number | null; backup: WorkspaceBackup };
const workspaceSyncCheckpointPrefix = "xstate-workspace-sync:";

function readWorkspaceSyncCheckpoint(userId: string): WorkspaceSyncCheckpoint | null {
  const serialized = localStorage.getItem(`${workspaceSyncCheckpointPrefix}${userId}`);
  if (!serialized) return null;
  const value: unknown = JSON.parse(serialized);
  if (
    !value ||
    typeof value !== "object" ||
    !("revision" in value) ||
    !(value.revision === null || (typeof value.revision === "number" && Number.isSafeInteger(value.revision) && value.revision >= 1)) ||
    !("backup" in value)
  ) {
    throw new Error("The local workspace sync checkpoint is invalid.");
  }
  return { revision: value.revision, backup: parseWorkspaceBackup(value.backup) };
}

function writeWorkspaceSyncCheckpoint(userId: string, checkpoint: WorkspaceSyncCheckpoint) {
  try {
    localStorage.setItem(`${workspaceSyncCheckpointPrefix}${userId}`, JSON.stringify(checkpoint));
  } catch (error) {
    console.error("Could not store the local workspace sync checkpoint.", error);
  }
}

function areWorkspaceBackupsEqual(left: WorkspaceBackup, right: WorkspaceBackup) {
  return JSON.stringify(left) === JSON.stringify(right);
}
const sceneUrl = (image: string) => {
  if (!image) return "";
  if (image.startsWith("linear-gradient") || image.startsWith("radial-gradient") || image.startsWith("conic-gradient")) return image;
  if (image.startsWith("/") || image.startsWith("data:") || image.startsWith("https://")) return image;
  return `https://images.unsplash.com/${image}?auto=format&fit=crop&w=1800&q=85`;
};

const cssBackground = (value: string) => {
  if (!value) return "none";
  if (value.startsWith("linear-gradient") || value.startsWith("radial-gradient") || value.startsWith("conic-gradient")) return value;
  return `url("${value}")`;
};
const quotes = [
  "Small steps still move you forward.",
  "Begin where you are. Use what you have.",
  "You do not have to see the whole staircase.",
  "Make room for the work that matters.",
];

function formatTimer(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function formatClock(date: Date, use24Hour: boolean) {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hour12: !use24Hour }).format(date);
}

export default function Workspace() {
  const { supabase, user, loading: authLoading } = useAuth();
  const [panel, setPanel] = useState<PanelName>(null);
  const [settingSection, setSettingSection] = useState<SettingName>("Themes");
  const [guestAccepted, setGuestAccepted] = useState(false);
  const [guestModeReady, setGuestModeReady] = useState(false);
  const [workspaceScopeReady, setWorkspaceScopeReady] = useState(false);
  const [workspaceScopeError, setWorkspaceScopeError] = useState("");
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authDialogMode, setAuthDialogMode] = useState<"signup" | "login">("signup");
  const [workspaceReadyFor, setWorkspaceReadyFor] = useState<string | null>(null);
  const [workspaceSyncStatus, setWorkspaceSyncStatus] = useState<"connecting" | "connected" | "offline" | "error">("offline");
  const [workspaceRealtimeConnected, setWorkspaceRealtimeConnected] = useState(false);
  const [workspaceLoadRetry, setWorkspaceLoadRetry] = useState(0);
  const [accountError, setAccountError] = useState("");
  const [displayNameDraft, setDisplayNameDraft] = useState("");
  const [nameEditing, setNameEditing] = useState(false);
  const [accountBusy, setAccountBusy] = useState(false);
  const [musicTab, setMusicTab] = useState("Sounds");
  const [sceneCategory, setSceneCategory] = useState("All");
  const [selectedMusic, setSelectedMusic] = useState("");
  const [focusView, setFocusView] = useState(false);
  const [focusSelectionView, setFocusSelectionView] = useState(false);
  const [resetConfirmationOpen, setResetConfirmationOpen] = useState(false);
  const [ambientView, setAmbientView] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");
  const [themeMode, setThemeMode] = useState("Home");
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [ambientSecondsLeft, setAmbientSecondsLeft] = useState(30 * 60);
  const [ambientTimerRunning, setAmbientTimerRunning] = useState(false);
  const [clock, setClock] = useState<Date | null>(null);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [taskDraft, setTaskDraft] = useState("");
  const [noteText, setNoteText] = useState("");
  const [localTrack, setLocalTrack] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [backgroundError, setBackgroundError] = useState("");
  const audioRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const lastSyncedWorkspaceRef = useRef<WorkspaceBackup | null>(null);
  const cloudWorkspaceRevisionRef = useRef<number | null>(null);
  const activeUserIdRef = useRef<string | undefined>(undefined);
  const workspaceReadyUserIdRef = useRef<string | null>(null);
  const workspaceSyncInProgressRef = useRef(false);
  const workspaceSaveQueueRef = useRef<WorkspaceBackup[]>([]);
  const pendingRealtimeWorkspaceRef = useRef<{ backup: unknown; revision: number } | null>(null);
  const workspaceQueueUserIdRef = useRef<string | undefined>(undefined);
  const workspaceSyncRetryTimerRef = useRef<number | null>(null);
  const workspaceSaveDebounceTimerRef = useRef<number | null>(null);
  const workspaceLoadRetryTimerRef = useRef<number | null>(null);
  const workspaceRetryAttemptRef = useRef(0);
  const workspaceSyncFunctionRef = useRef<() => Promise<void>>(async () => {});
  const tasks = useWorkspaceStore((state) => state.tasks);
  const completedSessions = useWorkspaceStore((state) => state.completedSessions);
  const activeScene = useWorkspaceStore((state) => state.preferences.activeScene);
  const customBackground = useWorkspaceStore((state) => state.preferences.customBackground);
  const use24Hour = useWorkspaceStore((state) => state.preferences.clock24Hour);
  const showGreeting = useWorkspaceStore((state) => state.preferences.showGreeting);
  const greetingName = useWorkspaceStore((state) => state.preferences.greetingName);
  const note = useWorkspaceStore((state) => state.preferences.noteHtml);
  const focusMinutes = useWorkspaceStore((state) => state.preferences.focusMinutes);
  const breakMinutes = useWorkspaceStore((state) => state.preferences.breakMinutes);
  const updatePreferences = useWorkspaceStore((state) => state.updatePreferences);
  const addTask = useWorkspaceStore((state) => state.addTask);
  const toggleTask = useWorkspaceStore((state) => state.toggleTask);
  const removeTask = useWorkspaceStore((state) => state.removeTask);
  const completeSession = useWorkspaceStore((state) => state.completeSession);
  const doneTasks = tasks.filter((task) => task.done).length;
  const currentScene = scenes[activeScene];
  const background = customBackground || sceneUrl(currentScene.image);
  const userId = user?.id;
  const expectedWorkspaceScope = userId ? `account:${userId}` as const : "guest";
  const workspaceDataReady = workspaceScopeReady &&
    isWorkspaceStorageScopeActive(expectedWorkspaceScope) &&
    (!userId || workspaceReadyFor === userId);
  activeUserIdRef.current = userId;
  workspaceReadyUserIdRef.current = workspaceReadyFor;

  const applyWorkspaceToView = useCallback((backup: WorkspaceBackup) => {
    applyWorkspaceBackup(backup);
    const scene = backup.preferences.activeScene;
    if (scene >= scenes.length) updatePreferences({ activeScene: 0 });
    setNoteText(new DOMParser().parseFromString(backup.preferences.noteHtml, "text/html").body.textContent ?? "");
  }, [updatePreferences]);

  const scheduleWorkspaceRetry = useCallback(() => {
    if (workspaceSyncRetryTimerRef.current !== null) return;
    workspaceRetryAttemptRef.current += 1;
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(workspaceRetryAttemptRef.current - 1, 5));
    workspaceSyncRetryTimerRef.current = window.setTimeout(() => {
      workspaceSyncRetryTimerRef.current = null;
      void workspaceSyncFunctionRef.current();
    }, delay);
  }, []);

  const scheduleWorkspaceLoadRetry = useCallback(() => {
    if (workspaceLoadRetryTimerRef.current !== null) return;
    workspaceRetryAttemptRef.current += 1;
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(workspaceRetryAttemptRef.current - 1, 5));
    workspaceLoadRetryTimerRef.current = window.setTimeout(() => {
      workspaceLoadRetryTimerRef.current = null;
      setWorkspaceLoadRetry((retry) => retry + 1);
    }, delay);
  }, []);

  const receiveWorkspaceUpdate = useCallback((value: unknown, revision: number) => {
    if (activeUserIdRef.current !== userId || workspaceReadyUserIdRef.current !== userId) return;
    if (!Number.isSafeInteger(revision) || revision < 1) {
      throw new Error("The cloud workspace revision is invalid.");
    }
    if (workspaceSyncInProgressRef.current) {
      if (
        !pendingRealtimeWorkspaceRef.current ||
        revision > pendingRealtimeWorkspaceRef.current.revision
      ) {
        pendingRealtimeWorkspaceRef.current = { backup: value, revision };
      }
      return;
    }
    if (cloudWorkspaceRevisionRef.current !== null && revision <= cloudWorkspaceRevisionRef.current) return;
    const backup = parseWorkspaceBackup(value);
    const localBackup = createWorkspaceBackup();
    const base = lastSyncedWorkspaceRef.current ?? createEmptyWorkspaceBackup();
    const reconciliation = mergeWorkspaceChanges(base, localBackup, backup);

    lastSyncedWorkspaceRef.current = backup;
    cloudWorkspaceRevisionRef.current = revision;
    workspaceSaveQueueRef.current = areWorkspaceBackupsEqual(reconciliation.backup, backup)
      ? []
      : [reconciliation.backup];
    if (userId) writeWorkspaceSyncCheckpoint(userId, { revision, backup });
    if (!areWorkspaceBackupsEqual(reconciliation.backup, localBackup)) {
      applyWorkspaceToView(reconciliation.backup);
    }
    if (areWorkspaceBackupsEqual(reconciliation.backup, backup)) {
      localStorage.removeItem(getWorkspaceDirtyStorageKey());
    } else {
      localStorage.setItem(getWorkspaceDirtyStorageKey(), "true");
    }
    if (userId) {
      localStorage.setItem("xstate-active-account", userId);
      localStorage.setItem("xstate-workspace-owner", userId);
    }
    setWorkspaceSyncStatus(workspaceSaveQueueRef.current.length > 0 ? "connecting" : "connected");
    setAccountError("");
    if (workspaceSaveQueueRef.current.length > 0 && workspaceSyncRetryTimerRef.current === null) {
      void workspaceSyncFunctionRef.current();
    }
  }, [applyWorkspaceToView, userId]);

  const syncAccountWorkspace = useCallback(async () => {
    const accountUserId = userId;
    if (!accountUserId || workspaceReadyFor !== accountUserId) return;
    if (workspaceSyncInProgressRef.current) return;
    if (workspaceSaveDebounceTimerRef.current !== null) {
      window.clearTimeout(workspaceSaveDebounceTimerRef.current);
      workspaceSaveDebounceTimerRef.current = null;
    }
    if (workspaceSaveQueueRef.current.length === 0) {
      const currentBackup = createWorkspaceBackup();
      if (lastSyncedWorkspaceRef.current && areWorkspaceBackupsEqual(currentBackup, lastSyncedWorkspaceRef.current)) {
        localStorage.removeItem(getWorkspaceDirtyStorageKey());
        return;
      }
      workspaceSaveQueueRef.current.push(currentBackup);
    }
    workspaceSyncInProgressRef.current = true;
    setWorkspaceSyncStatus(navigator.onLine ? "connecting" : "offline");
    let retryOnFailure = false;
    let conflictAttempts = 0;
    const deferConflictedSave = () => {
      retryOnFailure = true;
      setAccountError((current) =>
        current.startsWith("Could not save account data: The cloud workspace kept changing")
          ? ""
          : current,
      );
      setWorkspaceSyncStatus(navigator.onLine ? "connecting" : "offline");
    };
    try {
      while (workspaceSaveQueueRef.current.length > 0) {
        if (
          activeUserIdRef.current !== accountUserId ||
          workspaceReadyUserIdRef.current !== accountUserId
        ) return;
        const backup = workspaceSaveQueueRef.current[0];
        if (lastSyncedWorkspaceRef.current && areWorkspaceBackupsEqual(backup, lastSyncedWorkspaceRef.current)) {
          workspaceSaveQueueRef.current.shift();
          continue;
        }
        const { data, error } = await supabase.rpc("save_user_workspace", {
          p_data: backup,
          p_expected_revision: cloudWorkspaceRevisionRef.current,
        });
        if (
          activeUserIdRef.current !== accountUserId ||
          workspaceReadyUserIdRef.current !== accountUserId
        ) return;
        if (error) throw error;

        const result = Array.isArray(data) ? data[0] : null;
        if (
          !result ||
          typeof result !== "object" ||
          !("revision" in result) ||
          typeof result.revision !== "number" ||
          !Number.isSafeInteger(result.revision) ||
          result.revision < 1 ||
          !("data" in result) ||
          !("saved" in result) ||
          typeof result.saved !== "boolean"
        ) {
          throw new Error("Supabase returned an invalid workspace save result.");
        }

        const cloudBackup = parseWorkspaceBackup(result.data);
        if (result.saved) {
          conflictAttempts = 0;
          const latestKnownRevision = cloudWorkspaceRevisionRef.current;
          if (latestKnownRevision === null || result.revision >= latestKnownRevision) {
            cloudWorkspaceRevisionRef.current = result.revision;
            lastSyncedWorkspaceRef.current = cloudBackup;
            writeWorkspaceSyncCheckpoint(accountUserId, { revision: result.revision, backup: cloudBackup });
          }
          localStorage.setItem("xstate-active-account", accountUserId);
          localStorage.setItem("xstate-workspace-owner", accountUserId);
          localStorage.removeItem("xstate-guest-mode");
          if (workspaceSaveQueueRef.current[0] &&
            areWorkspaceBackupsEqual(workspaceSaveQueueRef.current[0], backup)) {
            workspaceSaveQueueRef.current.shift();
          }
          if (workspaceSaveQueueRef.current.length === 0 &&
            lastSyncedWorkspaceRef.current &&
            !areWorkspaceBackupsEqual(createWorkspaceBackup(), lastSyncedWorkspaceRef.current)) {
            workspaceSaveQueueRef.current.push(createWorkspaceBackup());
          }
          if (workspaceSaveQueueRef.current.length === 0) localStorage.removeItem(getWorkspaceDirtyStorageKey());
          else localStorage.setItem(getWorkspaceDirtyStorageKey(), "true");
          setAccountError("");
          setWorkspaceSyncStatus(workspaceSaveQueueRef.current.length > 0
            ? "connecting"
            : navigator.onLine ? "connected" : "offline");
          workspaceRetryAttemptRef.current = 0;
          if (workspaceSyncRetryTimerRef.current !== null) {
            window.clearTimeout(workspaceSyncRetryTimerRef.current);
            workspaceSyncRetryTimerRef.current = null;
          }
          if (workspaceSaveDebounceTimerRef.current !== null) {
            window.clearTimeout(workspaceSaveDebounceTimerRef.current);
            workspaceSaveDebounceTimerRef.current = null;
          }
          continue;
        }

        if (cloudWorkspaceRevisionRef.current !== null && result.revision < cloudWorkspaceRevisionRef.current) {
          conflictAttempts += 1;
          if (conflictAttempts >= 6) {
            deferConflictedSave();
            return;
          }
          continue;
        }
        conflictAttempts += 1;
        if (conflictAttempts >= 6) {
          deferConflictedSave();
          return;
        }
        const localBackup = createWorkspaceBackup();
        const base = lastSyncedWorkspaceRef.current ?? createEmptyWorkspaceBackup();
        const reconciliation = mergeWorkspaceChanges(base, localBackup, cloudBackup);
        cloudWorkspaceRevisionRef.current = result.revision;
        lastSyncedWorkspaceRef.current = cloudBackup;
        workspaceSaveQueueRef.current = areWorkspaceBackupsEqual(reconciliation.backup, cloudBackup)
          ? []
          : [reconciliation.backup];
        writeWorkspaceSyncCheckpoint(accountUserId, { revision: result.revision, backup: cloudBackup });
        if (!areWorkspaceBackupsEqual(reconciliation.backup, localBackup)) {
          applyWorkspaceToView(reconciliation.backup);
        }
        if (areWorkspaceBackupsEqual(reconciliation.backup, cloudBackup)) {
          localStorage.removeItem(getWorkspaceDirtyStorageKey());
          setAccountError("");
          setWorkspaceSyncStatus("connected");
          continue;
        }
        localStorage.setItem(getWorkspaceDirtyStorageKey(), "true");
      }
      setWorkspaceSyncStatus(navigator.onLine ? "connected" : "offline");
    } catch (error) {
      if (activeUserIdRef.current !== accountUserId) return;
      setAccountError(`Could not save account data: ${error instanceof Error ? error.message : "Unknown error"}`);
      setWorkspaceSyncStatus(navigator.onLine ? "error" : "offline");
      retryOnFailure = true;
    } finally {
      workspaceSyncInProgressRef.current = false;
      if (retryOnFailure) {
        scheduleWorkspaceRetry();
      } else if (workspaceSaveQueueRef.current.length > 0) {
        window.setTimeout(() => void workspaceSyncFunctionRef.current(), 0);
      }
      const pendingUpdate = pendingRealtimeWorkspaceRef.current;
      pendingRealtimeWorkspaceRef.current = null;
      if (pendingUpdate) receiveWorkspaceUpdate(pendingUpdate.backup, pendingUpdate.revision);
    }
  }, [applyWorkspaceToView, receiveWorkspaceUpdate, scheduleWorkspaceRetry, supabase, userId, workspaceReadyFor]);
  workspaceSyncFunctionRef.current = syncAccountWorkspace;

  const enqueueWorkspaceSnapshot = useCallback((backup = createWorkspaceBackup()) => {
    if (
      !userId ||
      workspaceReadyFor !== userId ||
      workspaceReadyUserIdRef.current !== userId
    ) return;
    const queue = workspaceSaveQueueRef.current;
    const previous = queue[queue.length - 1] ?? lastSyncedWorkspaceRef.current;
    if (previous && areWorkspaceBackupsEqual(previous, backup)) {
      if (
        queue.length > 0 &&
        workspaceSyncRetryTimerRef.current === null &&
        workspaceSaveDebounceTimerRef.current === null
      ) {
        workspaceSaveDebounceTimerRef.current = window.setTimeout(() => {
          workspaceSaveDebounceTimerRef.current = null;
          void workspaceSyncFunctionRef.current();
        }, 500);
      }
      return;
    }
    if (workspaceSyncInProgressRef.current) {
      queue.splice(1, Math.max(0, queue.length - 1), backup);
    } else if (queue.length > 0) {
      queue.splice(0, queue.length, backup);
    } else {
      queue.push(backup);
    }
    localStorage.setItem(getWorkspaceDirtyStorageKey(), "true");
    if (
      workspaceSyncRetryTimerRef.current === null &&
      !workspaceSyncInProgressRef.current
    ) {
      if (workspaceSaveDebounceTimerRef.current !== null) {
        window.clearTimeout(workspaceSaveDebounceTimerRef.current);
      }
      workspaceSaveDebounceTimerRef.current = window.setTimeout(() => {
        workspaceSaveDebounceTimerRef.current = null;
        void workspaceSyncFunctionRef.current();
      }, 500);
    }
  }, [userId, workspaceReadyFor]);

  useEffect(() => {
    if (!userId || workspaceReadyFor !== userId) return;
    const unsubscribe = useWorkspaceStore.subscribe(() => {
      enqueueWorkspaceSnapshot();
    });
    enqueueWorkspaceSnapshot();
    return unsubscribe;
  }, [enqueueWorkspaceSnapshot, userId, workspaceReadyFor]);

  useEffect(() => {
    let cancelled = false;
    setWorkspaceScopeReady(false);
    setWorkspaceScopeError("");
    const scope = userId ? `account:${userId}` as const : "guest";
    void setWorkspaceStorageScope(scope).then(() => {
      if (!cancelled) setWorkspaceScopeReady(true);
    }).catch((error: unknown) => {
      if (!cancelled) {
        setWorkspaceScopeError(`Could not open local workspace: ${error instanceof Error ? error.message : "Unknown error"}`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    const isLegacyHandoffTab = new URLSearchParams(window.location.search).get("notionAuth") === "1";
    const isGuest = localStorage.getItem("xstate-guest-mode") === "true";
    setGuestAccepted(!isLegacyHandoffTab && isGuest);
    setGuestModeReady(true);
    function syncGuestMode(event: StorageEvent) {
      if (!isLegacyHandoffTab && event.key === "xstate-guest-mode") {
        setGuestAccepted(event.newValue === "true");
      }
    }
    window.addEventListener("storage", syncGuestMode);
    return () => window.removeEventListener("storage", syncGuestMode);
  }, []);

  useEffect(() => {
    if (user) {
      setDisplayNameDraft(String(user.user_metadata.full_name ?? user.user_metadata.name ?? ""));
      setAuthDialogOpen(false);
    }
  }, [user]);

  useEffect(() => {
    if (!userId) {
      setWorkspaceReadyFor(null);
      workspaceReadyUserIdRef.current = null;
      setWorkspaceSyncStatus("offline");
      setWorkspaceRealtimeConnected(false);
      workspaceQueueUserIdRef.current = undefined;
      workspaceSaveQueueRef.current = [];
      lastSyncedWorkspaceRef.current = null;
      cloudWorkspaceRevisionRef.current = null;
      if (workspaceSyncRetryTimerRef.current !== null) {
        window.clearTimeout(workspaceSyncRetryTimerRef.current);
        workspaceSyncRetryTimerRef.current = null;
      }
      if (workspaceSaveDebounceTimerRef.current !== null) {
        window.clearTimeout(workspaceSaveDebounceTimerRef.current);
        workspaceSaveDebounceTimerRef.current = null;
      }
      if (workspaceLoadRetryTimerRef.current !== null) {
        window.clearTimeout(workspaceLoadRetryTimerRef.current);
        workspaceLoadRetryTimerRef.current = null;
      }
      return;
    }

    const accountUserId = userId;
    if (workspaceQueueUserIdRef.current !== accountUserId) {
      workspaceQueueUserIdRef.current = accountUserId;
      workspaceSaveQueueRef.current = [];
      workspaceRetryAttemptRef.current = 0;
      if (workspaceSyncRetryTimerRef.current !== null) {
        window.clearTimeout(workspaceSyncRetryTimerRef.current);
        workspaceSyncRetryTimerRef.current = null;
      }
      if (workspaceSaveDebounceTimerRef.current !== null) {
        window.clearTimeout(workspaceSaveDebounceTimerRef.current);
        workspaceSaveDebounceTimerRef.current = null;
      }
    }
    let cancelled = false;
    setWorkspaceReadyFor(null);
    workspaceReadyUserIdRef.current = null;
    setWorkspaceRealtimeConnected(false);
    setWorkspaceSyncStatus(navigator.onLine ? "connecting" : "offline");
    lastSyncedWorkspaceRef.current = null;
    cloudWorkspaceRevisionRef.current = null;
    async function loadWorkspace() {
      try {
        await setWorkspaceStorageScope(`account:${accountUserId}`);
      } catch (scopeError) {
        if (!cancelled) {
          setAccountError(`Could not open local workspace: ${scopeError instanceof Error ? scopeError.message : "Unknown error"}`);
          setWorkspaceSyncStatus("error");
          scheduleWorkspaceLoadRetry();
        }
        return;
      }
      if (cancelled) return;
      const { data, error } = await supabase
        .from("user_workspaces")
        .select("data, revision")
        .eq("user_id", accountUserId)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setAccountError(`Could not load account data: ${error.message}`);
        setWorkspaceSyncStatus(navigator.onLine ? "error" : "offline");
        const localBackup = createWorkspaceBackup();
        let checkpoint: WorkspaceSyncCheckpoint | null = null;
        try {
          checkpoint = readWorkspaceSyncCheckpoint(accountUserId);
        } catch (checkpointError) {
          console.error("Could not read the local workspace sync checkpoint.", checkpointError);
        }
        lastSyncedWorkspaceRef.current = checkpoint?.backup ?? createEmptyWorkspaceBackup();
        cloudWorkspaceRevisionRef.current = checkpoint?.revision ?? null;
        if (!areWorkspaceBackupsEqual(localBackup, lastSyncedWorkspaceRef.current)) {
          localStorage.setItem(getWorkspaceDirtyStorageKey(), "true");
        }
        setWorkspaceReadyFor(accountUserId);
        scheduleWorkspaceLoadRetry();
        return;
      }

      try {
        const cloudBackup = data ? parseWorkspaceBackup(data.data) : createEmptyWorkspaceBackup();
        const cloudRevision = data ? Number(data.revision) : null;
        if (cloudRevision !== null && (!Number.isSafeInteger(cloudRevision) || cloudRevision < 1)) {
          throw new Error("The cloud workspace revision is invalid.");
        }
        if (cancelled) return;

        const localBackup = createWorkspaceBackup();
        const hasPendingLocalChanges = localStorage.getItem(getWorkspaceDirtyStorageKey()) === "true";
        let checkpoint: WorkspaceSyncCheckpoint | null = null;
        try {
          checkpoint = readWorkspaceSyncCheckpoint(accountUserId);
        } catch (checkpointError) {
          console.error("Could not read the local workspace sync checkpoint.", checkpointError);
        }

        let backup = cloudBackup;
        const mergeBase = checkpoint?.backup ?? cloudBackup;
        const hasLocalChanges = hasPendingLocalChanges ||
          (checkpoint !== null && !areWorkspaceBackupsEqual(localBackup, checkpoint.backup));

        if (hasLocalChanges) {
          const reconciliation = mergeWorkspaceChanges(mergeBase, localBackup, cloudBackup);
          backup = reconciliation.backup;
        }

        lastSyncedWorkspaceRef.current = cloudBackup;
        cloudWorkspaceRevisionRef.current = cloudRevision;
        workspaceSaveQueueRef.current = areWorkspaceBackupsEqual(backup, cloudBackup) ? [] : [backup];
        writeWorkspaceSyncCheckpoint(accountUserId, { revision: cloudRevision, backup: cloudBackup });
        applyWorkspaceToView(backup);
        localStorage.setItem("xstate-active-account", accountUserId);
        localStorage.setItem("xstate-workspace-owner", accountUserId);
        if (areWorkspaceBackupsEqual(backup, cloudBackup)) {
          localStorage.removeItem(getWorkspaceDirtyStorageKey());
        } else {
          localStorage.setItem(getWorkspaceDirtyStorageKey(), "true");
        }
        setAccountError("");
        setWorkspaceReadyFor(accountUserId);
        workspaceRetryAttemptRef.current = 0;
        if (workspaceSyncRetryTimerRef.current !== null) {
          window.clearTimeout(workspaceSyncRetryTimerRef.current);
          workspaceSyncRetryTimerRef.current = null;
        }
        if (workspaceLoadRetryTimerRef.current !== null) {
          window.clearTimeout(workspaceLoadRetryTimerRef.current);
          workspaceLoadRetryTimerRef.current = null;
        }
      } catch (loadError) {
        setAccountError(`Could not prepare account data: ${loadError instanceof Error ? loadError.message : "Unknown error"}`);
        setWorkspaceSyncStatus("error");
        scheduleWorkspaceLoadRetry();
      }
    }

    void loadWorkspace();
    return () => {
      cancelled = true;
      if (workspaceLoadRetryTimerRef.current !== null) {
        window.clearTimeout(workspaceLoadRetryTimerRef.current);
        workspaceLoadRetryTimerRef.current = null;
      }
    };
  }, [applyWorkspaceToView, scheduleWorkspaceLoadRetry, supabase, userId, workspaceLoadRetry]);

  useEffect(() => {
    if (!userId || workspaceReadyFor !== userId) return;

    const accountUserId = userId;
    const channel = supabase
      .channel(`workspace:${accountUserId}`)
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "user_workspaces",
        filter: `user_id=eq.${accountUserId}`,
      }, (payload) => {
        if (activeUserIdRef.current !== accountUserId) return;
        if (payload.eventType === "DELETE") return;
        const row = payload.new as { data: unknown; revision?: number };
        try {
          receiveWorkspaceUpdate(row.data, Number(row.revision));
        } catch (error) {
          setAccountError(`Could not apply a workspace update: ${error instanceof Error ? error.message : "Unknown error"}`);
          setWorkspaceSyncStatus("error");
        }
      })
      .subscribe((status) => {
        if (activeUserIdRef.current !== accountUserId) return;
        setWorkspaceRealtimeConnected(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") {
          setWorkspaceSyncStatus("connected");
          workspaceRetryAttemptRef.current = 0;
          if (workspaceLoadRetryTimerRef.current !== null) {
            window.clearTimeout(workspaceLoadRetryTimerRef.current);
            workspaceLoadRetryTimerRef.current = null;
          }
          void supabase
            .from("user_workspaces")
            .select("data, revision")
            .eq("user_id", accountUserId)
            .maybeSingle()
            .then(({ data, error }) => {
              if (activeUserIdRef.current !== accountUserId) return;
              if (error) {
                setAccountError(`Could not refresh account data: ${error.message}`);
                setWorkspaceSyncStatus("error");
              } else if (data) {
                try {
                  receiveWorkspaceUpdate(data.data, Number(data.revision));
                } catch (updateError) {
                  setAccountError(`Could not apply a workspace update: ${updateError instanceof Error ? updateError.message : "Unknown error"}`);
                  setWorkspaceSyncStatus("error");
                }
              }
            });
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setWorkspaceSyncStatus(navigator.onLine ? "error" : "offline");
          setAccountError("Live workspace sync is unavailable. Check your connection and Supabase Realtime settings.");
          scheduleWorkspaceLoadRetry();
        }
      });

    return () => {
      setWorkspaceSyncStatus("offline");
      setWorkspaceRealtimeConnected(false);
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId, workspaceReadyFor, workspaceLoadRetry, receiveWorkspaceUpdate, scheduleWorkspaceLoadRetry]);

  useEffect(() => {
    const onOnline = () => {
      workspaceRetryAttemptRef.current = 0;
      if (workspaceSyncRetryTimerRef.current !== null) {
        window.clearTimeout(workspaceSyncRetryTimerRef.current);
        workspaceSyncRetryTimerRef.current = null;
      }
      if (workspaceLoadRetryTimerRef.current !== null) {
        window.clearTimeout(workspaceLoadRetryTimerRef.current);
        workspaceLoadRetryTimerRef.current = null;
      }
      if (userId) {
        setWorkspaceLoadRetry((retry) => retry + 1);
      }
    };
    const onOffline = () => {
      setWorkspaceSyncStatus("offline");
      setWorkspaceRealtimeConnected(false);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [userId, workspaceReadyFor]);

  useEffect(() => {
    const tick = () => setClock(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setNoteText(new DOMParser().parseFromString(note, "text/html").body.textContent ?? "");
  }, [note]);

  useEffect(() => {
    if (!timerRunning || !workspaceDataReady) return;
    const id = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, workspaceDataReady]);

  useEffect(() => {
    if (!resetConfirmationOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setResetConfirmationOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [resetConfirmationOpen]);

  useEffect(() => {
    if (!ambientView || !ambientTimerRunning) return;
    const id = window.setInterval(() => setAmbientSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [ambientView, ambientTimerRunning]);

  useEffect(() => {
    if (ambientSecondsLeft === 0) setAmbientTimerRunning(false);
  }, [ambientSecondsLeft]);

  useEffect(() => {
    if (!timerRunning || secondsLeft !== 0 || !workspaceDataReady) return;
    setTimerRunning(false);
    if (timerMode === "focus") {
      completeSession();
      setTimerMode("break");
      setSecondsLeft(breakMinutes * 60);
    } else {
      setFocusView(false);
      setTimerMode("focus");
      setSecondsLeft(focusMinutes * 60);
    }
  }, [timerRunning, secondsLeft, timerMode, breakMinutes, focusMinutes, completeSession, workspaceDataReady]);

  useEffect(() => () => {
    sourceRef.current?.stop();
    void audioRef.current?.close();
    if (localTrack) URL.revokeObjectURL(localTrack);
  }, [localTrack]);

  function continueAsGuest() {
    localStorage.setItem("xstate-guest-mode", "true");
    localStorage.removeItem("xstate-active-account");
    setGuestAccepted(true);
  }

  async function saveDisplayName() {
    const name = displayNameDraft.trim();
    if (!name) {
      setAccountError("Display name cannot be empty.");
      return;
    }
    setAccountBusy(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: name } });
    setAccountBusy(false);
    if (error) setAccountError(`Could not update display name: ${error.message}`);
    else {
      setAccountError("");
      setNameEditing(false);
    }
  }

  async function signOut() {
    localStorage.setItem("xstate-guest-mode", "true");
    localStorage.removeItem("xstate-active-account");
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) {
      localStorage.removeItem("xstate-guest-mode");
      if (userId) localStorage.setItem("xstate-active-account", userId);
      setAccountError(`Could not sign out: ${error.message}`);
    } else {
      setGuestAccepted(true);
      setAccountError("");
    }
  }

  async function deleteAccount() {
    if (!window.confirm("Permanently delete your XState account and synced workspace data? This cannot be undone.")) return;
    const deletedUserId = userId;
    setAccountBusy(true);
    const { error } = await supabase.rpc("delete_user_account");
    setAccountBusy(false);
    if (error) {
      setAccountError(`Could not delete account: ${error.message}`);
      return;
    }
    if (deletedUserId) {
      localStorage.removeItem(`xstate-workspace:account:${deletedUserId}`);
      localStorage.removeItem(`xstate-workspace-dirty:account:${deletedUserId}`);
      localStorage.removeItem(`${workspaceSyncCheckpointPrefix}${deletedUserId}`);
      if (localStorage.getItem("xstate-workspace-owner") === deletedUserId) {
        localStorage.removeItem("xstate-workspace-owner");
        localStorage.removeItem("xstate-workspace:legacy-unassigned");
        localStorage.removeItem("xstate-workspace");
        localStorage.removeItem("xstate-workspace-dirty");
        for (const key of [
          "xstate-name",
          "xstate-note",
          "xstate-scene",
          "xstate-custom-background",
          "xstate-clock-24h",
          "xstate-show-greeting",
          "xstate-focus-minutes",
          "xstate-break-minutes",
        ]) {
          localStorage.removeItem(key);
        }
      }
    }
    await signOut();
  }

  function openPanel(nextPanel: PanelName) {
    setPanel((current) => current === nextPanel ? null : nextPanel);
  }

  function startFocus() {
    setAmbientView(false);
    setAmbientTimerRunning(false);
    setFocusSelectionView(true);
    setFocusView(true);
    setThemeMode("Focus");
    if (secondsLeft === 0) {
      setSecondsLeft(focusMinutes * 60);
    }
    setTimerRunning(true);
  }

  function confirmResetFocus() {
    setTimerRunning(false);
    setTimerMode("focus");
    setSecondsLeft(focusMinutes * 60);
    setFocusView(false);
    setFocusSelectionView(true);
    setResetConfirmationOpen(false);
  }

  function requestFocusReset() {
    setResetConfirmationOpen(true);
  }

  function skipFocus() {
    setTimerRunning(false);
    setAmbientView(false);
    const nextMode = timerMode === "focus" ? "break" : "focus";
    setTimerMode(nextMode);
    setSecondsLeft((nextMode === "focus" ? focusMinutes : breakMinutes) * 60);
  }

  function submitTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = taskDraft.trim();
    if (!title) return;
    addTask(title);
    setTaskDraft("");
  }

  async function selectSound(name: string, frequency: number) {
    setSelectedMusic(name);
    if (sourceRef.current) {
      sourceRef.current.stop();
      sourceRef.current = null;
    }
    const context = audioRef.current ?? new AudioContext();
    audioRef.current = context;
    if (context.state === "suspended") await context.resume();
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) channel[index] = (Math.random() * 2 - 1) * 0.18;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = gainRef.current ?? context.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.value = frequency;
    gain.gain.value = 0.045;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
    sourceRef.current = source;
    gainRef.current = gain;
  }

  function stopSound() {
    sourceRef.current?.stop();
    sourceRef.current = null;
    setSelectedMusic("");
  }

  function selectScene(index: number) {
    updatePreferences({ activeScene: index, customBackground: "" });
    setBackgroundError("");
  }

  function uploadBackground(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    setBackgroundError("");
    reader.addEventListener("error", () => setBackgroundError("Could not load this image."));
    reader.addEventListener("load", () => {
      if (typeof reader.result !== "string") {
        setBackgroundError("Could not load this image.");
        return;
      }
      updatePreferences({ customBackground: reader.result });
    });
    reader.readAsDataURL(file);
  }

  function enterFocusSelection() {
    setAmbientView(false);
    setAmbientTimerRunning(false);
    setTimerRunning(false);
    setFocusView(false);
    setFocusSelectionView(true);
    setThemeMode("Focus");
  }

  function goHome() {
    setFocusView(false);
    setFocusSelectionView(false);
    setAmbientView(false);
    setAmbientTimerRunning(false);
    setThemeMode("Home");
    setTimerRunning(false);
  }

  function enterAmbientMode() {
    setAmbientView(true);
    setAmbientTimerRunning(false);
    setAmbientSecondsLeft(focusMinutes * 60);
    setFocusSelectionView(false);
    setFocusView(false);
    setThemeMode("Ambient");
    setTimerRunning(false);
  }

  function toggleAmbientTimer() {
    if (ambientTimerRunning) {
      setAmbientTimerRunning(false);
      return;
    }
    if (ambientSecondsLeft === 0) setAmbientSecondsLeft(focusMinutes * 60);
    setAmbientTimerRunning(true);
  }

  function startTimerMode() {
    if (timerRunning) {
      setTimerRunning(false);
      return;
    }
    if (!focusView) {
      startFocus();
      return;
    }
    setTimerRunning(true);
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }

  function updateNote(html: string, text: string) {
    updatePreferences({ noteHtml: html });
    setNoteText(text);
  }

  function updateGreeting(value: string) {
    updatePreferences({ greetingName: value });
  }

  function updateClockPreference(value: boolean) {
    updatePreferences({ clock24Hour: value });
  }

  async function shareWorkspace() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMessage("Link copied");
    } catch {
      setShareMessage("Copy the address from your browser");
    }
  }

  const visibleScenes = scenes.filter((scene) => sceneCategory === "All" || scene.category === sceneCategory);
  if (workspaceScopeError) {
    return <main className="auth-screen"><section className="auth-card auth-result"><h1>Could not open workspace</h1><p className="auth-intro" role="alert">{workspaceScopeError}</p></section></main>;
  }
  if (
    authLoading ||
    !guestModeReady ||
    !workspaceScopeReady ||
    !isWorkspaceStorageScopeActive(expectedWorkspaceScope) ||
    (userId && workspaceReadyFor !== userId)
  ) {
    return <main className="auth-screen"><p className="auth-loading">Loading your workspace…</p></main>;
  }

  if (!user && !guestAccepted) {
    return <AuthPanel variant="welcome" onGuest={continueAsGuest} />;
  }

  return (
    <MotionConfig reducedMotion="user">
    <main id="home" className="focus-app" style={{ "--workspace-image": cssBackground(background) } as React.CSSProperties}>
      <div className="focus-backdrop" />
      <header className="focus-topbar">
        <a className="workspace-name" href="#home" onClick={goHome} aria-label="XState home">XSTATE</a>
        <button className="quote-button" onClick={() => setQuoteIndex((index) => (index + 1) % quotes.length)} aria-label="Show another quote">“{quotes[quoteIndex]}”</button>
      </header>

      {ambientView && <div className="ambient-clock"><span>FOCUS</span><strong>{formatTimer(ambientSecondsLeft)}</strong><button onClick={toggleAmbientTimer} aria-label={ambientTimerRunning ? "Pause ambient timer" : "Start ambient timer"}>{ambientTimerRunning ? <Pause size={15} /> : <Play size={15} />}</button></div>}

      <section className={`clock-center ${ambientView ? "clock-hidden" : ""}`}>
        <AnimatePresence mode="wait">
          {!ambientView && <motion.div
            key={focusView ? "focus" : focusSelectionView ? "selection" : "home"}
            className="clock-content"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {focusSelectionView && <div className="focus-prompt"><h1 aria-live="polite"><AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={focusView ? `${timerRunning ? "running" : "paused"}-${timerMode}` : "focus-prompt"}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              >
                {focusView
                  ? timerRunning
                    ? "Session progress"
                    : timerMode === "focus"
                      ? "Pause is part of the process. Take a breath, then keep going."
                      : "Enjoy this moment to recharge. You’re making progress."
                  : "What do you want to focus on?"}
              </motion.span>
            </AnimatePresence></h1><div className="focus-presets" role="tablist"><button className={timerMode === "focus" ? "preset-active" : ""} onClick={() => { setTimerMode("focus"); updatePreferences({ focusMinutes: 30 }); setSecondsLeft(30 * 60); }}>FOCUS</button><button className={timerMode === "break" && breakMinutes === 5 ? "preset-active" : ""} onClick={() => { setTimerMode("break"); updatePreferences({ breakMinutes: 5 }); setSecondsLeft(5 * 60); }}>SHORT BREAK</button><button className={timerMode === "break" && breakMinutes === 15 ? "preset-active" : ""} onClick={() => { setTimerMode("break"); updatePreferences({ breakMinutes: 15 }); setSecondsLeft(15 * 60); }}>LONG BREAK</button></div><span className="preset-dots" aria-label={`${completedSessions % 4} of 4 focus sessions completed${timerRunning && timerMode === "focus" ? ", focus session active" : ""} in this cycle`}>{[0, 1, 2, 3].map((index) => <i key={index} className={`${index < completedSessions % 4 ? "preset-dot-complete" : ""} ${timerRunning && timerMode === "focus" && index === completedSessions % 4 ? "preset-dot-active" : ""}`} />)}</span></div>}
            {showGreeting && !focusSelectionView && !focusView && <p className="clock-greeting">{clock && clock.getHours() < 12 ? "Good morning" : clock && clock.getHours() < 18 ? "Good afternoon" : "Good evening"}, {greetingName}.</p>}
            {!focusSelectionView && !focusView ? (
              <div className="clock-readout clock-static" aria-label="Current time">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.span key={clock ? formatClock(clock, use24Hour) : "--:--"} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
                    {clock ? formatClock(clock, use24Hour) : "--:--"}
                  </motion.span>
                </AnimatePresence>
              </div>
            ) : (
              <div className={`clock-readout ${focusView ? "clock-is-focus" : ""}`} role="timer" aria-label={`Focus timer: ${formatTimer(secondsLeft)}`}>
                <span className="timer-digits" aria-hidden="true">
                  {formatTimer(secondsLeft).split("").map((digit, index) => digit === ":"
                    ? <span key={`separator-${index}`}>{digit}</span>
                    : <span className="timer-digit-slot" key={`digit-${index}`}>
                      <AnimatePresence initial={false} mode="popLayout">
                        <motion.span
                          key={digit}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                        >
                          {digit}
                        </motion.span>
                      </AnimatePresence>
                    </span>)}
                </span>
              </div>
            )}
            {focusView && <div className="focus-clock-controls">
              <button className="clock-control" onClick={requestFocusReset} aria-label="Reset focus timer"><RotateCcw size={15} /></button>
              <button className="clock-control-main" onClick={startTimerMode}>{timerRunning ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}{timerRunning ? `PAUSE ${timerMode.toUpperCase()}` : `START ${timerMode.toUpperCase()}`}</button>
              <button className="clock-control" onClick={skipFocus} aria-label="End focus timer"><SkipForward size={15} /></button>
            </div>}
            {focusSelectionView && !focusView && <button className="begin-focus" onClick={startFocus}><Play size={12} fill="currentColor" /> START {timerMode.toUpperCase()} <span>{timerMode === "focus" ? focusMinutes : breakMinutes} MIN</span></button>}
          </motion.div>}
        </AnimatePresence>
      </section>

      <div className="floating-dock dock-left" aria-label="Workspace panels">
        <button className={panel === "tasks" ? "dock-active" : ""} onClick={() => openPanel("tasks")} aria-label="Tasks" title="Tasks"><List size={17} /></button>
        <button className={panel === "music" ? "dock-active" : ""} onClick={() => openPanel("music")} aria-label="Sounds" title="Sounds">{selectedMusic ? <Volume2 size={17} /> : <Music2 size={17} />}</button>
        <button className={panel === "notes" ? "dock-active" : ""} onClick={() => openPanel("notes")} aria-label="Notepad" title="Notepad"><PenLine size={17} /></button>
      </div>

      <div className="floating-dock dock-right" aria-label="Workspace controls">
        <button className={ambientView ? "dock-active" : ""} onClick={enterAmbientMode} aria-label="Ambient mode" title="Ambient"><Cloud size={16} /></button>
        <button className={!focusSelectionView && !focusView && !ambientView ? "dock-active" : ""} onClick={goHome} aria-label="Home clock" title="Home"><Home size={16} /></button>
        <button className={focusSelectionView || focusView ? "dock-active" : ""} onClick={enterFocusSelection} aria-label="Focus timer" title="Focus"><Sun size={16} /></button>
        <button className={panel === "settings" ? "dock-active" : ""} onClick={() => openPanel("settings")} aria-label="Settings" title="Settings"><Settings size={16} /></button>
        <button onClick={toggleFullscreen} aria-label="Toggle fullscreen" title="Fullscreen"><Maximize2 size={16} /></button>
      </div>

      <AnimatePresence>
        {panel === "tasks" && <motion.section className="floating-panel task-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} aria-label="Tasks">
          <header className="panel-titlebar"><span className="panel-icon"><List size={17} /></span><h2>Tasks</h2><button className="panel-action" aria-label="Task settings" onClick={() => { setSettingSection("Tasks"); setPanel("settings"); }}><Settings size={17} /></button></header>
          <div className="task-card-content">
            <div className="task-card-list">
              {tasks.map((task) => <div className={`task-card-row ${task.done ? "task-card-done" : ""}`} key={task.id}>
                <button className="square-check" onClick={() => toggleTask(task.id)} aria-label={task.done ? "Mark incomplete" : "Mark complete"}>{task.done && <Check size={13} />}</button>
                <span>{task.title}</span><button className="remove-task" onClick={() => removeTask(task.id)} aria-label={`Remove ${task.title}`}><Trash2 size={14} /></button>
              </div>)}
              {tasks.length < 3 && Array.from({ length: Math.min(3 - tasks.length, 3) }, (_, index) => <div className="task-card-placeholder" key={`placeholder-${index}`}><span className="square-check" /><span>Add a task</span></div>)}
            </div>
            <form className="task-card-add" onSubmit={submitTask}><input value={taskDraft} onChange={(event) => setTaskDraft(event.target.value)} placeholder="Add a task..." aria-label="New task" maxLength={100} /><button type="submit" aria-label="Add task"><Plus size={16} /></button></form>
            <div className="task-card-footer"><span>{doneTasks} of {tasks.length} complete</span><button onClick={() => { setSettingSection("Tasks"); setPanel("settings"); }}>TASK OPTIONS <ChevronRight size={13} /></button></div>
          </div>
        </motion.section>}

        {panel === "music" && <motion.section className="floating-panel music-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} aria-label="Sounds and playlists">
          <header className="music-card-heading"><div className="music-tabs">{["Sounds", "My Music", "Playlist Library"].map((tab) => <button key={tab} className={musicTab === tab ? "tab-active" : ""} onClick={() => setMusicTab(tab)}>{tab}</button>)}</div><button className="panel-close" onClick={() => setPanel(null)} aria-label="Close music panel"><X size={17} /></button></header>
          {musicTab === "Sounds" && <div className="sound-grid">{musicChoices.map((sound) => <button key={sound.name} className={`sound-tile ${selectedMusic === sound.name ? "sound-selected" : ""}`} onClick={() => selectedMusic === sound.name ? stopSound() : void selectSound(sound.name, sound.frequency)}><Music2 className="sound-emoji" size={22} /><span>{sound.name}</span>{selectedMusic === sound.name && <span className="sound-playing"><i /><i /><i /></span>}</button>)}</div>}
          {musicTab === "My Music" && <div className="my-music-panel"><Music2 size={22} /><h3>Bring your own soundtrack</h3><p>Choose an audio file from your device for this session.</p><label className="upload-track"><Upload size={15} /> SELECT AUDIO FILE<input type="file" accept="audio/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) { if (localTrack) URL.revokeObjectURL(localTrack); setLocalTrack(URL.createObjectURL(file)); } }} /></label>{localTrack && <audio controls src={localTrack} className="local-audio" />}</div>}
          {musicTab === "Playlist Library" && <><div className="playlist-note"><Headphones size={18} /><span>Ambient sets made for a quieter kind of focus.</span></div><div className="playlist-grid">{["Slow morning", "Rainy pages", "After hours", "Piano room", "Soft focus", "Long way home"].map((name, index) => <button key={name} className="playlist-tile" onClick={() => void selectSound(musicChoices[index].name, musicChoices[index].frequency)}><Music2 size={18} /><strong>{name}</strong><small>AMBIENT MIX</small></button>)}</div></>}
          <footer className="music-card-footer"><span>{selectedMusic ? `PLAYING · ${selectedMusic.toUpperCase()}` : "CHOOSE A SOUND TO BEGIN"}</span>{selectedMusic && <button onClick={stopSound}><VolumeX size={14} /> STOP</button>}</footer>
        </motion.section>}

        {panel === "notes" && <motion.section className="floating-panel notes-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} aria-label="Notepad">
          <header className="panel-titlebar"><span className="panel-icon"><PenLine size={16} /></span><div><h2>Notepad</h2><small>{noteText.trim() ? noteText.trim().split(/\s+/).length : 0} words · {noteText.length} chars</small></div><button className="panel-action" aria-label="Clear note" onClick={() => updateNote("<p></p>", "")}><Trash2 size={15} /></button><button className="panel-action" aria-label="Close notes" onClick={() => setPanel(null)}><X size={16} /></button></header>
          <NoteEditor content={note} onChange={updateNote} />
        </motion.section>}

        {panel === "settings" && <motion.aside className="settings-drawer" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }} aria-label="Settings">
          <button className="settings-close" onClick={() => setPanel(null)} aria-label="Close settings"><X size={20} /></button>
          <nav className="settings-nav" aria-label="Settings sections"><div className="settings-nav-spacer" />
            {settingSections.map(({ name, icon: Icon }) => <button className={settingSection === name ? "settings-nav-active" : ""} key={name} onClick={() => setSettingSection(name)}><Icon size={15} /><span>{name}</span></button>)}

          </nav>
          <section className="settings-content">
            <div className="settings-heading"><span className="settings-kicker">WORKSPACE SETTINGS</span><h1>{settingSection}</h1><p>{settingSection === "Themes" ? "Choose a background for your space." : `Adjust your ${settingSection.toLowerCase()} experience.`}</p></div>
            {settingSection === "Themes" && <div className="settings-theme-content">
              <div className="theme-mode-switch">{["Home", "Focus", "Ambient"].map((name) => <button key={name} className={themeMode === name ? "theme-mode-active" : ""} onClick={() => { setThemeMode(name); if (name === "Focus") enterFocusSelection(); if (name === "Home") { setFocusView(false); setFocusSelectionView(false); setAmbientView(false); setAmbientTimerRunning(false); setTimerRunning(false); } if (name === "Ambient") enterAmbientMode(); }}>{name}{themeMode === name && <i />}</button>)}</div>
              <div className="theme-preview" style={{ backgroundImage: cssBackground(background) }}><span>{focusSelectionView || focusView ? formatTimer(secondsLeft) : clock ? formatClock(clock, use24Hour) : "--:--"}</span><small>{currentScene.name}</small></div>
              <div className="custom-background"><span>CUSTOM BACKGROUND</span><label><Upload size={14} /> UPLOAD IMAGE<input type="file" accept="image/*" onChange={(event) => uploadBackground(event.target.files?.[0])} /></label></div>
              {backgroundError && <p className="wallpaper-error" role="status">{backgroundError}</p>}
              <div className="theme-library"><div className="theme-library-title"><h2>Background library</h2><button onClick={() => setSceneCategory("All")}>VIEW ALL <ChevronRight size={13} /></button></div>
                <div className="theme-categories">{["All", "Abstract", "Pixel", "Gradients", "Dark Fantasy", "Scenic", "Nature", "Urban", "Custom"].map((category) => <button key={category} className={sceneCategory === category ? "category-active" : ""} onClick={() => setSceneCategory(category)}>{category}</button>)}</div>
                <div className="theme-grid">{visibleScenes.map((scene) => { const index = scenes.indexOf(scene); return <button key={scene.name} className={`theme-tile ${activeScene === index && !customBackground ? "theme-tile-active" : ""}`} onClick={() => selectScene(index)}><span className="theme-tile-image" style={{ backgroundImage: cssBackground(sceneUrl(scene.image)) || "linear-gradient(145deg,#181818,#050505)" }} />{activeScene === index && !customBackground && <Check size={14} />}<strong>{scene.name}</strong></button>; })}</div>
              </div>
            </div>}
            {settingSection === "Timer" && <div className="settings-form"><label>Focus duration <span><input type="number" min="1" max="180" value={focusMinutes} onChange={(event) => { const value = Math.min(180, Math.max(1, Number(event.target.value) || 1)); updatePreferences({ focusMinutes: value }); if (!timerRunning && timerMode === "focus") setSecondsLeft(value * 60); }} /> MIN</span></label><label>Break duration <span><input type="number" min="1" max="60" value={breakMinutes} onChange={(event) => { const value = Math.min(60, Math.max(1, Number(event.target.value) || 1)); updatePreferences({ breakMinutes: value }); if (!timerRunning && timerMode === "break") setSecondsLeft(value * 60); }} /> MIN</span></label><div className="settings-divider" /><p>Completed focus sessions are counted automatically.</p><button className="plain-setting" onClick={requestFocusReset}><RotateCcw size={15} /> RESET CURRENT TIMER</button></div>}
            {settingSection === "Clock" && <div className="settings-form"><label>Greeting name <input className="text-setting" value={greetingName} onChange={(event) => updateGreeting(event.target.value)} /></label><button className="setting-toggle" onClick={() => updateClockPreference(!use24Hour)}><span>24-hour clock</span><i className={use24Hour ? "toggle-on" : ""} /></button><button className="setting-toggle" onClick={() => updatePreferences({ showGreeting: !showGreeting })}><span>Show greeting</span><i className={showGreeting ? "toggle-on" : ""} /></button></div>}
            {settingSection === "Tasks" && <div className="settings-form"><div className="setting-summary"><strong>{tasks.length}</strong><span>TOTAL TASKS</span></div><div className="setting-summary"><strong>{doneTasks}</strong><span>COMPLETED</span></div><button className="plain-setting" onClick={() => setPanel("tasks")}><List size={15} /> OPEN TASKS</button><button className="plain-setting" onClick={() => tasks.filter((task) => task.done).forEach((task) => removeTask(task.id))}><Trash2 size={15} /> CLEAR COMPLETED</button></div>}
            {settingSection === "Stats" && <div className="stats-overview"><div className="stat-large"><strong>{completedSessions}</strong><span>FOCUS SESSIONS</span></div><div className="stat-large"><strong>{completedSessions * focusMinutes}</strong><span>MINUTES FOCUSED</span></div><div className="stats-bars">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <div key={`${day}-${index}`}><span style={{ height: `${Math.max(6, ((completedSessions + index * 2) % 7) * 13)}%` }} /><small>{day}</small></div>)}</div></div>}
            {settingSection === "Quotes" && <div className="quote-settings"><Quote size={28} /><blockquote>“{quotes[quoteIndex]}”</blockquote><button className="plain-setting" onClick={() => setQuoteIndex((index) => (index + 1) % quotes.length)}>SHOW ANOTHER <ChevronRight size={14} /></button></div>}
            {settingSection === "Extras" && <div className="settings-form"><button className="setting-toggle" onClick={() => openPanel("music")}><span>Ambient sounds</span><Music2 size={16} /></button><button className="setting-toggle" onClick={toggleFullscreen}><span>Full screen</span><Maximize2 size={16} /></button><p>Ambient sounds are generated locally in your browser.</p></div>}
            {settingSection === "Rooms" && <div className="empty-setting"><Users size={30} /><h2>Focus together</h2><p>Shared rooms and live presence need an XState account and server connection.</p><button disabled>ROOMS COMING LATER</button></div>}
            {settingSection === "Share" && <div className="empty-setting"><Share2 size={28} /><h2>Share your space</h2><p>Send a link to this focus workspace.</p><button onClick={() => void shareWorkspace()}>{shareMessage || "COPY WORKSPACE LINK"}</button></div>}
            {settingSection === "Account" && (user ? (() => {
              const avatar = user.user_metadata.avatar_url ?? user.user_metadata.picture;
              const name = String(user.user_metadata.full_name ?? user.user_metadata.name ?? user.email?.split("@")[0] ?? "XState user");
              const provider = String(user.app_metadata.provider ?? user.app_metadata.providers?.[0] ?? "email");
              return <div className="account-content">
                <div className="account-profile">
                  <div className="account-avatar">{typeof avatar === "string" && avatar ? <NextImage src={avatar} alt="" width={49} height={49} unoptimized /> : <UserCircle size={30} />}</div>
                  <div><h2>{name}</h2><p>{user.email}</p></div>
                </div>
                <div className="account-details">
                  <div><span>Sign-in method</span><strong><ShieldCheck size={14} />{provider === "google" ? "Google" : "Email"}</strong></div>
                  <div><span>Account status</span><strong><i className="account-status-dot" />Active</strong></div>
                  <div><span>Workspace sync</span><strong><Cloud size={14} />{workspaceRealtimeConnected ? "Realtime" : workspaceSyncStatus === "connecting" ? "Connecting…" : workspaceSyncStatus === "error" ? "Unavailable" : "Offline"}</strong></div>
                </div>
                <div className="account-name-edit">
                  {nameEditing ? <>
                    <label htmlFor="account-display-name">Display name</label>
                    <input id="account-display-name" value={displayNameDraft} onChange={(event) => setDisplayNameDraft(event.target.value)} maxLength={80} />
                    <div className="account-actions-row">
                      <button className="plain-setting" disabled={accountBusy} onClick={() => void saveDisplayName()}><Check size={14} /> SAVE NAME</button>
                      <button className="account-cancel" onClick={() => { setNameEditing(false); setAccountError(""); }}>CANCEL</button>
                    </div>
                  </> : <button className="plain-setting" onClick={() => { setDisplayNameDraft(name); setNameEditing(true); setAccountError(""); }}><UserCircle size={14} /> CHANGE DISPLAY NAME</button>}
                </div>
                {accountError && <p className="account-error" role="alert">{accountError}</p>}
                <div className="account-actions">
                  <button className="plain-setting" onClick={() => void signOut()}><LogOut size={14} /> SIGN OUT</button>
                  <button className="account-delete" disabled={accountBusy} onClick={() => void deleteAccount()}><Trash2 size={14} /> DELETE ACCOUNT</button>
                </div>
                <p className="account-sync-note">Your tasks, notes, and workspace preferences sync to this account.</p>
              </div>;
            })() : <div className="account-content account-guest">
              <div className="account-profile"><div className="account-avatar"><UserCircle size={30} /></div><div><h2>Guest</h2><p>This workspace is saved on this device.</p></div></div>
              <div className="account-details"><div><span>Account status</span><strong><i className="account-status-dot" />Guest</strong></div><div><span>Workspace data</span><strong><Mail size={14} />Stored locally</strong></div></div>
              {accountError && <p className="account-error" role="alert">{accountError}</p>}
              <div className="account-actions">
                <button className="plain-setting" onClick={() => { setAuthDialogMode("login"); setAuthDialogOpen(true); }}><LogOut size={14} /> SIGN IN</button>
                <button className="plain-setting" onClick={() => { setAuthDialogMode("signup"); setAuthDialogOpen(true); }}><UserCircle size={14} /> CREATE ACCOUNT</button>
              </div>
              <p className="account-sync-note">Guest data stays on this device and is not transferred to an account.</p>
            </div>)}
            {settingSection === "Support" && <div className="empty-setting"><HelpCircle size={28} /><h2>Need a hand?</h2><p>Use the clock to start a focus session. Your tasks and notes are available from the lower-left dock.</p><button onClick={() => setPanel(null)}>BACK TO WORKSPACE</button></div>}
            {settingSection === "What's New" && <div className="empty-setting"><Sparkles size={28} /><h2>XState updates</h2><p>This workspace includes focus and break timers, task tracking, local notes, ambient sound, and custom scenes.</p></div>}
            {settingSection === "Getting Started" && <div className="empty-setting"><PlayCircle size={28} /><h2>Make a little space</h2><p>Start a focus block from the center clock. Open Tasks, Sounds, and Notepad from the dock; choose a scene in Settings.</p><button onClick={() => setPanel(null)}>START HERE</button></div>}
          </section>
        </motion.aside>}
      </AnimatePresence>
      <AnimatePresence>
        {panel && <motion.button
          type="button"
          className="panel-scrim"
          aria-label="Close panel"
          onClick={() => setPanel(null)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: "easeOut" }}
        />}
      </AnimatePresence>
      <AnimatePresence>
        {resetConfirmationOpen && <motion.div
          className="timer-reset-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setResetConfirmationOpen(false)}
        >
          <motion.section
            className="timer-reset-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="timer-reset-title"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(event) => event.stopPropagation()}
          >
            <span className="timer-reset-kicker">FOCUS SESSION</span>
            <h2 id="timer-reset-title">Reset the timer?</h2>
            <p>Your current session will stop and the timer will return to its starting time.</p>
            <div className="timer-reset-actions">
              <button className="timer-reset-cancel" autoFocus onClick={() => setResetConfirmationOpen(false)}>KEEP TIMER</button>
              <button className="timer-reset-confirm" onClick={confirmResetFocus}>RESET TIMER</button>
            </div>
          </motion.section>
        </motion.div>}
      </AnimatePresence>
      {authDialogOpen && !user && <AuthPanel variant="dialog" initialMode={authDialogMode} onClose={() => setAuthDialogOpen(false)} />}
    </main>
    </MotionConfig>
  );
}