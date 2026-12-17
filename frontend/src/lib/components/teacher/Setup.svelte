<script lang="ts">
  /**
   * The only questions the teacher asks: how long you have, and where your
   * voice sits. Both can be changed later from Today's settings.
   */
  import { steadiestNote, type TimedReading } from '../../pitch/judge';
  import { closeMic, mic, openMic } from '../../pitch/mic';
  import { noteWithOctave } from '../../pitch/yin';
  import { teacherLog } from '../../teacher/log.svelte';
  import { BUDGETS, type Budget, type VoiceRange } from '../../teacher/types';
  import { onDestroy, untrack } from 'svelte';

  interface Props {
    /** Already set up: only the voice range is being checked again. */
    current?: { minutes: Budget; voice: VoiceRange } | null;
    onDone: () => void;
  }

  let { current = null, onDone }: Props = $props();

  /** At least an octave, so every chord tone fits above or below something. */
  const MIN_SPAN = 12;
  const LISTEN_MS = 4000;
  const PRESETS: { label: string; voice: VoiceRange }[] = [
    { label: 'Lower voice', voice: { low: 43, high: 64 } },
    { label: 'Higher voice', voice: { low: 55, high: 76 } }
  ];

  // Read once: the form starts from what was set up and goes its own way.
  const initial = untrack(() => current);
  let step = $state<'time' | 'voice'>(initial ? 'voice' : 'time');
  let minutes = $state<Budget>(initial?.minutes ?? 30);
  let low = $state<number | null>(null);
  let high = $state<number | null>(null);
  let listening = $state<'low' | 'high' | null>(null);
  let hearing = $state<number | null>(null);
  let problem = $state('');
  let timer: ReturnType<typeof setInterval> | null = null;

  const micHolder = {};

  async function capture(which: 'low' | 'high') {
    problem = '';
    if (!(await openMic(micHolder))) {
      problem = "The microphone isn't available. Pick the nearest voice below instead.";
      return;
    }
    listening = which;
    const readings: TimedReading[] = [];
    const started = performance.now();
    timer = setInterval(() => {
      const t = performance.now() - started;
      hearing = mic.read();
      readings.push({ t, midi: hearing });
      if (t >= LISTEN_MS) {
        stop();
        const note = steadiestNote(readings);
        if (note === null) {
          problem = "Couldn't hear a steady note. Try again, a little louder.";
          return;
        }
        if (which === 'low') low = Math.round(note);
        else high = Math.round(note);
      }
    }, 40);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    closeMic(micHolder);
    listening = null;
    hearing = null;
  }

  let spanOk = $derived(low !== null && high !== null && high - low >= MIN_SPAN);

  async function save(voice: VoiceRange) {
    await teacherLog.record({ type: 'setup', minutes, voice });
    onDone();
  }

  onDestroy(stop);
</script>

<section class="setup">
  {#if step === 'time'}
    <h1 class="headline">How long can you practise most days?</h1>
    <p class="lede">
      Pick what you can actually keep up. The teacher plans every session to fit, and on a busy
      day there's a ten-minute version.
    </p>
    <div class="choices" role="radiogroup" aria-label="Minutes a day">
      {#each BUDGETS as option (option)}
        <button
          type="button"
          role="radio"
          class="choice"
          aria-checked={minutes === option}
          class:on={minutes === option}
          onclick={() => (minutes = option)}
        >
          <span class="figures">{option}</span> min
        </button>
      {/each}
    </div>
    <button type="button" class="pill solid big" onclick={() => (step = 'voice')}>Next</button>
  {:else}
    <h1 class="headline">Where does your voice sit?</h1>
    <p class="lede">
      You'll sing chord tones above and below a note, so the teacher needs to know what you can
      reach. Comfortable notes, not heroic ones. Hold each for a few seconds.
    </p>

    <div class="range">
      {#each [['low', 'Lowest comfortable note', low], ['high', 'Highest comfortable note', high]] as [which, label, value] (which)}
        <div class="row">
          <span class="label">{label}</span>
          <span class="value figures">{value !== null ? noteWithOctave(value as number) : '–'}</span>
          <button
            type="button"
            class="pill"
            class:solid={listening === which}
            disabled={listening !== null}
            onclick={() => capture(which as 'low' | 'high')}
          >
            {#if listening === which}
              Listening{hearing !== null ? ` · ${noteWithOctave(hearing)}` : '…'}
            {:else}
              {value !== null ? 'Again' : 'Sing it'}
            {/if}
          </button>
        </div>
      {/each}
    </div>

    {#if low !== null && high !== null && !spanOk}
      <p class="problem">That's less than an octave apart. Try reaching a little further each way.</p>
    {/if}
    {#if problem}<p class="problem">{problem}</p>{/if}

    <div class="actions">
      <button
        type="button"
        class="pill solid big"
        disabled={!spanOk}
        onclick={() => save({ low: low!, high: high! })}
      >
        {current ? 'Save' : 'Start learning'}
      </button>
      <span class="or">or</span>
      {#each PRESETS as preset (preset.label)}
        <button type="button" class="pill" onclick={() => save(preset.voice)}>{preset.label}</button>
      {/each}
      {#if current}
        <button type="button" class="pill" onclick={onDone}>Cancel</button>
      {/if}
    </div>
  {/if}
</section>

<style>
  .setup {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 20px;
    max-width: 640px;
  }

  .headline {
    margin: 0;
    font-size: clamp(36px, 5vw, 56px);
    font-weight: 700;
    line-height: 0.95;
    letter-spacing: -0.01em;
  }

  .lede {
    margin: 0;
    font-size: 18px;
    color: var(--ink-soft);
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
  }

  .choice {
    min-width: 96px;
    min-height: 64px;
    border: 0;
    border-radius: var(--radius-tile);
    background: var(--sand);
    font-size: 18px;
    font-weight: 600;
    cursor: pointer;
  }

  .choice span {
    font-size: 28px;
    font-weight: 700;
  }

  .choice.on {
    background: var(--ink);
    color: var(--paper);
  }

  .big {
    min-height: 52px;
    padding: 0 28px;
    font-size: 17px;
  }

  .range {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
  }

  .row {
    display: grid;
    grid-template-columns: 1fr auto auto;
    align-items: center;
    gap: 16px;
    padding: 12px 16px;
    border-radius: var(--radius-card);
    background: var(--card);
  }

  .label {
    font-weight: 600;
  }

  .value {
    font-size: 24px;
    font-weight: 700;
  }

  .problem {
    margin: 0;
    font-weight: 600;
    color: var(--do);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .or {
    color: var(--ink-soft);
  }
</style>
