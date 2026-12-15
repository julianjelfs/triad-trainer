/**
 * Where you are, worked out from the event log alone. Nothing here is stored,
 * so two devices that hold the same events agree, and a bad or out-of-order
 * event cannot leave the teacher in a state the rules forbid.
 *
 * The rules: a focus moves on only when an exit test is passed, and a pass
 * only counts if the test was taken once the focus's minimum practice days
 * were done. A practice day is a calendar day with at least one finished
 * block on that focus. The test only comes due once the days are done and
 * both drills' ladders (see ladder.ts) have reached the top.
 */
import { EXIT, FOCUSES, REVIEW_AFTER_DAYS, type Focus } from './curriculum';
import { daysBetween } from './dates';
import type { ToneStats } from './earQuestions';
import { atTop, climb, startRung, type Climb, type Mode } from './ladder';
import type { Budget, ExitEvent, TeacherEvent, VoiceRange } from './types';

export interface Take {
  recording: string;
  focus: string;
  day: string;
  passed: boolean;
}

export interface Progress {
  setup: { minutes: Budget; voice: VoiceRange } | null;
  /** Index into FOCUSES of the focus being worked on. */
  focusIndex: number;
  focus: Focus;
  /** Every focus passed, the last included. Lessons carry on in the last one. */
  finished: boolean;
  /** Practice days on the current focus, today included if you have practised. */
  practiceDays: number;
  practisedToday: boolean;
  /** Days since the last practice day on any focus, or null if never. */
  daysAway: number | null;
  /** Today's lesson should ease off a stage. */
  review: boolean;
  /** The exit test may be taken today. */
  exitDue: boolean;
  /** The latest exit test on the current focus, if any. */
  lastExit: ExitEvent | null;
  listenStats: ToneStats;
  singStats: ToneStats;
  /** Where the current focus's ladders stand. */
  climbs: Record<Mode, Climb>;
  takes: Take[];
}

function bump(stats: ToneStats, key: string, ok: boolean) {
  const stat = stats[key] ?? { asked: 0, correct: 0 };
  stats[key] = { asked: stat.asked + 1, correct: stat.correct + (ok ? 1 : 0) };
}

/** Whether an exit result meets the bar, from its own numbers. */
export function exitPassed(result: Pick<ExitEvent, 'ear' | 'sing' | 'ticks'>): boolean {
  return (
    result.ear.asked >= EXIT.earQuestions &&
    result.ear.correct / result.ear.asked >= EXIT.earPass &&
    result.sing.correct >= EXIT.singPass &&
    result.ticks.length > 0 &&
    result.ticks.every(Boolean)
  );
}

function later(a: string | null, b: string): string {
  return a !== null && a > b ? a : b;
}

export function deriveProgress(events: TeacherEvent[], today: string): Progress {
  const ordered = [...events].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));

  let setup: Progress['setup'] = null;
  let focusIndex = 0;
  let finished = false;
  let days = new Set<string>();
  let lastFail: string | null = null;
  let lastExit: ExitEvent | null = null;
  let lastPracticeDay: string | null = null;
  const listenStats: ToneStats = {};
  const singStats: ToneStats = {};
  const takes: Take[] = [];
  const climbs = new Map<string, Record<Mode, Climb>>();
  const climbsOf = (focusId: string): Record<Mode, Climb> => {
    let found = climbs.get(focusId);
    if (!found) {
      const index = Math.max(0, FOCUSES.findIndex((f) => f.id === focusId));
      found = {
        sing: { rung: startRung('sing', index), recent: [] },
        listen: { rung: startRung('listen', index), recent: [] }
      };
      climbs.set(focusId, found);
    }
    return found;
  };

  /** Days practised strictly after the last failed exit test. */
  const daysSinceFail = () => [...days].filter((d) => lastFail === null || d > lastFail).length;

  for (const event of ordered) {
    const current = FOCUSES[focusIndex];
    switch (event.type) {
      case 'setup':
        setup = { minutes: event.minutes, voice: event.voice };
        break;
      case 'answer':
        bump(event.mode === 'sing' ? singStats : listenStats, event.key, event.ok);
        {
          const own = climbsOf(event.focus);
          own[event.mode] = climb(own[event.mode], event.mode, event.rung, event.ok);
        }
        break;
      case 'block':
        lastPracticeDay = later(lastPracticeDay, event.day);
        if (event.focus === current.id) days.add(event.day);
        break;
      case 'exit': {
        if (event.recording) {
          takes.push({
            recording: event.recording,
            focus: event.focus,
            day: event.day,
            passed: event.passed
          });
        }
        if (event.focus !== current.id || finished) break;
        lastExit = event;
        // A pass counts only if the test was due when it was taken, and only
        // if its own numbers make it a pass.
        const due = days.size >= current.minDays && (lastFail === null || daysSinceFail() > 0);
        if (event.passed && due && exitPassed(event)) {
          if (focusIndex === FOCUSES.length - 1) {
            finished = true;
          } else {
            focusIndex += 1;
            days = new Set();
            lastFail = null;
            lastExit = null;
          }
        } else {
          lastFail = event.day;
        }
        break;
      }
    }
  }

  const focus = FOCUSES[focusIndex];
  const practisedToday = days.has(today);
  const daysAway = lastPracticeDay ? daysBetween(lastPracticeDay, today) : null;
  const exitToday = lastExit?.day === today;
  const ladders = climbsOf(focus.id);
  const exitDue =
    !finished &&
    !exitToday &&
    days.size >= focus.minDays &&
    atTop(ladders.sing, 'sing') &&
    atTop(ladders.listen, 'listen') &&
    (lastFail === null || daysSinceFail() > 0);

  return {
    setup,
    focusIndex,
    focus,
    finished,
    practiceDays: days.size,
    practisedToday,
    daysAway,
    review: daysAway !== null && daysAway >= REVIEW_AFTER_DAYS,
    exitDue,
    lastExit,
    listenStats,
    singStats,
    climbs: ladders,
    takes
  };
}

/** Today's 1-based practice day on the current focus. */
export function todaysDay(progress: Progress): number {
  return progress.practiceDays + (progress.practisedToday ? 0 : 1);
}
