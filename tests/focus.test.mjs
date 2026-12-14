import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { computeStats, isoDay } from '../src/focus-store.mjs';
import { apply } from '../src/index.mjs';

test('computeStats accurately aggregates daily totals, 7-day window, and consecutive streaks', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const sessions = [
    { day: '2026-12-12', minutes: 25, label: 'A' },
    { day: '2026-12-13', minutes: 50, label: 'B' },
    { day: '2026-12-14', minutes: 25, label: 'C' },
    { day: '2026-12-14', minutes: 15, label: 'D' },
  ];
  const stats = computeStats(sessions, now);
  assert.equal(stats.today, isoDay(now));
  assert.equal(stats.todayMinutes, 40);
  assert.equal(stats.totalMinutes, 115);
  assert.equal(stats.streakDays, 3);
  assert.equal(stats.last7Days.length, 7);
});

test('host plugin persists focus logs, exposes /focus-api, and registers /focus-stats & /focus-log', async () => {
  await mkdir('.cache', { recursive: true });
  const home = await mkdtemp(resolve('.cache/focus-test-'));
  const prev = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    let route;
    const cmds = new Map();
    const ctx = {
      webServer: { register: (r) => { route = r; return () => {}; } },
      effect: (fn) => fn(),
      inject: (_deps, fn) => fn({
        commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
        effect: (f) => f(),
      }),
    };
    await apply(ctx);

    const logCmd = await cmds.get('focus-log').handler({ rawInput: '30 Architecture Refactor' });
    assert.equal(logCmd.kind, 'success');
    assert.ok(logCmd.text.includes('30m'));

    const statsCmd = await cmds.get('focus-stats').handler();
    assert.equal(statsCmd.kind, 'success');
    assert.ok(statsCmd.text.includes('Today: 30/120 min'));

    const goalCmd = await cmds.get('focus-goal').handler({ rawInput: '60' });
    assert.equal(goalCmd.kind, 'success');
    assert.ok(goalCmd.text.includes('50%'));

    let csvCode, csvBody;
    await route.handler(
      { method: 'GET', url: '/focus-api/export' },
      { writeHead: (c) => { csvCode = c; }, end: (v) => { csvBody = String(v); } },
    );
    assert.equal(csvCode, 200);
    assert.ok(csvBody.includes('Architecture Refactor'));

    let status, body;
    const req = Readable.from([Buffer.from(JSON.stringify({ minutes: 25, label: 'Review' }))]);
    req.method = 'POST';
    req.url = '/focus-api/log';
    await route.handler(req, { writeHead: (c) => { status = c; }, end: (v) => { body = JSON.parse(v); } });
    assert.equal(status, 200);
    assert.equal(body.stats.todayMinutes, 55);
  } finally {
    if (prev === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = prev;
  }
});
