import 'dotenv/config';
import express from 'express';
import { randomUUID, randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { decide } from './director.js';
import { rivalryRouter } from './rivalry.js';
import { shiftDimensions, type Context, type Decision } from '../shared/contracts.js';
import { spawnRealm } from '../shared/spawn.js';

type Session = { context: Context; pending: Decision; eventId: string; scheduledAt: number; source: string; busy: boolean; lastAccess: number };
const sessions = new Map<string, Session>();
const app = express();
app.use(express.json({ limit: '8kb' }));
app.use('/api/rivalry',rivalryRouter());
app.get('/api/health', (_req, res) => res.json({ ok: true }));
function view(s: Session) {
  return { playerId: s.context.playerId, dimension: s.context.currentDimension, seed: s.context.seed,
    eventId: s.eventId, scheduledAt: s.scheduledAt, serverNow: Date.now(), source: s.source, decision: s.pending };
}
app.post('/api/session', async (_req, res) => {
  if (sessions.size >= 500) { res.status(503).json({ error: 'Session capacity reached' }); return; }
  const context: Context = { playerId: randomUUID(), currentDimension: spawnRealm(randomInt(shiftDimensions.length)), seed: randomInt(1, 1000000), energy: 0, survivalSeconds: 0, shifts: 0 };
  const result = await decide(context);
  const s: Session = { context, pending: result.decision, source: result.source, eventId: randomUUID(),
    scheduledAt: Date.now() + result.decision.shiftDelaySeconds * 1000, busy: false, lastAccess: Date.now() };
  sessions.set(context.playerId, s); res.json(view(s));
});
app.post('/api/session/:id/advance', async (req, res) => {
  const s = sessions.get(req.params.id);
  if (!s) { res.status(404).json({ error: 'Session expired' }); return; }
  s.lastAccess = Date.now();
  if (s.busy || req.body?.eventId !== s.eventId || Date.now() < s.scheduledAt) { res.json(view(s)); return; }
  s.busy = true;
  s.context.currentDimension = s.pending.nextDimension;
  s.context.shifts++;
  s.context.energy = Math.max(0, Math.min(100000, Number(req.body?.energy) || 0));
  s.context.survivalSeconds = Math.max(0, Math.min(86400, Number(req.body?.survivalSeconds) || 0));
  const result = await decide(s.context);
  s.pending = result.decision; s.source = result.source; s.eventId = randomUUID();
  s.scheduledAt = Date.now() + result.decision.shiftDelaySeconds * 1000; s.busy = false;
  res.json(view(s));
});
setInterval(() => { for (const [id,s] of sessions) if (Date.now() - s.lastAccess > 3600000) sessions.delete(id); }, 600000).unref();
const dist = resolve('dist');
if (existsSync(dist)) app.use(express.static(dist));
app.listen(Number(process.env.PORT) || 3001, () => console.log('RULE ZERO Director listening'));
