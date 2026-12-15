# Teacher mode

The plan this was built from. Invariants and the checks that pin them are in `INVARIANTS.md` at the repo root.

## Problem Statement

I can learn triad shapes until they are motor skills, and I can play them over changes, but none of it feels musical. I can't yet make melodies that make harmonic sense. The specific gap is direction. Given a note, I can hear and find its 3rd, 5th and 7th above, but I struggle to hear or find them below. So my melodies come out as plain runs up or down.

The bigger problem is what to practise. There is a long list of things I believe I need (triads everywhere, intervals, inversions, note names, voice leading, scale degrees, phrasing, improvisation). Faced with that list I fall back on scales and shapes, because they have clear edges. Triad Trainer and All Ears hold most of the raw material, but neither tells me what to do today, for how long, or when to move on.

The goal I am working towards: hear a chord tone, imagine it before I play it, find it on the neck in either direction, and use it in a phrase.

## Solution

A Teacher mode in Triad Trainer, with All Ears merged into it. The app opens on a Today screen with one button, Start. The teacher has already chosen the key, the chords, the string set, the fret window, the exercises and how long each one runs, from my time budget and my results so far. I never pick anything.

A session is a short run of timed blocks that all work on the same material:

1. **Sing first.** The app plays a reference and asks me to sing a chord tone above or below it. The mic checks the pitch and the octave.
2. **Chord tones by ear.** The app plays a chord, then one of its tones above or below a reference. I answer by function (1, 3 or 5). Tones I miss come up more often.
3. **One position.** The fretboard shows the day's chords only inside a small fret window. I sing each tone before I play it and arpeggiate in set orders.
4. **Chord-tone improvisation.** This is the centrepiece and always the longest block. The backing loops the day's progression, the fretboard shows chord tones in the window, and one constraint card sets the day's rule ("start every phrase on the 3rd"). The app records the last minute. I play it back and tick a three-item checklist.

The work is organised into focuses. Each focus widens one thing: F1 is C major on strings 4-3-2, frets 3 to 7. F2 adds the minor chords in C. F3 moves to other string sets. F4 adds the keys of G and F. F5 adds the dominant 7th on V. F6 rotates through all keys. The next focus unlocks only when I have practised a minimum number of days on the current one **and** passed its exit test.

The app asks how long I can practise once, at first launch, along with a voice range check. Start also offers a single "short day" tap for a 10-minute session. Learn, Comping and the All Ears drills stay available, unchanged, in a Free Practice area.

## User Stories

