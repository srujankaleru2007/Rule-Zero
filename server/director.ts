import { bounds, shiftDimensions, dimensionCues, isDimension, otherDimension, type Context, type Decision } from '../shared/contracts.js';
import 'dotenv/config';

const minDelay = Number(process.env.SHIFT_MIN_SECONDS || bounds.minDelay);
const maxDelay = Number(process.env.SHIFT_MAX_SECONDS || bounds.maxDelay);
if (Number.isInteger(minDelay) && Number.isInteger(maxDelay) && minDelay >= 10 && maxDelay >= minDelay && maxDelay <= 300) {
  bounds.minDelay = minDelay;
  bounds.maxDelay = maxDelay;
}

export function validateDecision(value: unknown, current: Context['currentDimension']): Decision | null {
  if (!value || typeof value !== 'object') return null;
  const d = value as Decision;
  if (!isDimension(d.nextDimension) || !shiftDimensions.includes(d.nextDimension) || d.nextDimension===current || !Number.isFinite(d.shiftDelaySeconds) ||
      d.shiftDelaySeconds < bounds.minDelay || d.shiftDelaySeconds > bounds.maxDelay ||
      !['NONE','ASH_FALL','BLIZZARD'].includes(d.globalEvent) ||
      d.transitionCue!==dimensionCues[d.nextDimension] || !d.modifiers) return null;
  if ((d.globalEvent==='ASH_FALL' && d.nextDimension!=='MUSPELHEIM') ||
      (d.globalEvent==='BLIZZARD' && d.nextDimension!=='NIFLHEIM')) return null;
  const m = d.modifiers;
  if (![m.gravity,m.friction,m.hazardIntensity].every(Number.isFinite) ||
      m.gravity < bounds.minGravity || m.gravity > bounds.maxGravity ||
      m.friction < bounds.minFriction || m.friction > bounds.maxFriction ||
      m.hazardIntensity < bounds.minHazard || m.hazardIntensity > bounds.maxHazard) return null;
  return d;
}
export function fallback(c: Context): Decision {
  let h = 2166136261;
  for (const ch of c.playerId + ':' + c.seed + ':' + c.shifts) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const nextDimension = otherDimension(c.currentDimension,h);
  const ice = nextDimension === 'NIFLHEIM';
  const friction=ice ? .25 : nextDimension==='VOID' ? .55 : .85;
  return { nextDimension, shiftDelaySeconds: bounds.minDelay + h % (bounds.maxDelay - bounds.minDelay + 1),
    globalEvent: ice ? 'BLIZZARD' : nextDimension==='MUSPELHEIM' ? 'ASH_FALL' : 'NONE',
    modifiers: { gravity: 1, friction, hazardIntensity: 0.75 },
    transitionCue: dimensionCues[nextDimension] };
}
export async function decide(c: Context): Promise<{ decision: Decision; source: 'ai' | 'fallback' }> {
  const baseline=fallback(c);
  // Draw the weighted Muspelheim opportunity before consulting the provider.
  // The Director chooses among the remaining realms on non-Muspelheim turns.
  const allowed=baseline.nextDimension==='MUSPELHEIM' ? ['MUSPELHEIM'] :
    shiftDimensions.filter(d=>d!==c.currentDimension && d!=='MUSPELHEIM');
  const key = process.env.AI_API_KEY;
  if (key && key !== 'replace_with_your_key' && process.env.AI_PROVIDER === 'gemini') {
    try {
      const model = process.env.AI_MODEL || 'gemini-2.5-flash';
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ contents: [{ parts: [{ text: 'You are a fair game director. Return JSON only. Choose a dimension from this list: ' + allowed.join(', ') + '. Delay ' + bounds.minDelay + '-' + bounds.maxDelay + ' seconds. globalEvent NONE, ASH_FALL only for MUSPELHEIM, or BLIZZARD only for NIFLHEIM. modifiers gravity 0.8-1.2, friction 0.1-1, hazardIntensity 0.5-1. transitionCue must match this mapping: ' + JSON.stringify(dimensionCues) + '. Example shape: {"nextDimension":"NIFLHEIM","shiftDelaySeconds":40,"globalEvent":"BLIZZARD","modifiers":{"gravity":1,"friction":0.25,"hazardIntensity":0.75},"transitionCue":"FROST_WIND"}. Context: ' + JSON.stringify(c) }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.9 } })
      });
      if (!response.ok) throw new Error('Provider unavailable');
      const body = await response.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const d = validateDecision(JSON.parse(body.candidates?.[0]?.content?.parts?.[0]?.text || ''), c.currentDimension);
      if (!d || !allowed.includes(d.nextDimension)) throw new Error('Invalid decision');
      return { decision: d, source: 'ai' };
    } catch (error) { console.warn('Director fallback:', error instanceof Error ? error.message : 'provider failure'); }
  }
  return { decision: baseline, source: 'fallback' };
}

