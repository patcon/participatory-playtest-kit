# valence-audio

Generative audio that follows a valence from −1 to +1. Two sounds: Mood Tones, from the [reaction canvas](https://github.com/patcon/polislike-partykit-reaction-canvas)'s `plugins/moodTones` (its audio only), and Ambient, from the Valence Ambient artifact, with its arousal layer. It knows nothing of the room or the valence feature: the caller passes the signal and the settings.

```sh
vp run @workspace/valence-audio#test
vp run @workspace/valence-audio#typecheck
```

| Import                              | File              | What                                                                                                                                          |
| ----------------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/valence-audio`          | `src/index.ts`    | `useValenceAudio`, `VOICES` (each kind's start and its options' fields), and everything in `./settings`.                                      |
| `@workspace/valence-audio/settings` | `src/settings.ts` | `AudioChoice` and `AudioChoiceSchema`, `KINDS` (each kind's label, schema and defaults), `defaultChoice`, `AudioSignal`, each kind's options. |

- Import `./settings` where React and Web Audio mustn't load, such as a feature's state: it imports neither.
- Each sound is a pure score and a thin Web Audio shell. `src/mood/score.ts`'s `moodScore(preset, valence)` interpolates the preset's waypoints; `src/ambient/score.ts`'s `ambientScore(preset, valence, options)` picks the mode on the preset's ladder and evaluates its curves and the arousal multipliers. The scores have tests; the shells (`sound.ts`) schedule oscillators from them.
- `VOICES` and `KINDS` are mapped over `AudioOptions`, so a new kind is a new entry there, then one in each.
- `useValenceAudio(choice, signal, { playing, volume })` owns one `AudioContext` per mounted hook (`src/player.ts`). It swaps the sound when the kind changes, configures it when the options do, and feeds it each signal. A null valence fades it to silence over a few seconds, and a number fades it back. It returns whether the context is running and `unlock()`, to call from a tap, since browsers start audio only from a user gesture.
- Ambient's arousal is `{ source: "preset" }` by default, "Preset as designed": no arousal layer. `infer` rises from 0 at neutral to `dark` at −1 and `bright` at +1; `manual` holds a value.
- Not ported: Mood Tones' bars, lit note, manual slider, unit mode and audience sync. Ambient's note wheel, mode ladder, wander, JSON presets, `postMessage` API and hue theming.
