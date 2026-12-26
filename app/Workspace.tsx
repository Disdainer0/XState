"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3, Check, ChevronRight, HelpCircle, Home, Headphones,
  Image, List, Maximize2, Music2, Pause, PenLine, Play,
  Plus, Quote, RotateCcw, Settings, Share2, SkipForward, Sun, Timer, Trash2,
  Upload, UserCircle, Users, Volume2, VolumeX, X, Sparkles, PlayCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import NoteEditor from "./NoteEditor";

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
const sceneUrl = (image: string) => {
  if (!image) return "";
  if (image.startsWith("linear-gradient") || image.startsWith("radial-gradient") || image.startsWith("conic-gradient")) return image;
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
  const [panel, setPanel] = useState<PanelName>(null);
  const [settingSection, setSettingSection] = useState<SettingName>("Themes");
  const [musicTab, setMusicTab] = useState("Sounds");
  const [sceneCategory, setSceneCategory] = useState("All");
  const [selectedMusic, setSelectedMusic] = useState("");
  const [activeScene, setActiveScene] = useState(0);
  const [customBackground, setCustomBackground] = useState("");
  const [focusView, setFocusView] = useState(false);
  const [focusSelectionView, setFocusSelectionView] = useState(false);
  const [ambientView, setAmbientView] = useState(false);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<"focus" | "break">("focus");
  const [themeMode, setThemeMode] = useState("Home");
  const [focusMinutes, setFocusMinutes] = useState(30);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(30 * 60);
  const [clock, setClock] = useState<Date | null>(null);
  const [use24Hour, setUse24Hour] = useState(true);
  const [showGreeting, setShowGreeting] = useState(true);
  const [greetingName, setGreetingName] = useState("there");
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [taskDraft, setTaskDraft] = useState("");
  const [note, setNote] = useState("");
  const [noteText, setNoteText] = useState("");
  const [localTrack, setLocalTrack] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const audioRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const tasks = useWorkspaceStore((state) => state.tasks);
  const completedSessions = useWorkspaceStore((state) => state.completedSessions);
  const addTask = useWorkspaceStore((state) => state.addTask);
  const toggleTask = useWorkspaceStore((state) => state.toggleTask);
  const removeTask = useWorkspaceStore((state) => state.removeTask);
  const completeSession = useWorkspaceStore((state) => state.completeSession);
  const doneTasks = tasks.filter((task) => task.done).length;
  const currentScene = scenes[activeScene];
  const background = customBackground || sceneUrl(currentScene.image);

  useEffect(() => {
    const tick = () => setClock(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const savedName = localStorage.getItem("xstate-name");
    const savedNote = localStorage.getItem("xstate-note");
    const savedScene = Number(localStorage.getItem("xstate-scene"));
    const saved24Hour = localStorage.getItem("xstate-clock-24h");
    if (savedName) setGreetingName(savedName);
    if (savedNote) {
      setNote(savedNote);
      setNoteText(new DOMParser().parseFromString(savedNote, "text/html").body.textContent ?? "");
    }
    if (Number.isInteger(savedScene) && savedScene >= 0 && savedScene < scenes.length) setActiveScene(savedScene);
    if (saved24Hour !== null) setUse24Hour(saved24Hour === "true");
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!timerRunning || secondsLeft !== 0) return;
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
  }, [timerRunning, secondsLeft, timerMode, breakMinutes, focusMinutes, completeSession]);

  useEffect(() => () => {
    sourceRef.current?.stop();
    void audioRef.current?.close();
    if (localTrack) URL.revokeObjectURL(localTrack);
  }, [localTrack]);

  function openPanel(nextPanel: PanelName) {
    setPanel((current) => current === nextPanel ? null : nextPanel);
  }

  function startFocus() {
    setAmbientView(false);
    setFocusSelectionView(false);
    setFocusView(true);
    setThemeMode("Focus");
    if (timerMode !== "focus" || secondsLeft === 0) {
      setTimerMode("focus");
      setSecondsLeft(focusMinutes * 60);
    }
    setTimerRunning(true);
  }

  function resetFocus() {
    setTimerRunning(false);
    setSecondsLeft((timerMode === "focus" ? focusMinutes : breakMinutes) * 60);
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
    setActiveScene(index);
    setCustomBackground("");
    localStorage.setItem("xstate-scene", String(index));
  }

  function uploadBackground(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCustomBackground(String(reader.result));
    reader.readAsDataURL(file);
  }

  function enterFocusSelection() {
    setAmbientView(false);
    setFocusView(false);
    setFocusSelectionView(true);
    setThemeMode("Focus");
    setTimerMode("focus");
    setSecondsLeft(focusMinutes * 60);
  }

  function enterAmbientMode() {
    setAmbientView(true);
    setFocusSelectionView(false);
    setFocusView(false);
    setThemeMode("Ambient");
    setTimerRunning(false);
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
    setNote(html);
    setNoteText(text);
    localStorage.setItem("xstate-note", html);
  }

  function updateGreeting(value: string) {
    setGreetingName(value);
    localStorage.setItem("xstate-name", value);
  }

  function updateClockPreference(value: boolean) {
    setUse24Hour(value);
    localStorage.setItem("xstate-clock-24h", String(value));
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

  return (
    <main className="focus-app" style={{ "--workspace-image": cssBackground(background) } as React.CSSProperties}>
      <div className="focus-backdrop" />
      <header className="focus-topbar">
        <a className="workspace-name" href="#home" aria-label="XState home">XSTATE</a>
        <button className="quote-button" onClick={() => setQuoteIndex((index) => (index + 1) % quotes.length)} aria-label="Show another quote">“{quotes[quoteIndex]}”</button>
      </header>

      {ambientView && <div className="ambient-clock"><span>FOCUS</span><strong>{formatTimer(secondsLeft)}</strong><button onClick={startTimerMode} aria-label="Start ambient timer">{timerRunning ? <Pause size={15} /> : <Play size={15} />}</button></div>}

      <section className={`clock-center ${ambientView ? "clock-hidden" : ""}`}>
        {focusSelectionView && !focusView && <div className="focus-prompt"><h1>What do you want to focus on?</h1><div className="focus-presets" role="tablist"><button className={timerMode === "focus" ? "preset-active" : ""} onClick={() => { setTimerMode("focus"); setFocusMinutes(30); setSecondsLeft(30 * 60); }}>FOCUS</button><button className={timerMode === "break" && breakMinutes === 5 ? "preset-active" : ""} onClick={() => { setTimerMode("break"); setBreakMinutes(5); setSecondsLeft(5 * 60); }}>SHORT BREAK</button><button className={timerMode === "break" && breakMinutes === 15 ? "preset-active" : ""} onClick={() => { setTimerMode("break"); setBreakMinutes(15); setSecondsLeft(15 * 60); }}>LONG BREAK</button></div><span className="preset-dots"><i /><i /><i /><i /></span></div>}
        {showGreeting && !focusSelectionView && !focusView && !ambientView && <p className="clock-greeting">{clock && clock.getHours() < 12 ? "Good morning" : clock && clock.getHours() < 18 ? "Good afternoon" : "Good evening"}, {greetingName}.</p>}
        <button className={`clock-readout ${focusView ? "clock-is-focus" : ""}`} onClick={focusView ? startTimerMode : focusSelectionView ? startFocus : () => { setSettingSection("Clock"); setPanel("settings"); }} aria-label={focusView ? "Pause or resume focus timer" : focusSelectionView ? "Start focus session" : "Open clock settings"}>
          {focusSelectionView || focusView ? formatTimer(secondsLeft) : clock ? formatClock(clock, use24Hour) : "--:--"}
        </button>
        {focusView && <div className="focus-clock-controls">
          <button className="clock-control" onClick={resetFocus} aria-label="Reset focus timer"><RotateCcw size={15} /></button>
          <button className="clock-control-main" onClick={startTimerMode}>{timerRunning ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}{timerRunning ? `PAUSE ${timerMode.toUpperCase()}` : `START ${timerMode.toUpperCase()}`}</button>
          <button className="clock-control" onClick={skipFocus} aria-label="End focus timer"><SkipForward size={15} /></button>
        </div>}
        {focusSelectionView && !focusView && <button className="begin-focus" onClick={startFocus}><Play size={12} fill="currentColor" /> START FOCUS <span>{focusMinutes} MIN</span></button>}
      </section>

      <div className="floating-dock dock-left" aria-label="Workspace panels">
        <button className={panel === "tasks" ? "dock-active" : ""} onClick={() => openPanel("tasks")} aria-label="Tasks" title="Tasks"><List size={17} /></button>
        <button className={panel === "music" ? "dock-active" : ""} onClick={() => openPanel("music")} aria-label="Sounds" title="Sounds">{selectedMusic ? <Volume2 size={17} /> : <Music2 size={17} />}</button>
        <button className={panel === "notes" ? "dock-active" : ""} onClick={() => openPanel("notes")} aria-label="Notepad" title="Notepad"><PenLine size={17} /></button>
      </div>

      <div className="floating-dock dock-right" aria-label="Workspace controls">
        <button className={ambientView ? "dock-active" : ""} onClick={enterAmbientMode} aria-label="Ambient mode" title="Ambient"><Headphones size={16} /></button>
        <button className={!focusSelectionView && !focusView && !ambientView ? "dock-active" : ""} onClick={() => { setFocusView(false); setFocusSelectionView(false); setAmbientView(false); setThemeMode("Home"); setTimerRunning(false); setTimerMode("focus"); setSecondsLeft(focusMinutes * 60); }} aria-label="Home clock" title="Home"><Home size={16} /></button>
        <button className={focusSelectionView || focusView ? "dock-active" : ""} onClick={enterFocusSelection} aria-label="Focus timer" title="Focus"><Sun size={16} /></button>
        <button className={panel === "settings" ? "dock-active" : ""} onClick={() => openPanel("settings")} aria-label="Settings" title="Settings"><Settings size={16} /></button>
        <button onClick={toggleFullscreen} aria-label="Toggle fullscreen" title="Fullscreen"><Maximize2 size={16} /></button>
      </div>

      <AnimatePresence>
        {panel === "tasks" && <motion.section className="floating-panel task-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} aria-label="Tasks">
          <header className="panel-titlebar"><span className="panel-icon"><List size={17} /></span><h2>Tasks</h2><button className="panel-action" aria-label="Task settings" onClick={() => { setSettingSection("Tasks"); setPanel("settings"); }}><Settings size={17} /></button></header>
          <div className="task-card-content">
            <div className="task-card-list">
              {tasks.map((task) => <div className={`task-card-row ${task.done ? "task-card-done" : ""}`} key={task.id}>
                <button className="square-check" onClick={() => toggleTask(task.id)} aria-label={task.done ? "Mark incomplete" : "Mark complete"}>{task.done && <Check size={13} />}</button>
                <span>{task.title}</span><button className="remove-task" onClick={() => removeTask(task.id)} aria-label={`Remove ${task.title}`}><Trash2 size={14} /></button>
              </div>)}
              {tasks.length < 3 && Array.from({ length: Math.min(3 - tasks.length, 3) }, (_, index) => <div className="task-card-placeholder" key={`placeholder-${index}`}><span className="square-check" /><span>Add a task</span></div>)}
            </div>
            <form className="task-card-add" onSubmit={submitTask}><input value={taskDraft} onChange={(event) => setTaskDraft(event.target.value)} placeholder="+ Add a task" aria-label="New task" maxLength={100} /><button type="submit" aria-label="Add task"><Plus size={16} /></button></form>
            <div className="task-card-footer"><span>{doneTasks} of {tasks.length} complete</span><button onClick={() => { setSettingSection("Tasks"); setPanel("settings"); }}>TASK OPTIONS <ChevronRight size={13} /></button></div>
          </div>
        </motion.section>}

        {panel === "music" && <motion.section className="floating-panel music-card" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} aria-label="Sounds and playlists">
          <header className="music-card-heading"><div className="music-tabs">{["Sounds", "My Music", "Playlist Library"].map((tab) => <button key={tab} className={musicTab === tab ? "tab-active" : ""} onClick={() => setMusicTab(tab)}>{tab}</button>)}</div><button className="panel-close" onClick={() => setPanel(null)} aria-label="Close music panel"><X size={17} /></button></header>
          {musicTab === "Sounds" && <div className="sound-grid">{musicChoices.map((sound) => <button key={sound.name} className={`sound-tile ${selectedMusic === sound.name ? "sound-selected" : ""}`} onClick={() => selectedMusic === sound.name ? stopSound() : void selectSound(sound.name, sound.frequency)}><Music2 className="sound-emoji" size={22} /><span>{sound.name}</span>{selectedMusic === sound.name && <span className="sound-playing"><i /><i /><i /></span>}</button>)}</div>}
          {musicTab === "My Music" && <div className="my-music-panel"><Music2 size={22} /><h3>Bring your own soundtrack</h3><p>Choose an audio file from your device for this session.</p><label className="upload-track"><Upload size={15} /> SELECT AUDIO FILE<input type="file" accept="audio/*" onChange={(event) => { const file = event.target.files?.[0]; if (file) { if (localTrack) URL.revokeObjectURL(localTrack); setLocalTrack(URL.createObjectURL(file)); } }} /></label>{localTrack && <audio controls src={localTrack} className="local-audio" />}</div>}
          {musicTab === "Playlist Library" && <><div className="playlist-note"><Headphones size={18} /><span>Ambient sets made for a quieter kind of focus.</span></div><div className="playlist-grid">{["Slow morning", "Rainy pages", "After hours", "Piano room", "Soft focus", "Long way home"].map((name, index) => <button key={name} className="playlist-tile" onClick={() => void selectSound(musicChoices[index].name, musicChoices[index].frequency)}><Music2 size={18} /><strong>{name}</strong><small>AMBIENT MIX</small></button>)}</div></>}
          <footer className="music-card-footer"><span>{selectedMusic ? `PLAYING · ${selectedMusic.toUpperCase()}` : "CHOOSE A SOUND TO BEGIN"}</span>{selectedMusic && <button onClick={stopSound}><VolumeX size={14} /> STOP</button>}</footer>
        </motion.section>}

        {panel === "notes" && <motion.section className="floating-panel notes-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} aria-label="Notepad">
          <header className="panel-titlebar"><span className="panel-icon"><PenLine size={16} /></span><div><h2>Notepad</h2><small>{noteText.trim() ? noteText.trim().split(/\s+/).length : 0} words · {noteText.length} chars</small></div><button className="panel-action" aria-label="Clear note" onClick={() => updateNote("<p></p>", "")}><Trash2 size={15} /></button><button className="panel-action" aria-label="Close notes" onClick={() => setPanel(null)}><X size={16} /></button></header>
          <NoteEditor content={note} onChange={updateNote} />
        </motion.section>}

        {panel === "settings" && <motion.aside className="settings-drawer" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: .25 }} aria-label="Settings">
          <button className="settings-close" onClick={() => setPanel(null)} aria-label="Close settings"><X size={20} /></button>
          <nav className="settings-nav" aria-label="Settings sections"><div className="settings-nav-spacer" />
            {settingSections.map(({ name, icon: Icon }) => <button className={settingSection === name ? "settings-nav-active" : ""} key={name} onClick={() => setSettingSection(name)}><Icon size={15} /><span>{name}</span></button>)}

          </nav>
          <section className="settings-content">
            <div className="settings-heading"><span className="settings-kicker">WORKSPACE SETTINGS</span><h1>{settingSection}</h1><p>{settingSection === "Themes" ? "Choose a background for your space." : `Adjust your ${settingSection.toLowerCase()} experience.`}</p></div>
            {settingSection === "Themes" && <div className="settings-theme-content">
              <div className="theme-mode-switch">{["Home", "Focus", "Ambient"].map((name) => <button key={name} className={themeMode === name ? "theme-mode-active" : ""} onClick={() => { setThemeMode(name); if (name === "Focus") enterFocusSelection(); if (name === "Home") { setFocusView(false); setFocusSelectionView(false); setAmbientView(false); setTimerRunning(false); } if (name === "Ambient") enterAmbientMode(); }}>{name}{themeMode === name && <i />}</button>)}</div>
              <div className="theme-preview" style={{ backgroundImage: cssBackground(background) }}><span>{focusSelectionView || focusView ? formatTimer(secondsLeft) : clock ? formatClock(clock, use24Hour) : "--:--"}</span><small>{currentScene.name}</small></div>
              <div className="custom-background"><span>CUSTOM BACKGROUND</span><label><Upload size={14} /> UPLOAD IMAGE<input type="file" accept="image/*" onChange={(event) => uploadBackground(event.target.files?.[0])} /></label></div>
              <div className="theme-library"><div className="theme-library-title"><h2>Background library</h2><button onClick={() => setSceneCategory("All")}>VIEW ALL <ChevronRight size={13} /></button></div>
                <div className="theme-categories">{["All", "Abstract", "Pixel", "Gradients", "Scenic", "Nature", "Urban"].map((category) => <button key={category} className={sceneCategory === category ? "category-active" : ""} onClick={() => setSceneCategory(category)}>{category}</button>)}</div>
                <div className="theme-grid">{visibleScenes.map((scene) => { const index = scenes.indexOf(scene); return <button key={scene.name} className={`theme-tile ${activeScene === index && !customBackground ? "theme-tile-active" : ""}`} onClick={() => selectScene(index)}><span className="theme-tile-image" style={{ backgroundImage: cssBackground(sceneUrl(scene.image)) || "linear-gradient(145deg,#181818,#050505)" }} />{activeScene === index && !customBackground && <Check size={14} />}<strong>{scene.name}</strong></button>; })}</div>
              </div>
            </div>}
            {settingSection === "Timer" && <div className="settings-form"><label>Focus duration <span><input type="number" min="1" max="180" value={focusMinutes} onChange={(event) => { const value = Math.max(1, Number(event.target.value) || 1); setFocusMinutes(value); if (!timerRunning && timerMode === "focus") setSecondsLeft(value * 60); }} /> MIN</span></label><label>Break duration <span><input type="number" min="1" max="60" value={breakMinutes} onChange={(event) => { const value = Math.max(1, Number(event.target.value) || 1); setBreakMinutes(value); if (!timerRunning && timerMode === "break") setSecondsLeft(value * 60); }} /> MIN</span></label><div className="settings-divider" /><p>Completed focus sessions are counted automatically.</p><button className="plain-setting" onClick={resetFocus}><RotateCcw size={15} /> RESET CURRENT TIMER</button></div>}
            {settingSection === "Clock" && <div className="settings-form"><label>Greeting name <input className="text-setting" value={greetingName} onChange={(event) => updateGreeting(event.target.value)} /></label><button className="setting-toggle" onClick={() => updateClockPreference(!use24Hour)}><span>24-hour clock</span><i className={use24Hour ? "toggle-on" : ""} /></button><button className="setting-toggle" onClick={() => setShowGreeting(!showGreeting)}><span>Show greeting</span><i className={showGreeting ? "toggle-on" : ""} /></button></div>}
            {settingSection === "Tasks" && <div className="settings-form"><div className="setting-summary"><strong>{tasks.length}</strong><span>TOTAL TASKS</span></div><div className="setting-summary"><strong>{doneTasks}</strong><span>COMPLETED</span></div><button className="plain-setting" onClick={() => setPanel("tasks")}><List size={15} /> OPEN TASKS</button><button className="plain-setting" onClick={() => tasks.filter((task) => task.done).forEach((task) => removeTask(task.id))}><Trash2 size={15} /> CLEAR COMPLETED</button></div>}
            {settingSection === "Stats" && <div className="stats-overview"><div className="stat-large"><strong>{completedSessions}</strong><span>FOCUS SESSIONS</span></div><div className="stat-large"><strong>{completedSessions * focusMinutes}</strong><span>MINUTES FOCUSED</span></div><div className="stats-bars">{["M", "T", "W", "T", "F", "S", "S"].map((day, index) => <div key={`${day}-${index}`}><span style={{ height: `${Math.max(6, ((completedSessions + index * 2) % 7) * 13)}%` }} /><small>{day}</small></div>)}</div></div>}
            {settingSection === "Quotes" && <div className="quote-settings"><Quote size={28} /><blockquote>“{quotes[quoteIndex]}”</blockquote><button className="plain-setting" onClick={() => setQuoteIndex((index) => (index + 1) % quotes.length)}>SHOW ANOTHER <ChevronRight size={14} /></button></div>}
            {settingSection === "Extras" && <div className="settings-form"><button className="setting-toggle" onClick={() => openPanel("music")}><span>Ambient sounds</span><Music2 size={16} /></button><button className="setting-toggle" onClick={toggleFullscreen}><span>Full screen</span><Maximize2 size={16} /></button><p>Ambient sounds are generated locally in your browser.</p></div>}
            {settingSection === "Rooms" && <div className="empty-setting"><Users size={30} /><h2>Focus together</h2><p>Shared rooms and live presence need an XState account and server connection.</p><button disabled>ROOMS COMING LATER</button></div>}
            {settingSection === "Share" && <div className="empty-setting"><Share2 size={28} /><h2>Share your space</h2><p>Send a link to this focus workspace.</p><button onClick={() => void shareWorkspace()}>{shareMessage || "COPY WORKSPACE LINK"}</button></div>}
            {settingSection === "Account" && <div className="empty-setting"><UserCircle size={28} /><h2>Local workspace</h2><p>Your tasks and notes stay in this browser. Account sync is not connected.</p></div>}
            {settingSection === "Support" && <div className="empty-setting"><HelpCircle size={28} /><h2>Need a hand?</h2><p>Use the clock to start a focus session. Your tasks and notes are available from the lower-left dock.</p><button onClick={() => setPanel(null)}>BACK TO WORKSPACE</button></div>}
            {settingSection === "What's New" && <div className="empty-setting"><Sparkles size={28} /><h2>XState updates</h2><p>This workspace includes focus and break timers, task tracking, local notes, ambient sound, and custom scenes.</p></div>}
            {settingSection === "Getting Started" && <div className="empty-setting"><PlayCircle size={28} /><h2>Make a little space</h2><p>Start a focus block from the center clock. Open Tasks, Sounds, and Notepad from the dock; choose a scene in Settings.</p><button onClick={() => setPanel(null)}>START HERE</button></div>}
          </section>
        </motion.aside>}
      </AnimatePresence>
      {panel && <button className="panel-scrim" aria-label="Close panel" onClick={() => setPanel(null)} />}
    </main>
  );
}