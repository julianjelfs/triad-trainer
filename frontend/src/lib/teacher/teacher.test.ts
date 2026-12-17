import { describe, expect, it } from 'vitest';
import { WINDOW_WIDTH, chordShapes, shapesInWindow } from '../music';
import { EXIT, FOCUSES, focusById, lessonFor } from './curriculum';
import {
  chordRoot,
  earChordNotes,
  earQuestions,
  makeChordToneQuestion,
  makeEarQuestion,
  pcOf,
  placements,
  singPrompt
} from './earQuestions';
import { EAR_RUNGS, SING_RUNGS, WINDOW, answersOn, rungsFor, type Mode } from './ladder';
import { planSession } from './planner';
import { deriveProgress } from './progress';
import { BUDGETS, type TeacherEvent } from './types';

let seq = 0;
function event(e: Record<string, unknown>): TeacherEvent {
  seq += 1;
  return { id: `e${seq}`, at: seq, ...e } as TeacherEvent;
}

function block(day: string, focus = 'f1'): TeacherEvent {
  return event({ type: 'block', day, focus, kind: 'improv', seconds: 600 });
}

function exit(day: string, focus = 'f1', passed = true): TeacherEvent {
  return event({
    type: 'exit',
    day,
    focus,
    passed,
    ear: { asked: EXIT.earQuestions, correct: passed ? EXIT.earQuestions : 0 },
    sing: { asked: EXIT.singQuestions, correct: passed ? EXIT.singQuestions : 0 },
    ticks: [passed, passed, passed],
    recording: null
  });
}

/** `n` consecutive practice days in December, starting on the 1st. */
function practiceDays(n: number, focus = 'f1'): TeacherEvent[] {
  return Array.from({ length: n }, (_, i) => block(`2026-12-${String(i + 1).padStart(2, '0')}`, focus));
}

/** Answers that climb both of a focus's ladders to the top, all on one day. */
function mastered(focus = 'f1', day = '2026-12-01'): TeacherEvent[] {
  const out: TeacherEvent[] = [];
  for (const mode of ['sing', 'listen'] as Mode[]) {
    for (const rung of rungsFor(mode)) {
      for (let i = 0; i < WINDOW; i++) {
        out.push(event({ type: 'answer', day, focus, mode, key: 'x', rung: rung.id, ok: true }));
      }
    }
  }
  return out;
}

function answers(mode: Mode, rung: string, results: boolean[], focus = 'f1'): TeacherEvent[] {
  return results.map((ok) => event({ type: 'answer', day: '2026-12-01', focus, mode, key: 'x', rung, ok }));
}

describe('session planner', () => {
  it('I1: blocks add up to the budget and improvisation is always the longest', () => {
    for (const minutes of [...BUDGETS, 12, 25, 60]) {
      const blocks = planSession(minutes);
      expect(blocks.reduce((sum, b) => sum + b.seconds, 0)).toBe(minutes * 60);
      const improv = blocks.find((b) => b.kind === 'improv')!;
      for (const other of blocks.filter((b) => b.kind !== 'improv')) {
        expect(improv.seconds).toBeGreaterThan(other.seconds);
      }
    }
  });
});

describe('unlocking the next focus', () => {
  const minDays = FOCUSES[0].minDays;

  it('I2: a passed exit test before the minimum practice days does not unlock', () => {
    const events = [...practiceDays(minDays - 1), exit('2026-12-20')];
    const progress = deriveProgress(events, '2026-12-20');
    expect(progress.focusIndex).toBe(0);
    expect(progress.exitDue).toBe(false);
  });

  it('I2: practice days alone never unlock', () => {
    const progress = deriveProgress([...mastered(), ...practiceDays(minDays + 5)], '2026-12-28');
    expect(progress.focusIndex).toBe(0);
    expect(progress.exitDue).toBe(true);
  });

  it('I2: a pass once the days are done unlocks the next focus and starts its count at zero', () => {
    const events = [...practiceDays(minDays), exit('2026-12-20')];
    const progress = deriveProgress(events, '2026-12-21');
    expect(progress.focus.id).toBe('f2');
    expect(progress.practiceDays).toBe(0);
  });

  it('I2: an event marked passed whose scores fall short does not unlock', () => {
    const bad = { ...(exit('2026-12-20') as Extract<TeacherEvent, { type: 'exit' }>) };
    bad.ear = { asked: EXIT.earQuestions, correct: 0 };
    const progress = deriveProgress([...practiceDays(minDays), bad], '2026-12-21');
    expect(progress.focusIndex).toBe(0);
  });

  it('after a fail, the test comes back only after another practice day', () => {
    const failed = [...mastered(), ...practiceDays(minDays), exit('2026-12-10', 'f1', false)];
    expect(deriveProgress(failed, '2026-12-11').exitDue).toBe(false);
    const practisedAgain = [...failed, block('2026-12-11')];
    expect(deriveProgress(practisedAgain, '2026-12-12').exitDue).toBe(true);
  });
});

