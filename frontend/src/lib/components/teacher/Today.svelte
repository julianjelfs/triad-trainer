<script lang="ts">
  /**
   * Teacher mode's home. One button. The teacher has already chosen what
   * today holds; the screen says what that is and lets you start.
   */
  import { takeUrl } from '../../api';
  import { focusById, FOCUSES, lessonFor } from '../../teacher/curriculum';
  import { teacherLog } from '../../teacher/log.svelte';
  import { BLOCK_TITLES, planSession } from '../../teacher/planner';
  import { todaysDay } from '../../teacher/progress';
  import { EAR_RUNGS, SING_RUNGS } from '../../teacher/ladder';
  import { SessionRunner } from '../../teacher/session.svelte';
  import { BUDGETS, SHORT_DAY_MINUTES } from '../../teacher/types';
  import { noteWithOctave } from '../../pitch/yin';
  import { chosenInstrument } from '../../notes';
  import { trainer } from '../../state/trainer.svelte';
  import { tonicName } from '../../harmony';
  import { STRING_SETS } from '../../music';
  import SettingsPanel from '../SettingsPanel.svelte';
  import ToggleGroup from '../ToggleGroup.svelte';
  import ExitTest from './ExitTest.svelte';
  import LessonView from './LessonView.svelte';
  import Setup from './Setup.svelte';

  let runner = $state<SessionRunner | null>(null);
  let testing = $state(false);
  let checkingVoice = $state(false);

  let progress = $derived(teacherLog.progress);
  let setup = $derived(progress.setup);
  let day = $derived(todaysDay(progress));
  let lesson = $derived(lessonFor(progress.focus, day, { review: progress.review }));
  let blocks = $derived(setup ? planSession(setup.minutes) : []);

  function start(minutes: number) {
    teacherLog.refreshDay();
    runner = new SessionRunner(lesson, planSession(minutes), teacherLog);
  }

  function close() {
    runner = null;
    testing = false;
    teacherLog.refreshDay();
  }

  function setMinutes(minutes: (typeof BUDGETS)[number]) {
    if (!setup || minutes === setup.minutes) return;
    void teacherLog.record({ type: 'setup', minutes, voice: setup.voice });
  }

  function minutesLabel(seconds: number) {
    return `${Math.round(seconds / 60)} min`;
  }
</script>

