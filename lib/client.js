window.__ModuleLoader__.load({id:"dsh-focus-pomodoro",factory:(require)=>{var module={exports:{}};var exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// src/audio-synth.mjs
function createAudioEngine() {
  let ctx = null;
  let activeNodes = [];
  let masterGain = null;
  let currentMode = "off";
  let volume = 0.25;
  const ensureCtx = () => {
    if (typeof window === "undefined") return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {
    });
    return ctx;
  };
  const stopAmbient = () => {
    for (const n of activeNodes) {
      try {
        n.stop?.();
      } catch {
      }
      try {
        n.disconnect?.();
      } catch {
      }
    }
    activeNodes = [];
    masterGain = null;
    currentMode = "off";
  };
  const startAmbient = (mode) => {
    stopAmbient();
    if (!mode || mode === "off") return;
    const ac = ensureCtx();
    if (!ac) return;
    currentMode = mode;
    const gain = ac.createGain();
    gain.gain.value = volume;
    gain.connect(ac.destination);
    masterGain = gain;
    activeNodes.push(gain);
    if (mode === "brown" || mode === "rain" || mode === "pink") {
      const length = ac.sampleRate * 3;
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      let last = 0;
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        if (mode === "pink") {
          b0 = 0.99765 * b0 + white * 0.099046;
          b1 = 0.963 * b1 + white * 0.2965164;
          b2 = 0.57 * b2 + white * 1.0526913;
          data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.12;
        } else {
          last = (last + 0.02 * white) / 1.02;
          data[i] = mode === "brown" ? last * 3 : white * 0.25 + last * 1.4;
        }
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = mode === "brown" ? "lowpass" : mode === "pink" ? "lowpass" : "bandpass";
      filter.frequency.value = mode === "brown" ? 320 : mode === "pink" ? 1600 : 1200;
      filter.Q.value = mode === "brown" ? 0.7 : 0.45;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      activeNodes.push(src, filter);
    } else if (mode === "drone") {
      for (const freq of [174, 261.63, 348]) {
        const osc = ac.createOscillator();
        osc.type = "sine";
        osc.frequency.value = freq;
        const g = ac.createGain();
        g.gain.value = 0.08;
        osc.connect(g);
        g.connect(gain);
        osc.start();
        activeNodes.push(osc, g);
      }
    }
  };
  const setVolume = (v) => {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (masterGain) masterGain.gain.value = volume;
  };
  const playChime = (kind = "bell") => {
    const ac = ensureCtx();
    if (!ac) return;
    const notes = kind === "turn" ? [523.25, 659.25] : [440, 554.37, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ac.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(1e-3, start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.05, volume * 0.6), start + 0.03);
      gain.gain.exponentialRampToValueAtTime(1e-4, start + 0.8);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.85);
    });
  };
  return {
    startAmbient,
    stopAmbient,
    setVolume,
    playChime,
    getMode: () => currentMode,
    dispose: () => {
      stopAmbient();
      try {
        ctx?.close?.();
      } catch {
      }
      ctx = null;
    }
  };
}

