import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { createAudioEngine } from './audio-synth.mjs';

const PLUGIN_ID = 'dsh-focus-pomodoro';
const TAB_KIND = 'focus-pomodoro';
export const inject = ['slots', 'sessions'];

const PRESETS = [
  { id: 'classic', label: '25 / 5', focus: 25, brk: 5 },
  { id: 'deep', label: '50 / 10', focus: 50, brk: 10 },
  { id: 'sprint', label: '15 / 3', focus: 15, brk: 3 },
];

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function makeModalStore() {
  let open = false;
  const ls = new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => { ls.add(fn); return () => ls.delete(fn); },
    toggle: () => { open = !open; ls.forEach((fn) => fn()); },
    close: () => { open = false; ls.forEach((fn) => fn()); },
  };
}

function TimerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M9 2h6M12 2v3" />
    </svg>
  );
}

function FocusPanel({ audio, turnChimeRef, onClose }) {
  const [preset, setPreset] = useState(PRESETS[0]);
  const [phase, setPhase] = useState('focus');
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].focus * 60);
  const [running, setRunning] = useState(false);
  const [label, setLabel] = useState('Deep Work');
  const [ambient, setAmbient] = useState('off');
  const [volume, setVolume] = useState(0.25);
  const [turnChime, setTurnChime] = useState(true);
  const [stats, setStats] = useState(null);

  const loadStats = useCallback(async () => {
    try {
      const r = await fetch('/focus-api/stats').then((x) => x.json());
      if (r.ok) setStats(r);
    } catch {}
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { turnChimeRef.current = turnChime; }, [turnChime, turnChimeRef]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setRunning(false);
        audio.playChime('bell');
        if (phase === 'focus') {
          void fetch('/focus-api/log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ minutes: preset.focus, label, kind: 'focus' }),
          }).then(() => loadStats()).catch(() => {});
          setPhase('break');
          return preset.brk * 60;
        }
        setPhase('focus');
        return preset.focus * 60;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, phase, preset, label, audio, loadStats]);

  const choosePreset = (p) => {
    setPreset(p);
    setRunning(false);
    setPhase('focus');
    setSecondsLeft(p.focus * 60);
  };

  const changeAmbient = (mode) => {
    setAmbient(mode);
    audio.startAmbient(mode);
  };

  const totalSec = (phase === 'focus' ? preset.focus : preset.brk) * 60;
  const pct = Math.max(0, Math.min(100, Math.round(((totalSec - secondsLeft) / totalSec) * 100)));

  return (
    <div className="fp-panel">
      <div className="fp-head">
        <strong>Focus Pomodoro</strong>
        <div className="fp-row">
          <span className="fp-badge">{phase === 'focus' ? 'FOCUS' : 'BREAK'}</span>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <div className="fp-presets">
        {PRESETS.map((p) => (
          <button type="button" key={p.id} aria-pressed={preset.id === p.id} onClick={() => choosePreset(p)}>{p.label}</button>
        ))}
      </div>

      <div className="fp-clock">
        <div className="fp-time">{formatClock(secondsLeft)}</div>
        <div className="fp-bar"><i style={{ width: `${pct}%` }} /></div>
        <input className="fp-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Current focus goal..." />
        <div className="fp-controls">
          <button type="button" className="fp-primary" onClick={() => setRunning((r) => !r)}>{running ? 'Pause' : 'Start'}</button>
          <button type="button" onClick={() => { setRunning(false); setSecondsLeft(totalSec); }}>Reset</button>
          <button type="button" onClick={() => { setRunning(false); const next = phase === 'focus' ? 'break' : 'focus'; setPhase(next); setSecondsLeft((next === 'focus' ? preset.focus : preset.brk) * 60); }}>Switch</button>
        </div>
      </div>

      <div className="fp-section">
        <div className="fp-row" style={{ justifyContent: 'space-between' }}>
          <span>Ambient Synth</span>
          <select value={ambient} onChange={(e) => changeAmbient(e.target.value)}>
            <option value="off">Off</option>
            <option value="brown">Brown Noise</option>
            <option value="pink">Pink Noise</option>
            <option value="rain">Soft Rain</option>
            <option value="drone">Warm Drone</option>
          </select>
        </div>
        <label className="fp-vol">
          <span>Volume</span>
          <input type="range" min="0" max="1" step="0.02" value={volume} onChange={(e) => { const v = Number(e.target.value); setVolume(v); audio.setVolume(v); }} />
          <span>{Math.round(volume * 100)}%</span>
        </label>
        <label className="fp-check">
          <input type="checkbox" checked={turnChime} onChange={(e) => setTurnChime(e.target.checked)} />
          <span>Play gentle chime when DSH finishes an agent turn</span>
        </label>
      </div>

      {stats && (
        <div className="fp-stats">
          <div className="fp-row" style={{ justifyContent: 'space-between' }}>
            <span>Today: <b>{stats.todayMinutes}/{stats.dailyGoalMinutes}m</b> ({stats.goalProgressPct}%) · Streak: <b>{stats.streakDays}d</b></span>
            <a href="/focus-api/export" download="focus-sessions.csv" style={{ color: '#93c5fd', fontSize: 10 }}>CSV ↗</a>
          </div>
          <div className="fp-bar"><i style={{ width: `${stats.goalProgressPct}%` }} /></div>
          <div className="fp-bars">
            {(stats.last7Days || []).map((d) => (
              <div key={d.day} className="fp-day" title={`${d.day}: ${d.minutes} min`}>
                <div className="fp-day-col"><i style={{ height: `${Math.min(100, d.minutes * 1.2)}%` }} /></div>
                <small>{d.day.slice(8)}</small>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ModalHost({ store, audio, turnChimeRef }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="fp-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="fp-modal"><FocusPanel audio={audio} turnChimeRef={turnChimeRef} onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="fp-tbtn" title="Focus Pomodoro & Ambient Audio" aria-label="Focus Pomodoro" onClick={onOpen}>
      <TimerIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeModalStore();
  const audio = createAudioEngine();
  const turnChimeRef = { current: true };

  ctx.effect(() => () => audio.dispose(), 'focus-pomodoro: audio cleanup');

  // Optional gentle chime when active session transitions running -> idle
  ctx.effect(() => {
    let wasRunning = false;
    let binding;
    let offBinding = () => {};
    const check = () => {
      try {
        const list = ctx.sessions?.list?.getSnapshot?.()?.byId ?? {};
        const currentId = Object.values(list).find((x) => (x?.retainedBy?.mainView ?? 0) > 0)?.id;
        const nextBinding = currentId ? ctx.sessions?.binding?.(currentId) : undefined;
        if (nextBinding !== binding) {
          offBinding();
          binding = nextBinding;
          wasRunning = Boolean(binding?.session?.getSnapshot?.()?.running);
          offBinding = binding?.session?.subscribe?.(check) ?? (() => {});
        }
        const isRunning = Boolean(binding?.session?.getSnapshot?.()?.running);
        if (wasRunning && !isRunning && turnChimeRef.current) {
          audio.playChime('turn');
        }
        wasRunning = isRunning;
      } catch {}
    };
    const offList = ctx.sessions?.list?.subscribe?.(check) ?? (() => {});
    check();
    return () => { offList(); offBinding(); };
  }, 'focus-pomodoro: agent turn chime');

  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __FP_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'focus-pomodoro: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Focus',
      guide: [{ id: 'focus-pomodoro', order: 17, title: () => 'Focus Studio', description: () => 'Pomodoro timer, Web Audio ambient noise & agent turn chime', icon: TimerIcon }],
    });
  }, 'focus-pomodoro: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <FocusPanel audio={audio} turnChimeRef={turnChimeRef} />,
  )), 'focus-pomodoro: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'focus-pomodoro-modal', order: 39, inject: () => ({ store, audio, turnChimeRef }) },
    ModalHost,
  )), 'focus-pomodoro: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'focus-pomodoro-trigger', order: 84, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'focus-pomodoro: trigger');
}