{#if !teacherLog.loaded}
  <p class="status">Loading…</p>
{:else if !setup}
  <Setup onDone={() => {}} />
{:else if checkingVoice}
  <Setup current={setup} onDone={() => (checkingVoice = false)} />
{:else if runner}
  <LessonView {runner} onClose={close} />
{:else if testing}
  <ExitTest onClose={close} />
{:else}
  <section class="today">
    <p class="kicker">
      Focus {progress.focusIndex + 1} of {FOCUSES.length} ·
      {#if progress.finished}
        all passed
      {:else}
        day {day}{day <= progress.focus.minDays ? ` of ${progress.focus.minDays}` : ''}
      {/if}
    </p>
    <h1 class="headline">{progress.focus.title}</h1>
    <p class="goal">{progress.focus.goal}</p>
    {#if !progress.finished}
      <p class="ladders">
        Singing: step {progress.climbs.sing.rung + 1} of {SING_RUNGS.length}, {SING_RUNGS[progress.climbs.sing.rung].goal.toLowerCase()}
        <br />
        Ear: step {progress.climbs.listen.rung + 1} of {EAR_RUNGS.length}, {EAR_RUNGS[progress.climbs.listen.rung].goal.toLowerCase()}
        <br />
        The exit test comes once you've done the days and reached the top of both.
      </p>
    {/if}

    {#if progress.exitDue}
      <div class="plan exit">
        <p>
          You've done the days. Today is the exit test: ear, singing, and two recorded minutes of
          improvisation.
        </p>
      </div>
      <div class="go">
        <button type="button" class="pill solid big" onclick={() => (testing = true)}>
          Take the exit test
        </button>
        <button type="button" class="pill" onclick={() => start(setup.minutes)}>
          A normal lesson instead
        </button>
      </div>
    {:else}
      <div class="plan">
        <p class="today-is">
          {#if progress.practisedToday}You've practised today. Here's more if you want it.{/if}
          {#if lesson.review}You've been away, so today eases off a step.{/if}
          {tonicName(lesson.tonic, 'major')} major on strings {STRING_SETS[lesson.stringSet].label.replace('Strings ', '')},
          frets {lesson.window[0]}–{lesson.window[1]}. Backing: {lesson.chords.map((c) => c.name).join(' ')}.
        </p>
        <ol class="blocks">
          {#each blocks as block (block.kind)}
            <li>
              <span>{BLOCK_TITLES[block.kind]}</span>
              <span class="figures">{minutesLabel(block.seconds)}</span>
            </li>
          {/each}
        </ol>
        <p class="rule">Today's rule: {lesson.constraint}</p>
      </div>
      <div class="go">
        <button type="button" class="pill solid big" onclick={() => start(setup.minutes)}>
          Start · {setup.minutes} min
        </button>
        {#if setup.minutes > SHORT_DAY_MINUTES}
          <button type="button" class="pill" onclick={() => start(SHORT_DAY_MINUTES)}>
            Short day · {SHORT_DAY_MINUTES} min
          </button>
        {/if}
      </div>
    {/if}

    {#if progress.takes.length}
      <section class="takes" aria-label="Exit test recordings">
        <h2>Your exit tests</h2>
        <ul>
          {#each [...progress.takes].reverse() as take (take.recording)}
            {@const local = teacherLog.localTake(take.recording)}
            <li>
              <span class="take-name">
                {focusById(take.focus)?.title ?? take.focus} · {take.day} · {take.passed ? 'passed' : 'not yet'}
              </span>
              <!-- svelte-ignore a11y_media_has_caption -->
              <audio
                controls
                preload="none"
                src={local ? URL.createObjectURL(local) : takeUrl(take.recording)}
              ></audio>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if teacherLog.offline}
      <p class="notice" role="status">
        Can't reach the Pi. Practice is kept on this device and goes across when it's back.
      </p>
    {/if}

    <SettingsPanel
      summary={`${setup.minutes} min a day · ${chosenInstrument()} · voice ${noteWithOctave(setup.voice.low)}–${noteWithOctave(setup.voice.high)}`}
    >
      <ToggleGroup
        title="Minutes a day"
        options={BUDGETS.map((m) => ({ value: m, label: `${m}` }))}
        selected={[setup.minutes]}
        onToggle={setMinutes}
      />
      <ToggleGroup
        title="Sound"
        options={[
          { value: 'piano', label: 'Piano' },
          { value: 'guitar', label: 'Guitar' }
        ]}
        selected={[chosenInstrument()]}
        onToggle={(comp_instrument) => trainer.set({ comp_instrument })}
      />
      <div class="voice">
        <span>Voice range {noteWithOctave(setup.voice.low)}–{noteWithOctave(setup.voice.high)}</span>
        <button type="button" class="pill" onclick={() => (checkingVoice = true)}>Check it again</button>
      </div>
    </SettingsPanel>
  </section>
{/if}

<style>
  .status {
    color: var(--ink-soft);
  }

  .today {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .kicker {
    margin: 0;
    color: var(--ink-soft);
    font-weight: 600;
  }

  .headline {
    margin: 0;
    font-size: clamp(34px, 4.5vw, 52px);
    font-weight: 700;
    line-height: 0.9;
    letter-spacing: -0.01em;
  }

  .ladders {
    margin: 0;
    font-size: 15px;
    line-height: 1.5;
    color: var(--ink-soft);
  }

  .goal {
    margin: 0;
    max-width: 58ch;
    font-size: 18px;
  }

  .plan {
    display: flex;
    flex-direction: column;
    gap: 14px;
    margin-top: 8px;
    padding: 18px 22px;
    border-radius: var(--radius-card);
    background: var(--card);
    box-shadow: 0 1px 2px color-mix(in srgb, var(--ink) 8%, transparent);
  }

  .plan p {
    margin: 0;
  }

  .plan.exit p {
    font-size: 18px;
    font-weight: 600;
  }

  .today-is {
    color: var(--ink-soft);
    font-weight: 600;
  }

  .blocks {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .blocks li {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 10px 16px;
    border-radius: 12px;
    background: var(--sand);
    font-weight: 600;
  }

  .rule {
    font-weight: 600;
  }

  .go {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 4px;
  }

  .big {
    min-height: 56px;
    padding: 0 32px;
    font-size: 18px;
  }

  .takes h2 {
    margin: 12px 0 8px;
    font-size: 18px;
    font-weight: 700;
  }

  .takes ul {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .takes li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }

  .take-name {
    font-weight: 600;
  }

  .notice {
    margin: 0;
    padding: 12px 16px;
    border-radius: 12px;
    background: var(--sand);
    color: var(--ink-soft);
    font-size: 14px;
  }

  .voice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    font-weight: 600;
  }
</style>