describe('the ladder', () => {
  it('I12: day one asks the easiest thing: echo a note, and hear the 3rd or 5th above a chord', () => {
    const progress = deriveProgress([], '2026-12-01');
    expect(SING_RUNGS[progress.climbs.sing.rung].echo).toBe(true);
    expect(EAR_RUNGS[progress.climbs.listen.rung]).toMatchObject({ bands: ['above'], roots: false });
  });

  it('I12: the exit test waits for both ladders to reach the top, whatever the days', () => {
    expect(deriveProgress(practiceDays(minDaysF1() + 3), '2026-12-20').exitDue).toBe(false);
    const halfway = [...mastered().filter((e) => (e as { mode: string }).mode === 'sing'), ...practiceDays(minDaysF1())];
    expect(deriveProgress(halfway, '2026-12-20').exitDue).toBe(false);
  });

  it('steps up after 7 of the last 8, back down after 3 or fewer, and ignores other rungs', () => {
    const up = deriveProgress(answers('sing', 'echo', [false, true, true, true, true, true, true, true]), 'x');
    expect(up.climbs.sing.rung).toBe(1);
    const stay = deriveProgress(answers('sing', 'echo', [false, false, true, true, true, true, true, true]), 'x');
    expect(stay.climbs.sing.rung).toBe(0);
    const down = deriveProgress(
      [...answers('sing', 'echo', Array(8).fill(true)), ...answers('sing', SING_RUNGS[1].id, Array(8).fill(false))],
      'x'
    );
    expect(down.climbs.sing.rung).toBe(0);
    const elsewhere = deriveProgress(answers('sing', 'mixed', Array(8).fill(true)), 'x');
    expect(elsewhere.climbs.sing.rung).toBe(0);
  });

  it('singing drops back a step after 3 misses in a row', () => {
    const climbed = answers('sing', 'echo', Array(8).fill(true));
    const rungAfter = (results: boolean[]) =>
      deriveProgress([...climbed, ...answers('sing', SING_RUNGS[1].id, results)], 'x').climbs.sing.rung;
    expect(rungAfter([true, false, false])).toBe(1);
    expect(rungAfter([true, false, false, false])).toBe(0);
  });

  it('later focuses start past the echo', () => {
    const progress = deriveProgress([...practiceDays(FOCUSES[0].minDays), exit('2026-12-20')], '2026-12-21');
    expect(progress.focus.id).toBe('f2');
    expect(progress.climbs.sing.rung).toBe(1);
  });

  it('I13: the sing prompt never plays the note you are asked to sing (the echo step aside)', () => {
    const lesson = lessonFor(FOCUSES[0], 1);
    for (const rung of SING_RUNGS.filter((r) => !r.echo)) {
      for (let i = 0; i < 40; i++) {
        const q = makeChordToneQuestion({ chords: lesson.earChords, range: { low: 43, high: 64 }, stats: {}, rung });
        const played = singPrompt(q).flatMap((s) => s.notes);
        expect(played.map((m) => m % 12)).not.toContain(q.target % 12);
      }
    }
  });

  it('every ear question asked on a step is one that step allows, and its answer is a button', () => {
    const lesson = lessonFor(focusById('f7')!, 8);
    for (const rung of EAR_RUNGS) {
      for (let i = 0; i < 60; i++) {
        const q = makeEarQuestion({ chords: lesson.earChords, stats: {}, bands: rung.bands, roots: rung.roots });
        expect(rung.bands).toContain(q.band);
        expect(answersOn(rung, q.chord)).toContain(q.targetFn);
      }
    }
  });

  it('every sing question asked on a rung is one that rung allows', () => {
    const lesson = lessonFor(focusById('f7')!, 8);
    for (const rung of SING_RUNGS) {
      for (let i = 0; i < 60; i++) {
        const q = makeChordToneQuestion({ chords: lesson.earChords, range: { low: 43, high: 64 }, stats: {}, rung });
        if (rung.echo) {
          expect(q.target).toBe(q.ref);
          continue;
        }
        if (rung.from === 'root') expect(q.refFn).toBe('root');
        expect(rung.directions).toContain(q.direction);
        if (!rung.octaves) expect(q.targetFn).not.toBe(q.refFn);
        if (rung.home) {
          expect(q.targetFn).toBe('root');
          expect(Math.abs(q.target - q.ref)).toBeLessThanOrEqual(6);
        }
      }
    }
  });
});

