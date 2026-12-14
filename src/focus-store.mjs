/** Persistent focus session store & rolling streak analytics. */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function storeFilePath() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL('../.local-state/', import.meta.url));
  return resolve(join(base, 'customizations', 'focus-pomodoro', 'sessions.json'));
}

export function isoDay(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function sessionsToCsv(sessions) {
  const esc = (v) => {
    let s = String(v ?? '').replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = ['id,completedAt,day,minutes,kind,label'];
  for (const s of Array.isArray(sessions) ? sessions : []) {
    rows.push([esc(s.id), esc(s.completedAt), esc(s.day), esc(s.minutes), esc(s.kind || 'focus'), esc(s.label)].join(','));
  }
  return rows.join('\n') + '\n';
}

export function computeStats(sessions, now = new Date(), dailyGoalMinutes = 120) {
  const today = isoDay(now);
  const byDay = new Map();
  let totalMinutes = 0;
  for (const s of sessions) {
    const mins = Math.max(1, Math.min(240, Number(s.minutes) || 0));
    totalMinutes += mins;
    const day = String(s.day || '').slice(0, 10);
    if (day) byDay.set(day, (byDay.get(day) || 0) + mins);
  }

  // Last 7 days series (oldest -> today)
  const last7Days = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - offset);
    const key = isoDay(dt);
    last7Days.push({ day: key, minutes: byDay.get(key) || 0 });
  }

  // Consecutive day streak ending today (or yesterday if today hasn't logged yet)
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
    goalProgressPct: Math.min(100, Math.round((todayMinutes / goal) * 100)),
    totalMinutes,
    totalSessions: sessions.length,
    streakDays,
    last7Days,
    recent: sessions.slice(-15).reverse(),
  };
}

export async function loadSessions(filePath = storeFilePath()) {
  try {
    const parsed = JSON.parse(await readFile(filePath, 'utf8'));
    return Array.isArray(parsed.sessions) ? parsed.sessions : [];
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

export async function saveSessions(sessions, filePath = storeFilePath()) {
  const trimmed = sessions.slice(-1000);
  await mkdir(resolve(filePath, '..'), { recursive: true });
  const tmp = `${filePath}.tmp`;
  await writeFile(tmp, JSON.stringify({ version: 1, sessions: trimmed }, null, 2), 'utf8');
  await rename(tmp, filePath);
  return trimmed;
}
