export const extractionRules = { x: -12, z: -8, radius: 3, holdSeconds: 5 };
export const scoring = { energy: 100, discovery: 50, survivalSecond: 1 };
export type Outcome = 'extracted' | 'defeated' | 'winner' | 'draw';
export type ExtractionStatus = 'idle' | 'charging' | 'interrupted' | 'complete';
export type ExtractionState = { progress: number; status: ExtractionStatus };
export const idleExtraction: ExtractionState = { progress: 0, status: 'idle' };

export function advanceExtraction(state: ExtractionState, input: {
  dt: number; inRange: boolean; held: boolean; damaged: boolean; shifted: boolean; energy: number;
}): ExtractionState {
  if (state.status === 'complete') return state;
  if (!input.inRange || !input.held || input.damaged || input.shifted || input.energy < 1) {
    return { progress: 0, status: state.progress > 0 ? 'interrupted' : 'idle' };
  }
  const progress = Math.min(extractionRules.holdSeconds, state.progress + Math.max(0, input.dt));
  return { progress, status: progress >= extractionRules.holdSeconds ? 'complete' : 'charging' };
}
export type RunResult = {
  runId: string; outcome: Outcome; extractedEnergy: number; carriedEnergy: number;
  discoveries: number; survivalSeconds: number; score: number;
};
export type SoloRecords = {
  runs: number; extractions: number; bestExtractedEnergy: number; bestScore: number;
  longestSurvival: number; lastRunId: string;
};
export const emptyRecords: SoloRecords = {
  runs: 0, extractions: 0, bestExtractedEnergy: 0, bestScore: 0, longestSurvival: 0, lastRunId: ''
};
export function recordRun(records: SoloRecords, run: RunResult): SoloRecords {
  if (records.lastRunId === run.runId) return records;
  return {
    runs: records.runs + 1, extractions: records.extractions + Number(run.outcome === 'extracted'),
    bestExtractedEnergy: Math.max(records.bestExtractedEnergy, run.extractedEnergy),
    bestScore: Math.max(records.bestScore, run.score),
    longestSurvival: Math.max(records.longestSurvival, run.survivalSeconds), lastRunId: run.runId
  };
}