1. As a player, I want the app to open on a Today screen with a single Start button, so that I don't decide anything before practising.
2. As a player, I want to see what today's session covers and how long each block runs before I start, so that I know what I've signed up for.
3. As a new user, I want the app to ask once how many minutes I can practise (10, 20, 30 or 45), so that sessions fit my life.
4. As a new user, I want to sing my lowest and highest comfortable notes once at setup, so that the teacher only asks me to sing notes I can reach.
5. As a player, I want to redo the voice range check from settings, so that the teacher follows my voice as it changes.
6. As a player, I want to change my daily budget from settings, so that a change in routine doesn't mean starting over.
7. As a player on a busy day, I want one "short day" tap that gives me a 10-minute session, so that I still practise without bargaining with myself.
8. As a player, I want each block to start, count down and move on to the next by itself, so that I keep my hands on the guitar.
9. As a player, I want to pause and resume a session, so that an interruption doesn't throw the session away.
10. As a player, I want to be able to end a session early and have the completed blocks still count, so that partial practice isn't wasted.
11. As a singer, I want the app to play a reference note and ask me to sing a named chord tone above or below it, so that I train hearing in both directions.
12. As a singer, I want the mic to tell me whether I sang the right pitch in the right octave, so that I can't fool myself.
13. As a singer, I want to hear the correct note after each attempt, so that I can correct my ear straight away.
14. As a singer, I want an attempt to count only once I've held the pitch briefly, so that sliding through the note doesn't pass.
15. As a singer, I want the app to say when it can't hear me (too quiet, too noisy), so that a mic problem isn't marked as a wrong answer.
16. As a listener, I want to hear a chord followed by one of its tones above or below a reference and answer 1, 3 or 5, so that I learn tones by function rather than interval name.
17. As a listener, I want the tones and directions I miss to come up more often, so that time goes where I'm weak.
18. As a listener, I want the ear block's questions to use only the current focus's chords, so that what I hear matches what I'm playing.
19. As a listener, I want to replay a question before answering, so that a missed moment isn't a wrong answer.
20. As a player, I want the position block to show the day's chords only inside the focus's fret window, so that I learn one area well and not the whole neck at once.
21. As a player, I want the position block to prompt me to sing each tone before playing it, so that my ear leads my hand.
22. As a player, I want the position block to give me the arpeggio orders to play (for example C E G, E C G, G E C, C G E, E G C), so that I break the habit of always running up.
23. As an improviser, I want a backing that loops the day's progression with chord tones shown in the window, so that I can make phrases without hunting.
24. As an improviser, I want one constraint card per session, rotating through the set, so that each day's improvisation has a clear rule.
25. As an improviser, I want the progression to grow within a focus (a one-chord vamp, then two chords, then four), so that the difficulty rises gradually.
26. As an improviser, I want the app to record the last minute of my improvisation, so that I can hear what I played and not what I thought I played.
27. As an improviser, I want to play the recording back and tick three items (moved both directions, ended on different tones, kept the day's constraint), so that the teacher knows how improvisation is going.
28. As an improviser, I want daily recordings deleted once I've done the checklist, so that nothing piles up.
29. As a player, I want the backing kept out of the recording (headphones, or a reminder to use them), so that I can hear myself on playback.
30. As a learner, I want an exit test to be offered once I've done the focus's minimum number of practice days, so that I don't test before the material has settled.
31. As a learner, I want the exit test to combine the ear drill score, a mic-graded sing test and a recorded improvisation with its checklist, so that passing means I can actually do the thing.
32. As a learner, I want a failed exit test to tell me which part failed and send me back to normal sessions on that focus, so that a fail isn't a dead end.
33. As a learner, I want the next focus to unlock only after I pass, so that I can't skip ahead out of boredom.
34. As a learner, I want exit-test recordings kept and listed by focus, so that I can hear how I've progressed over months.
35. As a learner, I want the Today screen to show which focus I'm on and how many days I've practised on it, so that I can see I'm moving.
36. As a learner, I want sessions after a long gap to start with a review, so that I'm not dropped into material I've forgotten.
37. As a player, I want the curriculum to follow the order minor chords, then position, then keys, then 7ths, so that my ear never has to move faster than my hands.
38. As a player, I want Learn, Comping and the All Ears drills to stay reachable in Free Practice, so that I can still use the reference tools outside lessons.
39. As a player, I want the All Ears interval and triad drills inside Triad Trainer with their history weighting, so that one app holds everything.
40. As a player, I want sessions and progress to work with no network, so that practice never waits on the Pi.
41. As a player, I want progress made offline to reach the Pi when it's back in reach, so that my laptop and my phone agree.
42. As a player, I want sending the same progress to the Pi twice to change nothing, so that flaky wifi can't double-count a session.
43. As a player, I want to install the app and open it offline, as I can today, so that the merge doesn't take that away.
44. As a future second user, I want my setup (budget, voice range) asked for at first launch, not hard-coded, so that the app can later serve someone other than the owner.

## Implementation Decisions

- **Merge direction.** All Ears' domain logic (question generation, history weighting, stats) moves into Triad Trainer's frontend as a pure module. Its audio engine does not come across. Triad Trainer's existing sampled-instrument loader serves both. Once the merge ships, the All Ears repo is archived and its site redirects to Triad Trainer.
- **Product principle change.** Triad Trainer's PRODUCT.md drops "No scoring, logging or drills" for Teacher mode. Learn and Comping keep it.
- **Curriculum module (pure).** Focuses are data. Each focus has a key, a chord set, a string set, a fret window, a schedule mapping practice-day ranges to progressions, an ear question pool, a minimum practice-day count and exit criteria. The module answers which focus is current and whether the exit test may be offered or passed. No UI, no I/O.
- **Session planner (pure).** `planSession(focus, practiceDay, minutes)` returns ordered blocks with durations and parameters (the day's progression, constraint card, arpeggio orders). Improvisation always gets the largest share. On short budgets, blocks are dropped in a fixed order (position first, then sing) and improvisation is never dropped. The constraint card rotates by practice day.
- **Ear question module (pure).** A question is a chord, a reference tone and a target chord tone, above or below the reference. The answer is the target's function. The reference and target are chosen so that, for sing questions, the target lies inside the stored voice range. All Ears' weighting formula carries over, keyed by function and direction.
- **Pitch module.** A YIN-style detector turns mic frames into pitch and confidence readings. A separate pure judge decides pass or fail from a stream of readings: the pitch must be held for a minimum time, within ±50 cents of the target, in the target's octave. A low-confidence stream gives "couldn't hear", not "wrong".
- **Voice range.** Stored as a lowest and highest MIDI note and captured with the same detector at onboarding.
- **Progress log.** Append-only events (attempt, block completed, session completed, exit test result, setup changed), each with a client-made unique id, stored on the device first. Teacher state (current focus, practice-day count, ear stats) is derived from the log, not stored separately. Sync pushes unsent events to the Pi and pulls any it hasn't seen. The Pi stores events keyed by id, so a repeated push is a no-op. This follows the existing offline-first settings pattern.
- **Backend.** New endpoints to push and pull events, and to upload and list exit-test recordings. SQLite tables for events and recording metadata. Audio files are stored on disk on the Pi and included in the existing backup timer.
- **Recording.** Records from the mic only, not from the Web Audio graph, so the backing is not captured on purpose. Headphones are recommended in the improv block. The last 60 seconds are kept in memory. Daily takes are discarded after the checklist. Exit-test takes upload.
- **Fretboard.** Gains an optional fret window, and shapes outside it are hidden. Comper is reused unchanged for the improvisation backing.
- **Navigation.** The top-level mode becomes Today / Free Practice. Free Practice holds Learn, Comping and Ear.
- **Users.** v1 has one user and no accounts. Setup data lives in the progress log so that profiles can be added later.
- **Slice order.** The first slice is a Today screen that runs F1 as timed blocks using the existing Learn and Comping views and a self-graded ear block, so I can practise with it within a day or two. The mic, recording, exit tests, sync and later focuses follow as their own slices.

## Invariants

1. A planned session's block durations add up to the requested minutes, and improvisation is always the longest block.
2. A focus is never unlocked unless both its minimum practice days are met and its exit test is recorded as passed.
3. Every ear question's target pitch class is the chord tone named by its answer, and the target lies on the stated side (above or below) of the reference.
4. Every sing question's target lies inside the stored voice range.
5. The sung-note judge fails a pitch held more than 50 cents off target or in the wrong octave, and reports "couldn't hear" rather than "wrong" when confidence is low.
6. Every shape the fretboard shows for a focus with a fret window lies entirely inside that window.
7. Pushing the same progress event to the Pi more than once stores it once.
8. Events recorded while offline survive a reload and reach the Pi on the next successful sync.
9. Only exit-test recordings are ever uploaded. Daily takes never leave the device.
10. Ported All Ears weighting holds: fewer than four attempts weighs 1.4, otherwise `1 + 2.6 * (1 - accuracy)^1.2`, and a pick always comes from the given pool.
11. The built app still links its manifest and registers its service worker, so it installs and opens offline.

## Testing Decisions

- Tests cover behaviour through each module's public interface, not internals. They should break only when the behaviour breaks.
- **Tested:** curriculum and planner (invariants 1, 2), ear questions (3, 4, 10), pitch judge on synthetic reading streams and the detector on generated sine buffers (5), the fretboard window (6), progress log and backend sync (7, 8, 9), and a build check (11).
- **Not tested:** Svelte screens, audio scheduling, mic capture, recording playback. Those get checked by using the app.
- Prior art: Triad Trainer's vitest suites for `music`, `harmony` and the comper with a fake clock, its pytest API tests, and All Ears' `INVARIANTS.md` with tests named after each invariant.

## Out of Scope

- The imitation block (learning phrases from real music). It needs a phrase library.
- Mic grading of played guitar notes and of improvisation (chord-tone adherence).
- Accounts, profiles and users outside the household.
- Focuses beyond F6, extended chords beyond the dominant 7th, scales and modes.
- Keeping daily recordings.

## Further Notes

- The source of the goals and exercises is a ChatGPT conversation about bridging rote triad knowledge and musicality. Its central advice: make restricted chord-tone improvisation the centrepiece, and train chord tones above and below a reference by singing before playing.
- The All Ears samples (MusyngKite soundfont) still need a licence check before anyone else uses this. Triad Trainer's smplr samples carry the same caveat.
- I am the only user for now. "Useful to other people" shapes the onboarding and nothing else in v1.
