# Invariants

What teacher mode must keep true, and the check that fails if it breaks. The plan behind them is in [docs/teacher-mode.md](docs/teacher-mode.md).

| # | Invariant | Pinned by |
|---|---|---|
| 1 | A planned session's blocks add up to the requested minutes, and improvisation is always the longest block. | `frontend/src/lib/teacher/teacher.test.ts` "I1" |
| 2 | A focus never unlocks unless its minimum practice days are met and a passing exit test is recorded with scores that really pass. | `teacher.test.ts` "I2" (four cases) |
| 3 | Every ear question plays the chord it names, then the chord tone its answer names, in the band (above, below, or an octave up) it states. Every sing question's target is the tone it names, on the side it states. | `teacher.test.ts` "I3" (both) |
| 4 | Every sing question's reference and target lie inside the stored voice range. | `teacher.test.ts` "I4" |
| 5 | The sung-note judge passes the right note in any octave, including a real voice with vibrato, dropouts and octave slips; fails a wrong note (more than 50 cents off) only once it is held; and never counts silence as an answer, however long it lasts. | `frontend/src/lib/pitch/pitch.test.ts` "I5" |
| 6 | Every chord in every lesson with a fret window has a whole shape inside that window, and the window is never wider than a hand (five frets). | `teacher.test.ts` "I6" |
| 7 | Pushing the same event to the Pi more than once stores it once. | `log.svelte.test.ts` "I7"; `backend/tests/test_teacher.py` I7 |
| 8 | Events recorded offline survive a reload and reach the Pi on the next sync, including events built from component state. | `frontend/src/lib/teacher/log.svelte.test.ts` "I8" (two cases) |
| 9 | Only exit-test recordings reach the Pi. It refuses a take no stored exit event names. | `backend/tests/test_teacher.py` I9 (two cases) |
| 10 | The ported All Ears weighting holds: under four attempts weighs 1.4, otherwise `1 + 2.6 * (1 - accuracy)^1.2`, and a pick always comes from the given pool. | `frontend/src/lib/ear/questions.test.ts` "I5" to "I7" |
| 11 | The built app links its manifest and registers its service worker, so it installs and opens offline. | `frontend/scripts/check-build.mjs`, run by `npm run build` |
| 12 | A drill starts on the easiest step (sing a note back; hear the 3rd or 5th above a chord), only asks questions its step allows and offers its answer as a button, and the exit test waits until both ladders reach the top as well as the days. | `teacher.test.ts` "I12" and the ladder tests beside it |
| 13 | The sing prompt plays only the reference before you sing, never the note you are asked to sing (except on the echo step, where they are the same note). | `teacher.test.ts` "I13" |
| 14 | Skipping a block during a lesson records nothing for it unless it had already run a minute, so a skipped part never makes a practice day. | `session.svelte.test.ts` "I14" |
| 15 | The mic is off whenever no drill is using it, including when permission arrives after the drill has gone. | `frontend/src/lib/pitch/mic.test.ts` "I15" (two cases) |

The All Ears tests under `frontend/src/lib/ear/` keep their own numbering (I1 to I22) from that repo. Its I23 (the instrument is not part of what is tested) went when the sound became one shared setting outside the ear config.
