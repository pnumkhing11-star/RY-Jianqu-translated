# Jianpu Conversion Engine

## Current status
The first dependency-free conversion engine is implemented in `src/jianpu-engine.js`.
It converts already-recognized pitch events into Jianpu data. It does **not** perform OMR.

## Input format
```js
[
  { pitch: "C4", durationBeats: 0.25, beamGroup: "beam-1" },
  { pitch: "C4", durationBeats: 0.25, beamGroup: "beam-1" },
  { pitch: "F4", durationBeats: 1 }
]
```
The example produces `11 4`: notes in the same beam group are consecutive digits with no extra dots or underlines. Independent groups are separated by spaces.

Other event properties:
- `rest: true` for a rest
- `chordGroup: "chord-1"` groups simultaneous chord tones as `(135)`
- `durationBeats` for rhythmic value
- `sourceX`, `voice`, `tie`, `slur`, `tuplet` and other source metadata are retained on each converted note for later layout

## Key mapping
- Major key: its tonic is Jianpu 1.
- Minor key: use the relative major as Jianpu 1.
- The opening key is passed to the converter. Later key signatures must be resolved into actual pitches upstream, while degree conversion continues using the opening key.
- Accidentals use pitch spelling, e.g. `C#4` -> `#1`, `Eb4` -> `b3` in C major.
- Octave dots are returned as separate metadata. C4 is the provisional reference octave.

## Rhythm
Common binary subdivisions and dotted values are represented as rhythm metadata. Beam-connected groups are compact consecutive numerals and intentionally omit individual rhythm marks. Unsupported complex durations produce warnings rather than guesses.

## Tests
Uses Node.js built-in test runner only: `node --test`. No third-party package is required.

## Cost and privacy
No paid API, external service, runtime dependency, upload, backend, or background process is used by this module. It runs locally when imported by the browser page.
