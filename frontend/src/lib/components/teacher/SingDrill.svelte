<script lang="ts">
  /**
   * Sing first. The chord and a reference tone sound, and you sing another
   * tone of the chord above or below it, as far as your rung of the ladder
   * asks: at the bottom you only sing the reference back. The mic decides;
   * without one, you sing, hear the answer, and say how you did.
   */
  import { accompanimentVoicing, type KeyChord } from '../../harmony';
  import { play } from '../../notes';
  import { judgeSung, LISTEN_MS, type TimedReading, type Verdict } from '../../pitch/judge';
  import { mic, openMic, QUIET_LEVEL } from '../../pitch/mic';
  import { noteWithOctave } from '../../pitch/yin';
  import {
    FN_NAME,
    makeChordToneQuestion,
    nameOf,
    pcOf,
    fnsOf,
    type ChordToneQuestion,
    type ToneStats
  } from '../../teacher/earQuestions';
  import { SING_RUNGS, type Rung } from '../../teacher/ladder';
  import PitchMeter from './PitchMeter.svelte';
  import { teacherLog } from '../../teacher/log.svelte';
  import type { VoiceRange } from '../../teacher/types';
  import { onDestroy, onMount } from 'svelte';

  interface Props {
    chords: KeyChord[];
    focus: string;
    voice: VoiceRange;
    stats: ToneStats;
    /** Ask on this rung, not the one your ladder has reached (the exit test). */
    rung?: Rung;
    /** Show the tuner while you sing. Off in the exit test, which checks the ear alone. */
    meter?: boolean;
    limit?: number;
    shouldStop?: () => boolean;
    onFinish: (result: { asked: number; correct: number }) => void;
  }

  let {
    chords,
    focus,
    voice,
    stats,
    rung,
    meter = true,
    limit,
    shouldStop = () => false,
    onFinish
  }: Props = $props();

  let current = $derived(rung ?? SING_RUNGS[teacherLog.progress.climbs.sing.rung]);
  /** The rung the question on screen was asked on. */
  let askedOn = $state<Rung | null>(null);
  /** Set on the first question after the ladder moves, so the change is said where you can read it. */
  let moved = $state<{ up: boolean; goal: string } | null>(null);

  function askOn(rung: Rung) {
    moved = askedOn && askedOn.id !== rung.id ? { up: SING_RUNGS.indexOf(rung) > SING_RUNGS.indexOf(askedOn), goal: rung.goal } : null;
    askedOn = rung;
  }

  type Phase = 'starting' | 'prompting' | 'listening' | 'self-check' | 'result';

  let phase = $state<Phase>('starting');
  let question = $state<ChordToneQuestion | null>(null);
  let verdict = $state<Verdict | null>(null);
  let selfOk = $state<boolean | null>(null);
  let hearing = $state<number | null>(null);
  let level = $state(0);
  /** Last few readings, for a steadier needle. */
  let recent: (number | null)[] = [];
  let micOk = $state(true);
  let asked = $state(0);
  let correct = $state(0);
  let done = false;
  let listenTimer: ReturnType<typeof setInterval> | null = null;
  let pending: ReturnType<typeof setTimeout> | null = null;

  /** Frames this question loud enough to be a voice; none means the mic hears nothing. */
  let loudFrames = $state(0);

  const READ_EVERY_MS = 40;
  const NEXT_AFTER_MS = 1600;

  let directionWord = $derived(question?.direction === 'up' ? 'above' : 'below');

  function later(fn: () => void, ms: number) {
    if (pending) clearTimeout(pending);
    pending = setTimeout(fn, ms);
  }

  async function prompt(q: ChordToneQuestion) {
    phase = 'prompting';
    let seconds = 0;
    try {
      seconds = await play([
        { notes: accompanimentVoicing(q.chord).chord, after: 0, duration: 1.2 },
        { notes: [q.ref], after: 1.4, duration: 1.4 },
        ...(askedOn?.guide ? guide(q) : [])
      ]);
    } catch {
      seconds = 0;
    }
    // Listening starts once the reference has died away, so the piano is not
    // heard as you. On the echo step the reference is the answer, so this matters.
    later(() => (micOk ? listen(q) : (phase = 'self-check')), seconds * 1000 + 400);
  }

  /** The chord tones from the reference to the target, played as a run, then the reference again. */
  function guide(q: ChordToneQuestion) {
    const pcs = fnsOf(q.chord).map((fn) => pcOf(q.chord, fn));
    const step = q.target > q.ref ? 1 : -1;
    const path: number[] = [];
    for (let m = q.ref + step; m !== q.target + step; m += step) if (pcs.includes(((m % 12) + 12) % 12)) path.push(m);
    return [
      ...path.map((m, i) => ({ notes: [m], after: i === 0 ? 1.6 : 0.6, duration: 0.6 })),
      { notes: [q.ref], after: 1.2, duration: 1.2 }
    ];
  }

  function listen(q: ChordToneQuestion) {
    phase = 'listening';
    const readings: TimedReading[] = [];
    loudFrames = 0;
    recent = [];
    const started = performance.now();
    stopListening();
    listenTimer = setInterval(() => {
      const t = performance.now() - started;
      const midi = mic.read();
      level = mic.level;
      recent = [...recent, midi].slice(-5);
      hearing = steady(recent);
      if (mic.level >= QUIET_LEVEL) loudFrames += 1;
      readings.push({ t, midi });
      const result = judgeSung(q.target, readings, t);
      if (result.kind !== 'pending') {
        stopListening();
        settle(q, result);
      }
    }, READ_EVERY_MS);
    // Belt and braces: never listen for ever.
    later(() => {
      if (phase === 'listening') {
        stopListening();
        settle(q, judgeSung(q.target, readings, LISTEN_MS));
      }
    }, LISTEN_MS + 500);
  }

  /** Median of the clear readings, folded round the newest so an octave slip does not swing the needle. */
  function steady(readings: (number | null)[]): number | null {
    const clear = readings.filter((m): m is number => m !== null);
    if (clear.length < 2) return null;
    const anchor = clear[clear.length - 1];
    const folded = clear.map((m) => m - 12 * Math.round((m - anchor) / 12)).sort((a, b) => a - b);
    return folded[Math.floor(folded.length / 2)];
  }

  function stopListening() {
    if (listenTimer) clearInterval(listenTimer);
    listenTimer = null;
  }

  function settle(q: ChordToneQuestion, result: Verdict) {
    verdict = result;
    phase = 'result';
    if (result.kind === 'unheard') return;
    count(q, result.kind === 'pass');
    void play([{ notes: [q.target], after: 0, duration: 1.4 }]);
    if (result.kind === 'pass') later(next, NEXT_AFTER_MS);
  }

  function count(q: ChordToneQuestion, ok: boolean) {
    asked += 1;
    if (ok) correct += 1;
    stats[q.key] = {
      asked: (stats[q.key]?.asked ?? 0) + 1,
      correct: (stats[q.key]?.correct ?? 0) + (ok ? 1 : 0)
    };
    void teacherLog.record({ type: 'answer', focus, mode: 'sing', key: q.key, rung: askedOn?.id, ok });
  }

  function reveal() {
    if (!question) return;
    phase = 'result';
    verdict = null;
    selfOk = null;
    void play([{ notes: [question.target], after: 0, duration: 1.6 }]);
  }

  function selfGrade(ok: boolean) {
    if (!question || selfOk !== null) return;
    selfOk = ok;
    count(question, ok);
    later(next, 600);
  }

  function next() {
    if (done) return;
    if ((limit !== undefined && asked >= limit) || (limit === undefined && shouldStop())) {
      done = true;
      onFinish({ asked, correct });
      return;
    }
    verdict = null;
    selfOk = null;
    hearing = null;
    askOn(current);
    question = makeChordToneQuestion({ chords, range: voice, stats, rung: current });
    void prompt(question);
  }

  function retry() {
    if (question) void prompt(question);
  }

  onMount(async () => {
    micOk = await openMic();
    if (!done) next();
  });

  onDestroy(() => {
    done = true;
    stopListening();
    if (pending) clearTimeout(pending);
  });