// src/client.jsx
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-focus-pomodoro";
var TAB_KIND = "focus-pomodoro";
var inject = ["slots", "sessions"];
var PRESETS = [
  { id: "classic", label: "25 / 5", focus: 25, brk: 5 },
  { id: "deep", label: "50 / 10", focus: 50, brk: 10 },
  { id: "sprint", label: "15 / 3", focus: 15, brk: 3 }
];
function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
function makeModalStore() {
  let open = false;
  const ls = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    toggle: () => {
      open = !open;
      ls.forEach((fn) => fn());
    },
    close: () => {
      open = false;
      ls.forEach((fn) => fn());
    }
  };
}
function TimerIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "13", r: "8" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 9v4l2.5 2.5M9 2h6M12 2v3" })
  ] });
}
function FocusPanel({ audio, turnChimeRef, onClose }) {
  const [preset, setPreset] = (0, import_react.useState)(PRESETS[0]);
  const [phase, setPhase] = (0, import_react.useState)("focus");
  const [secondsLeft, setSecondsLeft] = (0, import_react.useState)(PRESETS[0].focus * 60);
  const [running, setRunning] = (0, import_react.useState)(false);
  const [label, setLabel] = (0, import_react.useState)("Deep Work");
  const [ambient, setAmbient] = (0, import_react.useState)("off");
  const [volume, setVolume] = (0, import_react.useState)(0.25);
  const [turnChime, setTurnChime] = (0, import_react.useState)(true);
  const [stats, setStats] = (0, import_react.useState)(null);
  const loadStats = (0, import_react.useCallback)(async () => {
    try {
      const r = await fetch("/focus-api/stats").then((x) => x.json());
      if (r.ok) setStats(r);
    } catch {
    }
  }, []);
  (0, import_react.useEffect)(() => {
    loadStats();
  }, [loadStats]);
  (0, import_react.useEffect)(() => {
    turnChimeRef.current = turnChime;
  }, [turnChime, turnChimeRef]);
  (0, import_react.useEffect)(() => {
    if (!running) return void 0;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setRunning(false);
        audio.playChime("bell");
        if (phase === "focus") {
          void fetch("/focus-api/log", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ minutes: preset.focus, label, kind: "focus" })
          }).then(() => loadStats()).catch(() => {
          });
          setPhase("break");
          return preset.brk * 60;
        }
        setPhase("focus");
        return preset.focus * 60;
      });
    }, 1e3);
    return () => clearInterval(id);
  }, [running, phase, preset, label, audio, loadStats]);
  const choosePreset = (p) => {
    setPreset(p);
    setRunning(false);
    setPhase("focus");
    setSecondsLeft(p.focus * 60);
  };
  const changeAmbient = (mode) => {
    setAmbient(mode);
    audio.startAmbient(mode);
  };
  const totalSec = (phase === "focus" ? preset.focus : preset.brk) * 60;
  const pct = Math.max(0, Math.min(100, Math.round((totalSec - secondsLeft) / totalSec * 100)));
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Focus Pomodoro" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "fp-badge", children: phase === "focus" ? "FOCUS" : "BREAK" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-presets", children: PRESETS.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", "aria-pressed": preset.id === p.id, onClick: () => choosePreset(p), children: p.label }, p.id)) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-clock", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-time", children: formatClock(secondsLeft) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-bar", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { style: { width: `${pct}%` } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { className: "fp-label", value: label, onChange: (e) => setLabel(e.target.value), placeholder: "Current focus goal..." }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-controls", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "fp-primary", onClick: () => setRunning((r) => !r), children: running ? "Pause" : "Start" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => {
          setRunning(false);
          setSecondsLeft(totalSec);
        }, children: "Reset" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: () => {
          setRunning(false);
          const next = phase === "focus" ? "break" : "focus";
          setPhase(next);
          setSecondsLeft((next === "focus" ? preset.focus : preset.brk) * 60);
        }, children: "Switch" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-row", style: { justifyContent: "space-between" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Ambient Synth" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: ambient, onChange: (e) => changeAmbient(e.target.value), children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "off", children: "Off" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "brown", children: "Brown Noise" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "pink", children: "Pink Noise" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "rain", children: "Soft Rain" }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "drone", children: "Warm Drone" })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "fp-vol", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Volume" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "range", min: "0", max: "1", step: "0.02", value: volume, onChange: (e) => {
          const v = Number(e.target.value);
          setVolume(v);
          audio.setVolume(v);
        } }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          Math.round(volume * 100),
          "%"
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "fp-check", children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: turnChime, onChange: (e) => setTurnChime(e.target.checked) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Play gentle chime when DSH finishes an agent turn" })
      ] })
    ] }),
    stats && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-stats", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-row", style: { justifyContent: "space-between" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
          "Today: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            stats.todayMinutes,
            "/",
            stats.dailyGoalMinutes,
            "m"
          ] }),
          " (",
          stats.goalProgressPct,
          "%) \xB7 Streak: ",
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", { children: [
            stats.streakDays,
            "d"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", { href: "/focus-api/export", download: "focus-sessions.csv", style: { color: "#93c5fd", fontSize: 10 }, children: "CSV \u2197" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-bar", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { style: { width: `${stats.goalProgressPct}%` } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-bars", children: (stats.last7Days || []).map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "fp-day", title: `${d.day}: ${d.minutes} min`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-day-col", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { style: { height: `${Math.min(100, d.minutes * 1.2)}%` } }) }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("small", { children: d.day.slice(8) })
      ] }, d.day)) })
    ] })
  ] });
}
function ModalHost({ store, audio, turnChimeRef }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "fp-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FocusPanel, { audio, turnChimeRef, onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "fp-tbtn", title: "Focus Pomodoro & Ambient Audio", "aria-label": "Focus Pomodoro", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TimerIcon, {}) });
}
function apply(ctx) {
  const store = makeModalStore();
  const audio = createAudioEngine();
  const turnChimeRef = { current: true };
  ctx.effect(() => () => audio.dispose(), "focus-pomodoro: audio cleanup");
  ctx.effect(() => {
    let wasRunning = false;
    let binding;
    let offBinding = () => {
    };
    const check = () => {
      try {
        const list = ctx.sessions?.list?.getSnapshot?.()?.byId ?? {};
        const currentId = Object.values(list).find((x) => (x?.retainedBy?.mainView ?? 0) > 0)?.id;
        const nextBinding = currentId ? ctx.sessions?.binding?.(currentId) : void 0;
        if (nextBinding !== binding) {
          offBinding();
          binding = nextBinding;
          wasRunning = Boolean(binding?.session?.getSnapshot?.()?.running);
          offBinding = binding?.session?.subscribe?.(check) ?? (() => {
          });
        }
        const isRunning = Boolean(binding?.session?.getSnapshot?.()?.running);
        if (wasRunning && !isRunning && turnChimeRef.current) {
          audio.playChime("turn");
        }
        wasRunning = isRunning;
      } catch {
      }
    };
    const offList = ctx.sessions?.list?.subscribe?.(check) ?? (() => {
    });
    check();
    return () => {
      offList();
      offBinding();
    };
  }, "focus-pomodoro: agent turn chime");
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.fp-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.fp-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.fp-row { display:flex; align-items:center; gap:6px; }\n.fp-badge { font-size:10px; padding:2px 7px; border-radius:99px; background:#2563eb33; color:#93c5fd; border:1px solid #60a5fa55; }\n.fp-presets { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin-bottom:10px; }\n.fp-panel button { padding:5px 9px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.fp-presets button[aria-pressed="true"], .fp-primary { background:#2563eb33!important; border-color:#60a5fa!important; color:#bfdbfe!important; }\n.fp-clock { text-align:center; padding:12px; border:1px solid #ffffff1c; border-radius:10px; background:#101726; margin-bottom:10px; }\n.fp-time { font-size:34px; font-weight:600; font-variant-numeric:tabular-nums; letter-spacing:1px; margin-bottom:8px; }\n.fp-bar { height:6px; border-radius:99px; background:#1f2c44; overflow:hidden; margin-bottom:10px; }\n.fp-bar > i { display:block; height:100%; background:linear-gradient(90deg,#60a5fa,#34d399); }\n.fp-label { width:100%; box-sizing:border-box; text-align:center; background:#0b111d; color:#e6edf8; border:1px solid #ffffff22; border-radius:6px; padding:5px 8px; margin-bottom:8px; font:inherit; }\n.fp-controls { display:flex; justify-content:center; gap:8px; }\n.fp-section { display:flex; flex-direction:column; gap:8px; padding:10px; border:1px solid #ffffff18; border-radius:8px; background:#121a2a; margin-bottom:10px; }\n.fp-section select { background:#0b111d; color:#e6edf8; border:1px solid #ffffff26; border-radius:5px; padding:4px 8px; font:inherit; }\n.fp-vol { display:flex; align-items:center; gap:8px; font-size:11px; color:#b7c5df; }\n.fp-vol input { flex:1; }\n.fp-check { display:flex; align-items:center; gap:7px; font-size:11px; color:#c8d5ec; }\n.fp-stats { padding:10px; border:1px solid #ffffff18; border-radius:8px; background:#101726; }\n.fp-bars { display:grid; grid-template-columns:repeat(7,1fr); gap:6px; margin-top:8px; text-align:center; }\n.fp-day-col { height:46px; background:#1a253b; border-radius:4px; display:flex; align-items:flex-end; overflow:hidden; }\n.fp-day-col > i { width:100%; background:#34d399; }\n.fp-day small { font-size:10px; color:#93a6c8; }\n.fp-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.fp-modal { width:min(420px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.fp-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.fp-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "focus-pomodoro: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Focus",
      guide: [{ id: "focus-pomodoro", order: 17, title: () => "Focus Studio", description: () => "Pomodoro timer, Web Audio ambient noise & agent turn chime", icon: TimerIcon }]
    });
  }, "focus-pomodoro: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FocusPanel, { audio, turnChimeRef })
  )), "focus-pomodoro: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "focus-pomodoro-modal", order: 39, inject: () => ({ store, audio, turnChimeRef }) },
    ModalHost
  )), "focus-pomodoro: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "focus-pomodoro-trigger", order: 84, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "focus-pomodoro: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map
