/**
 * How a practice budget is split into blocks. Improvisation is the point of
 * the whole thing, so it always gets the most time; the other blocks feed it.
 * Below 15 minutes the position block goes, since improvisation covers the
 * same ground on the neck.
 */
import type { Block, BlockKind } from './types';

/** Minutes per block for each budget the teacher offers. */
const TABLES: Record<number, [BlockKind, number][]> = {
  10: [
    ['sing', 2],
    ['ear', 2],
    ['improv', 6]
  ],
  20: [
    ['sing', 2],
    ['ear', 4],
    ['position', 4],
    ['improv', 10]
  ],
  30: [
    ['sing', 3],
    ['ear', 5],
    ['position', 7],
    ['improv', 15]
  ],
  45: [
    ['sing', 5],
    ['ear', 8],
    ['position', 10],
    ['improv', 22]
  ]
};

/** The 30-minute table, scaled, for a budget that is not one of the four. */
function scaled(minutes: number): [BlockKind, number][] {
  const base = minutes < 15 ? TABLES[10] : TABLES[30];
  const baseTotal = base.reduce((sum, [, m]) => sum + m, 0);
  const rows = base.map(([kind, m]) => [kind, Math.max(1, Math.floor((m * minutes) / baseTotal))] as [BlockKind, number]);
  const used = rows.reduce((sum, [, m]) => sum + m, 0);
  rows[rows.length - 1][1] += minutes - used;
  return rows;
}

/** Today's blocks, in order, adding up to exactly `minutes`. */
export function planSession(minutes: number): Block[] {
  const rows = TABLES[minutes] ?? scaled(Math.max(4, Math.round(minutes)));
  return rows.map(([kind, m]) => ({ kind, seconds: m * 60 }));
}

export const BLOCK_TITLES: Record<BlockKind, string> = {
  sing: 'Sing chord tones',
  ear: 'Chord tones by ear',
  position: 'One position',
  improv: 'Chord-tone improvisation'
};