</script>

{#if !question}
  <p class="waiting">Asking for the microphone…</p>
{:else}
  <div class="sing">
    {#if moved}
      <p class="step" class:up={moved.up}>{moved.up ? 'Step up' : 'Back a step'}: {moved.goal}</p>
    {:else if askedOn}
      <p class="step">{askedOn.goal}</p>
    {/if}
    <p class="prompt">
      {#if askedOn?.echo}
        Here is <b>{nameOf(question.chord, 'root')}</b>. Sing it back, in any octave.
      {:else}
        Here is <b>{nameOf(question.chord, question.refFn)}</b>, the {FN_NAME[question.refFn]} of
        {question.chord.name}. Sing the
        <b class="tone {question.targetFn}">{FN_NAME[question.targetFn]} {directionWord}</b>.
      {/if}
    </p>

    <div class="status" aria-live="polite">
      {#if phase === 'prompting'}
        <p>Listen…</p>
      {:else if phase === 'listening'}
        <p class="listening">
          <span class="dot" aria-hidden="true"></span>
          Sing and hold it.
        </p>
        {#if meter}
          <PitchMeter midi={hearing} target={question.target} {level} />
        {:else if hearing !== null}
          <span class="hearing figures">Hearing {noteWithOctave(hearing)}</span>
        {/if}
      {:else if phase === 'self-check'}
        <p>Sing it, then check.</p>
        <button type="button" class="pill solid" onclick={reveal}>Play the answer</button>
      {:else if phase === 'result' && verdict?.kind === 'pass'}
        <p class="verdict">Yes. {nameOf(question.chord, question.targetFn)}, right where it should be.</p>
      {:else if phase === 'result' && verdict?.kind === 'fail'}
        <p class="verdict">
          You sang {noteWithOctave(verdict.heard)}. It was
          {noteWithOctave(question.target)}. Here it is.
        </p>
        <button type="button" class="pill solid" onclick={next}>Next</button>
      {:else if phase === 'result' && verdict?.kind === 'unheard'}
        <p class="verdict">
          {#if loudFrames < 10}
            The mic heard almost nothing. Sing louder or get closer. That doesn't count against you.
          {:else}
            Heard you, but no steady note. Hold one note for a second. That doesn't count against you.
          {/if}
        </p>
        <button type="button" class="pill solid" onclick={retry}>Try again</button>
      {:else if phase === 'result'}
        <p>Were you right?</p>
        <div class="self">
          <button type="button" class="pill solid" disabled={selfOk !== null} onclick={() => selfGrade(true)}>
            Yes
          </button>
          <button type="button" class="pill" disabled={selfOk !== null} onclick={() => selfGrade(false)}>
            No
          </button>
        </div>
      {/if}
    </div>

    <p class="meta figures">
      {correct}/{asked}{limit !== undefined ? ` · ${limit - asked} to go` : ''}
      {#if !micOk}· No microphone, so you mark yourself{/if}
    </p>
  </div>
{/if}

<style>
  .waiting {
    margin: 0;
    color: var(--ink-soft);
    font-weight: 600;
  }

  .sing {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .step {
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: var(--ink-soft);
  }

  .step.up {
    color: inherit;
  }

  .prompt {
    margin: 0;
    font-size: clamp(22px, 3vw, 30px);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .tone {
    padding: 0 8px;
    border-radius: 10px;
    white-space: nowrap;
  }
  .tone.root {
    background: var(--do);
    color: var(--on-do);
  }
  .tone.third {
    background: var(--mi);
    color: var(--on-mi);
  }
  .tone.fifth {
    background: var(--so);
    color: var(--on-so);
  }
  .tone.seventh {
    background: var(--ink);
    color: var(--paper);
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 16px;
    min-height: 56px;
    font-size: 18px;
    font-weight: 600;
  }

  .status p {
    margin: 0;
  }

  .listening {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }

  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: var(--do);
    animation: pulse 1s var(--ease-out) infinite alternate;
  }

  .hearing {
    color: var(--ink-soft);
  }

  .self {
    display: flex;
    gap: 8px;
  }

  .meta {
    margin: 0;
    color: var(--ink-soft);
    font-weight: 600;
    font-size: 14px;
  }

  @keyframes pulse {
    to {
      opacity: 0.3;
      transform: scale(0.8);
    }
  }
</style>
