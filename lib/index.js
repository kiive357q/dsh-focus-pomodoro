// src/focus-store.mjs
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
function storeFilePath() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL("../.local-state/", import.meta.url));
  return resolve(join(base, "customizations", "focus-pomodoro", "sessions.json"));
}
function isoDay(date = /* @__PURE__ */ new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function sessionsToCsv(sessions) {
  const esc = (v) => {
    let s = String(v ?? "").replace(/\r?\n/g, " ");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = ["id,completedAt,day,minutes,kind,label"];
  for (const s of Array.isArray(sessions) ? sessions : []) {
    rows.push([esc(s.id), esc(s.completedAt), esc(s.day), esc(s.minutes), esc(s.kind || "focus"), esc(s.label)].join(","));
  }
  return rows.join("\n") + "\n";
}
function computeStats(sessions, now = /* @__PURE__ */ new Date(), dailyGoalMinutes = 120) {
  const today = isoDay(now);
  const byDay = /* @__PURE__ */ new Map();
  let totalMinutes = 0;
  for (const s of sessions) {
    const mins = Math.max(1, Math.min(240, Number(s.minutes) || 0));
    totalMinutes += mins;
    const day = String(s.day || "").slice(0, 10);
    if (day) byDay.set(day, (byDay.get(day) || 0) + mins);
  }
  const last7Days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - offset);
    const key = isoDay(dt);
    last7Days.push({ day: key, minutes: byDay.get(key) || 0 });
  }
  let streakDays = 0;
  const cursor = new Date(now);
  if (!byDay.has(isoDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (byDay.has(isoDay(cursor))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const goal = Math.max(15, Math.min(720, Math.round(Number(dailyGoalMinutes) || 120)));
  const todayMinutes = byDay.get(today) || 0;
  return {
    today,
    todayMinutes,
    dailyGoalMinutes: goal,
    goalProgressPct: Math.min(100, Math.round(todayMinutes / goal * 100)),
    totalMinutes,
    totalSessions: sessions.length,
    streakDays,
    last7Days,
    recent: sessions.slice(-15).reverse()
  };
}
async function loadSessions(filePath = storeFilePath()) {
  try {
    const parsed = JSON.parse(await readFile(filePath, "utf8"));
    return Array.isArray(parsed.sessions) ? parsed.sessions : [];
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}
async function saveSessions(sessions, filePath = storeFilePath()) {
  const trimmed = sessions.slice(-1e3);
  await mkdir(resolve(filePath, ".."), { recursive: true });
  const tmp = `${filePath}.tmp`;
  await writeFile(tmp, JSON.stringify({ version: 1, sessions: trimmed }, null, 2), "utf8");
  await rename(tmp, filePath);
  return trimmed;
}

// src/index.mjs
var name = "focus-pomodoro";
var inject = ["webServer"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 32 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const err = new Error("Invalid JSON");
    err.status = 400;
    throw err;
  }
}
async function apply(ctx) {
  let sessions = await loadSessions();
  let dailyGoalMinutes = 120;
  const logSession = async ({ minutes, label = "Deep Work", kind = "focus" }) => {
    const mins = Math.max(1, Math.min(240, Math.round(Number(minutes) || 25)));
    const entry = {
      id: `f-${Date.now().toString(36)}`,
      completedAt: (/* @__PURE__ */ new Date()).toISOString(),
      day: isoDay(),
      minutes: mins,
      kind: kind === "break" ? "break" : "focus",
      label: String(label || "Deep Work").trim().slice(0, 80) || "Deep Work"
    };
    sessions.push(entry);
    sessions = await saveSessions(sessions);
    return { entry, stats: computeStats(sessions, /* @__PURE__ */ new Date(), dailyGoalMinutes) };
  };
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/focus-api",
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, "http://127.0.0.1");
        const sub = url.pathname.slice("/focus-api".length) || "/";
        if (req.method === "GET" && sub === "/stats") {
          sendJson(res, 200, { ok: true, ...computeStats(sessions, /* @__PURE__ */ new Date(), dailyGoalMinutes) });
          return;
        }
        if (req.method === "POST" && sub === "/goal") {
          const body = await readJsonBody(req);
          dailyGoalMinutes = Math.max(15, Math.min(720, Math.round(Number(body.minutes) || 120)));
          sendJson(res, 200, { ok: true, ...computeStats(sessions, /* @__PURE__ */ new Date(), dailyGoalMinutes) });
          return;
        }
        if (req.method === "GET" && sub === "/export") {
          const csv = sessionsToCsv(sessions);
          res.writeHead(200, {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Length": Buffer.byteLength(csv),
            "Content-Disposition": 'attachment; filename="focus-sessions.csv"'
          });
          res.end(csv);
          return;
        }
        if (req.method === "POST" && sub === "/log") {
          const body = await readJsonBody(req);
          const result = await logSession(body);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        if (req.method === "DELETE" && sub === "/history") {
          sessions = await saveSessions([]);
          sendJson(res, 200, { ok: true, ...computeStats(sessions, /* @__PURE__ */ new Date(), dailyGoalMinutes) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "focus-pomodoro: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "focus-stats",
      description: "Show today focus minutes, total sessions, and active streak (zero tokens)",
      handler: async () => {
        const s = computeStats(sessions, /* @__PURE__ */ new Date(), dailyGoalMinutes);
        const bars = s.last7Days.map((d) => `${d.day.slice(5)}: ${d.minutes}m`).join(" | ");
        return {
          kind: "success",
          text: `Focus Stats \xB7 Today: ${s.todayMinutes}/${s.dailyGoalMinutes} min (${s.goalProgressPct}%) \xB7 Streak: ${s.streakDays} day(s) \xB7 Total: ${s.totalMinutes} min (${s.totalSessions} sessions)
Last 7d: ${bars}`
        };
      }
    }), "focus-pomodoro: /focus-stats");
    cmdCtx.effect(() => commands.register({
      name: "focus-goal",
      description: "Set daily deep-work focus goal in minutes (15-720): /focus-goal 120",
      input: "<minutes>",
      handler: async (inv) => {
        const mins = Number(String(inv?.rawInput ?? "").trim());
        if (!Number.isFinite(mins) || mins < 15 || mins > 720) {
          return { kind: "error", text: "Usage: /focus-goal <minutes between 15 and 720>" };
        }
        dailyGoalMinutes = Math.round(mins);
        const s = computeStats(sessions, /* @__PURE__ */ new Date(), dailyGoalMinutes);
        return { kind: "success", text: `Daily focus goal set to ${dailyGoalMinutes} min (${s.todayMinutes}m done today, ${s.goalProgressPct}%).` };
      }
    }), "focus-pomodoro: /focus-goal");
    cmdCtx.effect(() => commands.register({
      name: "focus-log",
      description: "Manually log a focus session: /focus-log <minutes> [label]",
      input: "<minutes> [label]",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const m = /^(\d{1,3})(?:\s+([\s\S]+))?$/.exec(raw);
        if (!m) return { kind: "error", text: "Usage: /focus-log <minutes> [label]" };
        const { entry, stats } = await logSession({ minutes: Number(m[1]), label: m[2] || "Deep Work" });
        return {
          kind: "success",
          text: `Logged ${entry.minutes}m ("${entry.label}"). Today total: ${stats.todayMinutes}m \xB7 Streak: ${stats.streakDays}d.`
        };
      }
    }), "focus-pomodoro: /focus-log");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
