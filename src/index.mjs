import { computeStats, isoDay, loadSessions, saveSessions, sessionsToCsv } from './focus-store.mjs';

export const name = 'focus-pomodoro';
export const inject = ['webServer'];

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody(req, maxBytes = 32 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error('Payload too large');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const err = new Error('Invalid JSON');
    err.status = 400;
    throw err;
  }
}

export async function apply(ctx) {
  let sessions = await loadSessions();
  let dailyGoalMinutes = 120;

  const logSession = async ({ minutes, label = 'Deep Work', kind = 'focus' }) => {
    const mins = Math.max(1, Math.min(240, Math.round(Number(minutes) || 25)));
    const entry = {
      id: `f-${Date.now().toString(36)}`,
      completedAt: new Date().toISOString(),
      day: isoDay(),
      minutes: mins,
      kind: kind === 'break' ? 'break' : 'focus',
      label: String(label || 'Deep Work').trim().slice(0, 80) || 'Deep Work',
    };
    sessions.push(entry);
    sessions = await saveSessions(sessions);
    return { entry, stats: computeStats(sessions, new Date(), dailyGoalMinutes) };
  };

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/focus-api',
    handler: async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        const sub = url.pathname.slice('/focus-api'.length) || '/';

        if (req.method === 'GET' && sub === '/stats') {
          sendJson(res, 200, { ok: true, ...computeStats(sessions, new Date(), dailyGoalMinutes) });
          return;
        }
        if (req.method === 'POST' && sub === '/goal') {
          const body = await readJsonBody(req);
          dailyGoalMinutes = Math.max(15, Math.min(720, Math.round(Number(body.minutes) || 120)));
          sendJson(res, 200, { ok: true, ...computeStats(sessions, new Date(), dailyGoalMinutes) });
          return;
        }
        if (req.method === 'GET' && sub === '/export') {
          const csv = sessionsToCsv(sessions);
          res.writeHead(200, {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Length': Buffer.byteLength(csv),
            'Content-Disposition': 'attachment; filename="focus-sessions.csv"',
          });
          res.end(csv);
          return;
        }
        if (req.method === 'POST' && sub === '/log') {
          const body = await readJsonBody(req);
          const result = await logSession(body);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }
        if (req.method === 'DELETE' && sub === '/history') {
          sessions = await saveSessions([]);
          sendJson(res, 200, { ok: true, ...computeStats(sessions, new Date(), dailyGoalMinutes) });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    },
  }), 'focus-pomodoro: http api');

  ctx.inject(['commands'], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== 'function') return;

    cmdCtx.effect(() => commands.register({
      name: 'focus-stats',
      description: 'Show today focus minutes, total sessions, and active streak (zero tokens)',
      handler: async () => {
        const s = computeStats(sessions, new Date(), dailyGoalMinutes);
        const bars = s.last7Days.map((d) => `${d.day.slice(5)}: ${d.minutes}m`).join(' | ');
        return {
          kind: 'success',
          text: `Focus Stats · Today: ${s.todayMinutes}/${s.dailyGoalMinutes} min (${s.goalProgressPct}%) · Streak: ${s.streakDays} day(s) · Total: ${s.totalMinutes} min (${s.totalSessions} sessions)\nLast 7d: ${bars}`,
        };
      },
    }), 'focus-pomodoro: /focus-stats');

    cmdCtx.effect(() => commands.register({
      name: 'focus-goal',
      description: 'Set daily deep-work focus goal in minutes (15-720): /focus-goal 120',
      input: '<minutes>',
      handler: async (inv) => {
        const mins = Number(String(inv?.rawInput ?? '').trim());
        if (!Number.isFinite(mins) || mins < 15 || mins > 720) {
          return { kind: 'error', text: 'Usage: /focus-goal <minutes between 15 and 720>' };
        }
        dailyGoalMinutes = Math.round(mins);
        const s = computeStats(sessions, new Date(), dailyGoalMinutes);
        return { kind: 'success', text: `Daily focus goal set to ${dailyGoalMinutes} min (${s.todayMinutes}m done today, ${s.goalProgressPct}%).` };
      },
    }), 'focus-pomodoro: /focus-goal');

    cmdCtx.effect(() => commands.register({
      name: 'focus-log',
      description: 'Manually log a focus session: /focus-log <minutes> [label]',
      input: '<minutes> [label]',
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? '').trim();
        const m = /^(\d{1,3})(?:\s+([\s\S]+))?$/.exec(raw);
        if (!m) return { kind: 'error', text: 'Usage: /focus-log <minutes> [label]' };
        const { entry, stats } = await logSession({ minutes: Number(m[1]), label: m[2] || 'Deep Work' });
        return {
          kind: 'success',
          text: `Logged ${entry.minutes}m ("${entry.label}"). Today total: ${stats.todayMinutes}m · Streak: ${stats.streakDays}d.`,
        };
      },
    }), 'focus-pomodoro: /focus-log');
  });
}
