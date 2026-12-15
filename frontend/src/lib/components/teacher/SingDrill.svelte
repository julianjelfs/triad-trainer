<script lang="ts">
  /**
   * Sing first. The chord and a reference tone sound, and you sing another
   * tone of the chord above or below it. The mic decides; without one, you
   * sing, hear the answer, and say how you did.
   */
  import { accompanimentVoicing, type KeyChord } from '../../harmony';
  import { play } from '../../notes';
  import { judgeSung, LISTEN_MS, type TimedReading, type Verdict } from '../../pitch/judge';
  import { mic, openMic } from '../../pitch/mic';
  import { noteWithOctave } from '../../pitch/yin';
  import {
    FN_NAME,
    makeChordToneQuestion,
    nameOf,
    type ChordToneQuestion,
    type ToneStats
  } from '../../teacher/earQuestions';
  import { teacherLog } from '../../teacher/log.svelte';
  import type { VoiceRange } from '../../teacher/types';
  import { onDestroy, onMount } from 'svelte';

  interface Props {
    chords: KeyChord[];
    focus: string;
    voice: VoiceRange;
    stats: ToneStats;
    limit?: number;
    shouldStop?: () => boolean;
    onFinish: (result: { asked: number; correct: number }) => void;
  }

  let { chords, focus, voice, stats, limit, shouldStop = () => false, onFinish }: Props = $props();

  type Phase = 'starting' | 'prompting' | 'listening' | 'self-check' | 'result';

  let phase = $state<Phase>('starting');
  let question = $state<ChordToneQuestion | null>(null);
  let verdict = $state<Verdict | null>(null);
  let selfOk = $state<boolean | null>(null);
  let hearing = $state<number | null>(null);
  let micOk = $state(true);
  let asked = $state(0);
  let correct = $state(0);
  let done = false;
  let listenTimer: ReturnType<typeof setInterval> | null = null;
  let pending: ReturnType<typeof setTimeout> | null = null;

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
        { notes: [q.ref], after: 1.4, duration: 1.4 }
      ]);
    } catch {
      seconds = 0;
    }
    // Listening starts once the reference has died away, so it is not heard as you.
    later(() => (micOk ? listen(q) : (phase = 'self-check')), Math.max(0, seconds * 1000 - 200));
  }

  function listen(q: ChordToneQuestion) {
    phase = 'listening';
    const readings: TimedReading[] = [];
    const started = performance.now();
    stopListening();
    listenTimer = setInterval(() => {
      const t = performance.now() - started;
      const midi = mic.read();
      hearing = midi;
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
    void teacherLog.record({ type: 'answer', focus, mode: 'sing', key: q.key, ok });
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
    question = makeChordToneQuestion({ chords, range: voice, stats });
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
    <p class="prompt">
      Here is <b>{nameOf(question.chord, question.refFn)}</b>, the {FN_NAME[question.refFn]} of
      {question.chord.name}. Sing the
      <b class="tone {question.targetFn}">{FN_NAME[question.targetFn]} {directionWord}</b>.
    </p>

    <div class="status" aria-live="polite">
      {#if phase === 'prompting'}
        <p>Listen…</p>
      {:else if phase === 'listening'}
        <p class="listening">
          <span class="dot" aria-hidden="true"></span>
          Sing and hold it.
          {#if hearing !== null}<span class="hearing figures">Hearing {noteWithOctave(hearing)}</span>{/if}
        </p>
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
        <p class="verdict">Couldn't hear a steady note. That doesn't count against you.</p>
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

  .prompt {
    margin: 0;
    font-size: clamp(22px, 3vw, 30px);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.015em;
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
