# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One guitarist, the owner. Knows open chords, now learning major and minor triads across the neck on each three-string set. Uses it at home while holding the guitar, so the screen is read at arm's length or further with both hands busy.

## Product Purpose

Teach the player to hear a chord tone, imagine it, find it on the neck above or below where the hand is, and use it in a phrase. Teacher mode (the home screen) plans each day's practice from a fixed curriculum and the time budget the player gave once. The free modes stay as tools: Learn shows every shape of one triad on one string set, Comping plays a progression under that view, Ear is the old All Ears trainer. Success is the player passing each focus's exit test, then playing chord-tone lines over changes without reaching for a scale shape.

## Positioning

A single-chord, whole-neck view coloured by movable-do role (do = root, mi = third, so = fifth, the same names for minor), rather than a chord dictionary or a drill. Comping uses the same view in time with a backing.

## Operating Context

- Mostly a laptop or desktop on a desk or stand; must also work on a phone.
- Viewed from about a metre away while playing. Taps happen between phrases, not mid-phrase.
- Served from a Raspberry Pi on the home wifi at `https://triads.julianjelfs.co.uk`; also over Tailscale away from home.
- Comping fetches piano and guitar samples from the internet the first time.

## Capabilities and Constraints

- Learn mode: pick key (12), quality (major/minor), string set (6-5-4, 5-4-3, 4-3-2, 3-2-1). Fretboard to fret 15 with every shape, note names toggle, three-beat metronome with BPM.
- Comping mode: progression, key, string set, sound (piano/guitar), BPM. One bar of count-in, then the loop. Shows current chord, next chord, progression strip, and loop count.
- Teacher mode: eight focuses in order (major triads in C; minors; dominant 7th; major and minor 7ths; new positions; keys of G and F; diminished and half-diminished; every key). Each day is sing, ear, position and improvisation blocks sized to the budget. A focus ends with an exit test after its minimum days.
- The mic grades sung notes. Improvisation is recorded, listened back and ticked against a checklist. Only exit-test takes reach the Pi.
- Practice is an append-only event log, kept in IndexedDB and synced to SQLite on the Pi. Settings persist the same way. No accounts.
- Stack: Svelte 5 + Vite frontend, FastAPI backend. No CSS framework.
- Note names are spelled by key (Db major, C# minor; Bb in F).

## Evidence on Hand

- Screenshot of learn mode: `docs/learn.png`.
- No users other than the owner, no testimonials, no marketing surface.

## Product Principles

1. The fretboard is the product. Everything else is a control for it.
2. Readable from a metre away. Size and contrast win over density.
3. Colour carries meaning (do, mi, so) and nothing else may compete with it.
4. One chord at a time.
5. The teacher decides. Teacher mode asks for minutes once and never asks what to practise.

## Accessibility & Inclusion

Do/mi/so must stay distinguishable without relying on hue alone where possible (note names inside dots, legend), and keep enough contrast to read at distance.
