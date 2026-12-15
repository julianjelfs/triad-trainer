<script lang="ts">
  /**
   * The exit test for a focus: the ear drill, the sing drill and a recorded
   * improvisation over the focus's hardest progression. All three must pass
   * for the next focus to open. The take is kept either way, so you can hear
   * how you have come on.
   */
  import { EXIT, lessonFor } from '../../teacher/curriculum';
  import { FN_NAME } from '../../teacher/earQuestions';
  import { EAR_RUNGS, SING_RUNGS } from '../../teacher/ladder';
  import { teacherLog } from '../../teacher/log.svelte';
  import { exitPassed } from '../../teacher/progress';
  import EarDrill from './EarDrill.svelte';
  import ImprovDrill from './ImprovDrill.svelte';
  import SingDrill from './SingDrill.svelte';
  import { onDestroy } from 'svelte';

  let { onClose }: { onClose: () => void } = $props();

  const progress = teacherLog.progress;
  const focus = progress.focus;
  const lesson = lessonFor(focus, Math.max(1, progress.practiceDays), { exit: true });
  const listenStats = { ...progress.listenStats };
  const singStats = { ...progress.singStats };

  type Phase = 'intro' | 'ear' | 'sing' | 'improv' | 'result';
  let phase = $state<Phase>('intro');
  let ear = $state({ asked: 0, correct: 0 });
  let sing = $state({ asked: 0, correct: 0 });
  let ticks = $state<boolean[]>([]);
  let passed = $state(false);

  // The improvisation runs on its own clock here, not a lesson's.
  let improvOver = $state(false);
  let improvTimer: ReturnType<typeof setTimeout> | null = null;

  $effect(() => {
    if (phase === 'improv' && !improvTimer) {
      improvTimer = setTimeout(() => (improvOver = true), EXIT.takeSeconds * 1000 + 4000);
    }
  });

  async function finishImprov(result: { ticks: boolean[]; take: Blob | null }) {
    ticks = result.ticks;
    passed = exitPassed({ ear, sing, ticks });
    const recording = result.take ? crypto.randomUUID() : null;
    // The event goes first: the Pi only takes a recording an exit test names.
    await teacherLog.record({
      type: 'exit',
      focus: focus.id,
      passed,
      ear,
      sing,
      ticks,
      recording
    });
    if (recording && result.take) await teacherLog.keepTake(recording, result.take);
    phase = 'result';
  }

  onDestroy(() => {
    if (improvTimer) clearTimeout(improvTimer);
  });

  let earOk = $derived(ear.asked > 0 && ear.correct / ear.asked >= EXIT.earPass);
  let singOk = $derived(sing.correct >= EXIT.singPass);
  let ticksOk = $derived(ticks.length > 0 && ticks.every(Boolean));
</script>

<header class="bar">
  <span class="step">Exit test · {focus.title}</span>
  {#if phase !== 'result'}
    <button type="button" class="pill" onclick={onClose}>Not now</button>
  {/if}
</header>

{#if phase === 'intro'}
  <section class="intro">
    <h1 class="headline">Time to show it.</h1>
    <p>{focus.goal}</p>
    <ol class="parts">
      <li><b>{EXIT.earQuestions} chord tones by ear.</b> Get {Math.round(EXIT.earPass * 100)}% right.</li>
      <li><b>{EXIT.singQuestions} to sing.</b> All of them in tune. Any octave counts.</li>
      <li>
        <b>{EXIT.takeSeconds / 60} minutes of improvisation</b> over {lesson.chords
          .map((c) => c.name)
          .join(' ')}, recorded. Listen back and be honest.
      </li>
    </ol>
    <button type="button" class="pill solid big" onclick={() => (phase = 'ear')}>Start the test</button>
  </section>
{:else if phase === 'ear'}
  <EarDrill
    chords={lesson.earChords}
    focus={focus.id}
    stats={listenStats}
    rung={EAR_RUNGS[EAR_RUNGS.length - 1]}
    limit={EXIT.earQuestions}
    onFinish={(result) => {
      ear = result;
      phase = 'sing';
    }}
  />
{:else if phase === 'sing'}
  <SingDrill
    chords={lesson.earChords}
    focus={focus.id}
    voice={progress.setup!.voice}
    stats={singStats}
    rung={SING_RUNGS[SING_RUNGS.length - 1]}
    meter={false}
    limit={EXIT.singQuestions}
    onFinish={(result) => {
      sing = result;
      phase = 'improv';
    }}
  />
{:else if phase === 'improv'}
  <ImprovDrill
    lesson={{ ...lesson, constraint: 'Use everything: both directions, every chord tone, land somewhere new.' }}
    keepSeconds={EXIT.takeSeconds}
    over={improvOver}
    onDone={finishImprov}
  />
{:else}
  <section class="intro">
    <h1 class="headline">{passed ? 'Passed.' : 'Not yet.'}</h1>
    <ul class="results">
      <li class:ok={earOk}>Ear: {ear.correct}/{ear.asked}</li>
      <li class:ok={singOk}>Singing: {sing.correct}/{sing.asked}</li>
      <li class:ok={ticksOk}>Improvisation: {ticks.filter(Boolean).length}/{ticks.length} ticked</li>
    </ul>
    <p>
      {#if passed && teacherLog.progress.finished}
        That was the last focus. Lessons carry on in every key from here.
      {:else if passed}
        Next up: {teacherLog.progress.focus.title}.
      {:else}
        Back to lessons on this focus. The test comes round again after another day's practice.
        {#if !singOk}Sing the {FN_NAME.third} and {FN_NAME.fifth} below more than feels necessary.{/if}
      {/if}
    </p>
    <button type="button" class="pill solid" onclick={onClose}>Back to today</button>
  </section>
{/if}

<style>
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 24px;
  }

  .step {
    color: var(--ink-soft);
    font-weight: 600;
  }

  .intro {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 18px;
  }

  .headline {
    margin: 0;
    font-size: clamp(36px, 5vw, 56px);
    font-weight: 700;
    line-height: 0.9;
    letter-spacing: -0.01em;
  }

  .intro p {
    margin: 0;
    max-width: 56ch;
    font-size: 18px;
  }

  .parts {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding-left: 22px;
    font-size: 17px;
  }

  .big {
    min-height: 52px;
    padding: 0 28px;
    font-size: 17px;
  }

  .results {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .results li {
    padding: 10px 16px;
    border-radius: 999px;
    background: var(--sand);
    font-weight: 700;
    text-decoration: line-through;
    text-decoration-color: var(--do);
  }

  .results li.ok {
    background: var(--ink);
    color: var(--paper);
    text-decoration: none;
  }
</style>
