# Tonal

It started as Triad Trainer. The repo, the `triad-trainer` command, the service
on the Pi and the web address keep the old name.

![A major on strings 5-4-3: do, mi and so tiles beside the chord name, and three shapes up the neck with roots in red, thirds in marigold and fifths in blue](docs/learn.png)

Guitar triad trainer with a teacher. **Today** plans the day's practice and
walks you through it. **Free practice** holds the reference tools: every shape
of a triad on the neck, comping over a progression, and an ear trainer.

## Today

The first time, it asks how many minutes a day you have and checks your
singing range. After that it makes every choice. Each day is up to four
blocks, timed to your budget:

- **Sing chord tones.** It plays one note, a chord tone, and tells you which other
  tone to sing. It never plays the answer first, only after. Nothing is
  timed: hum your way to it and replay the note as often as you like, and the
  mic ignores you until you press **Ready to sing** (or Enter). Then hold your
  answer for 400 ms within half a semitone, in any octave. A wrong note held
  for a second and a half is a miss. Silence never is. **Don't know** plays
  the answer and counts as a miss. The judge smooths out vibrato and the odd
  dropped frame. No mic means you mark yourself.
- **Chord tones by ear.** A chord, then one note. Name which tone of the
  chord it is. An E below a C chord is still the 3rd, so the drill asks for
  the tone, not the interval. (Naming the interval, "a minor 6th down", is
  the Free practice Ear tab.) What you miss most comes up more often.
- **One position.** Today's chords inside a five-fret window, every chord
  tone on all six strings, with arpeggio orders to sing and play.
- **Chord-tone improvisation.** Backing plays, one rule for the day ("start
  every phrase on the 3rd"), the mic records the last minute. Then you listen
  back and tick what you heard.

Singing and ear work climb a ladder. Singing starts with echoing a note
back, then root up to the 3rd or 5th, then from any tone home to the root, and works up to any tone in either
direction. The ear drill starts with a note above the chord that is the 3rd
or the 5th, then adds the root, then puts the note below the chord, and
ends with notes anywhere across two octaves. Seven right out of the last eight moves you
up a step; three or fewer moves you back one. In singing, three misses in
a row also moves you back. Today shows where both ladders
stand. While you sing, a tuner shows the note it hears and how far you are
from the target.

**Short day** gives ten minutes: sing, ear and a shorter improvisation.
**Skip** in a lesson moves on to the next part, for when you can't sing
where you are, say. A skipped part only counts if it had run a minute. **Pause** stops the sound too, backing and recording included,
and a sing question is asked again when you carry on. The piano or guitar
choice in settings is one setting for every exercise, teacher and free
practice alike.

The curriculum has eight focuses: triads in C above and below, the minor
chords, the dominant 7th, major and minor 7ths, new positions, the keys of G
and F, diminished and half-diminished chords, then every key. Each has
a minimum number of practice days. After those, the next session is its exit
test: 30 ear questions at 85% or better, 5 sung notes all right, and two
recorded minutes with every box ticked. The test only comes due once you've done the days and reached the top of
both ladders. Pass and the next focus opens. Fail
and it comes back after another day of practice. Come back after four days
away and it eases off a stage.

Exit-test takes go to the Pi and are listed on the Today screen, so you can
hear how you've come on. Daily takes stay on the device and are thrown away.

Practice is a log of events kept in the browser and sent to the Pi, so the
laptop and phone agree. It works offline and catches up on the next sync.
`INVARIANTS.md` lists what must stay true and the test that checks each.

## Learn

Pick a key, a quality and a string set, and it shows every shape of that
triad on the neck at once, from the nut to the fifteenth fret.

Each dot is coloured by its job in the chord: red is do (the root), marigold
is mi (the third) and blue is so (the fifth). The three tiles at the top give
that chord's notes for each. Minor chords use the same three names, so a minor
triad looks like its major one with the marigold dot a fret lower. The dot
itself shows the note name. Set Dots to Blank under Settings to hide the names
when you want to test yourself.

A sand-coloured band ties each shape's three notes together. Inversions repeat
an octave up, so most string sets show three to five shapes. On a phone the
neck stands upright, nut at the top and low E on the left, like a chord chart.

The bottom bar holds a metronome, three clicks to a bar. Each click lights do,
mi and so in turn and lifts the matching tile. It does not change the picture.
Play through the shapes at whatever pace suits.

## Comping

Under Free practice, switch to **Comping**, then pick a progression, a key, a string set
and a sound. Press Start and you get one bar of clicks, then the progression on
piano or guitar, round and round. Bass on one and three, chord on two and four,
all of it below middle C so it sits under what you play.

The fretboard shows every shape of the chord that is sounding, coloured the
same way as in learning mode, with the same three tiles above it. Pick
whichever shape is nearest your hand. The row of chord names above the neck
shows what is coming.

The sounds are real samples, fetched the first time you press Start, so that
first time needs an internet connection. After that they are kept on the
device.

## Ear

Under Free practice, **Ear** is the All Ears interval and triad trainer,
moved in whole. Its settings and history stay in the browser.

## Running it

Once, to install:

```sh
cd backend  && uv sync
cd frontend && npm install
```

Then, to run:

```sh
./scripts/dev.sh
```

Open <http://localhost:5173>. Ctrl-C stops both halves.

## Where it runs

It lives on the house Raspberry Pi, not on a laptop, at
`https://triads.julianjelfs.co.uk`. Anyone on the home wifi can open it with
nothing installed. One systemd unit runs uvicorn on loopback; Caddy in front of it
holds the certificate and is the only thing listening on the network.

Drive it from the laptop with `triad-trainer`, which works over SSH:

```sh
triad-trainer            # open it
triad-trainer status     # app, Caddy, backups, temperature
triad-trainer rebuild    # after changing code
triad-trainer logs
triad-trainer backup     # snapshot now and pull it here
```

`triad-trainer rebuild` pulls the code on the Pi and syncs dependencies there,
builds the frontend **here**, and copies the result across. The Pi never runs
Vite, which is what keeps a 2GB board comfortable.

Away from the house the same address works for any device on the tailnet. The
name points at the Pi's home address, 192.168.68.69, and the Pi advertises that
one address as a Tailscale subnet route, so a tailnet device with subnet routes
on (the default on macOS, iOS, Android and Windows) reaches it through the
tunnel. The older tailnet address, `https://pi.tail50bfbf.ts.net:8443`, still
works too.

Off the wifi and off the tailnet, the app still opens. A service worker keeps
the whole app on the device, settings are kept in the browser and sent to the
Pi the next time it answers, and comping keeps any samples it has already
played. Comping needs a connection the first time each sound is used.

To set a Pi up from scratch, or to put the units back after changing them, run
`./deploy/install-pi.sh` on the Pi. It is safe to re-run and never touches the
database. Caddy is configured from the recipe-for-disaster repo, because one
Caddyfile serves both apps.

Your settings live in `backend/triads.db` **on the Pi**. It is backed up there
nightly, keeping 14, and pulled to `~/Backups/triad-trainer` on the laptop,
keeping 30. Teacher-mode events live in the same file. Exit-test takes live
in `backend/recordings/` (or `TRIADS_RECORDINGS_DIR`) and the nightly backup
copies new ones across. The practice log from the old drill is still in the
database, untouched. Nothing reads it any more.