function minDaysF1(): number {
  return FOCUSES[0].minDays;
}

describe('lessons', () => {
  it('I6: every chord in every lesson has a whole shape inside its fret window', () => {
    for (const focus of FOCUSES) {
      // From the last stage on, every key meets every string set within this many days.
      const days = Math.max(...focus.stages.map((s) => s.fromDay)) + focus.keys.length * focus.areas.length;
      for (let day = 1; day <= days; day++) {
        const lesson = lessonFor(focus, day);
        // A hand's width, not the whole-neck fallback.
        expect(lesson.window[1] - lesson.window[0], `${focus.id} day ${day}`).toBe(WINDOW_WIDTH);
        for (const chord of lesson.earChords) {
          const shapes = chordShapes({ ...chord, string_set: lesson.stringSet });
          const inside = shapesInWindow(shapes, lesson.window);
          expect(inside.length, `${focus.id} day ${day} ${chord.name}`).toBeGreaterThan(0);
          for (const shape of inside) {
            expect(Math.min(...shape.frets)).toBeGreaterThanOrEqual(lesson.window[0]);
            expect(Math.max(...shape.frets)).toBeLessThanOrEqual(lesson.window[1]);
          }
        }
      }
    }
  });
});

describe('chord-tone questions', () => {
  // Every kind of chord taught: triads, dominant, major and minor 7ths, and both diminished.
  const lesson = {
    earChords: ['f2', 'f5', 'f7', 'f8'].flatMap((id) => lessonFor(focusById(id)!, 10).earChords)
  };
  const voice = { low: 48, high: 64 };

  it('I3: an ear question plays the chord it names, then the tone it names, where it says', () => {
    for (const q of earQuestions(lesson.earChords, ['below', 'above', 'high'], true)) {
      const root = chordRoot(q.chord);
      expect(q.chordNotes).toEqual(earChordNotes(q.chord));
      expect(q.chordNotes[0]).toBe(root);
      expect(q.target % 12).toBe(pcOf(q.chord, q.targetFn));
      const [low, high] = { below: [root - 12, root - 1], above: [root + 1, root + 12], high: [root + 13, root + 24] }[q.band];
      expect(q.target, q.key).toBeGreaterThanOrEqual(low);
      expect(q.target, q.key).toBeLessThanOrEqual(high);
    }
  });

  it('I3: sing questions sing the tone they name, on the side they say', () => {
    for (const q of placements(lesson.earChords, voice)) {
      expect(q.target % 12).toBe(pcOf(q.chord, q.targetFn));
      expect(q.ref % 12).toBe(pcOf(q.chord, q.refFn));
      if (q.direction === 'up') expect(q.target).toBeGreaterThan(q.ref);
      else expect(q.target).toBeLessThan(q.ref);
      expect(Math.abs(q.target - q.ref)).toBeLessThanOrEqual(12);
    }
  });

  it('I4: sing questions stay inside the voice range, reference and target both', () => {
    let r = 0;
    const rng = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 300; i++) {
      const q = makeChordToneQuestion({ chords: lesson.earChords, range: voice, stats: {}, rng });
      for (const note of [q.ref, q.target]) {
        expect(note).toBeGreaterThanOrEqual(voice.low);
        expect(note).toBeLessThanOrEqual(voice.high);
      }
    }
  });

  it('asks both directions for every tone', () => {
    const keys = new Set(placements(lessonFor(FOCUSES[0], 1).earChords, voice).map((q) => q.key));
    for (const fn of ['root', 'third', 'fifth']) {
      expect(keys).toContain(`${fn}-up`);
      expect(keys).toContain(`${fn}-down`);
    }
  });

  it('comes back to what you miss more often', () => {
    const chords = lessonFor(FOCUSES[0], 1).earChords;
    const stats = { 'third-below': { asked: 20, correct: 0 } };
    let r = 0;
    const rng = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) {
      const q = makeEarQuestion({ chords, stats, bands: ['above', 'below'], roots: true, rng });
      counts[q.key] = (counts[q.key] ?? 0) + 1;
    }
    expect(counts['third-below']).toBeGreaterThan(counts['third-above'] * 1.8);
  });
});
