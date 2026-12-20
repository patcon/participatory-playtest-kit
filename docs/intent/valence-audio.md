# Intent: valence audio

Talked through on 2026-12-20. The emcee of the valence feature (`packages/features/valence`) can play generative audio that follows the room's mean valence. Two sounds to start: the reaction canvas's [Mood Tones](https://github.com/patcon/polislike-partykit-reaction-canvas) (`plugins/moodTones/component.tsx`, audio only), and the Valence Ambient artifact (`Valence Ambient.html`), with its arousal layer.

## Outcome

- The emcee's tool drawer has an Audio tab, after Phones and Front. It has a Start/Stop button, a volume slider, and a select for the sound: Off, Mood tones or Ambient. A gear before the select opens that sound's options in a dialog, as the Front tool does for traces.
- The mean valence of the phones sending one drives the sound. When no phone has a valence, the sound holds at 0.
- Audio keeps playing when the drawer closes or another tab opens.
- Mood tones options: the preset (sad → happy, angry → happy, tense → serene, eerie → wonder).
- Ambient options: the preset (Melancholic drift, Upbeat pulse), the tonic, "Also move tempo, tone and register", and arousal. Arousal is off, inferred from valence (a rise on each side, 0 to 1), or set by hand.

Left out on purpose: Mood Tones' bars, lit note, manual mood slider, unit mode and audience-sync toggle. Ambient's note wheel, mode ladder, wander, JSON presets, `postMessage` API and hue theming.

## Data shape

```ts
/** What drives a sound. Only valence for now; graph properties join later as optional fields. */
interface AudioSignal {
  valence: number; // −1..+1, the mean, 0 when no phone has one
}

/** One running sound. Built by a voice on Start, fed signals while playing, torn down on Stop. */
interface Sound<O> {
  update(signal: AudioSignal): void;
  configure(options: O): void;
  stop(): void;
}

/** A kind of sound: its options, their defaults, its gear dialog, and how to start it. */
interface Voice<O> {
  label: string;
  schema: z.ZodType<O>;
  defaults: O;
  start(ctx: AudioContext, out: AudioNode, options: O): Sound<O>;
  Options: ComponentType<{ value: O; onChange(value: O): void }>;
}

/** The registry. `AudioChoice` is a union keyed by it, so options only exist with their kind. */
const VOICES = { "mood-tones": moodTones, ambient } satisfies Record<string, Voice<any>>;
type AudioChoice =
  | { kind: "off" }
  | { [K in keyof typeof VOICES]: { kind: K; options: OptionsOf<K> } }[keyof typeof VOICES];

/** Ambient's arousal. A union, so a later source such as "room" (graph-derived) is one more member. */
type ArousalSource =
  | { source: "off" }
  | { source: "infer"; dark: number; bright: number } // 0..1 each
  | { source: "manual"; value: number }; // 0..1
```

## Decisions

- **`@workspace/valence-audio`** (`packages/valence-audio`) holds the voices, the registry and the hook. It depends on React, zod and `@workspace/ui`, never on `room` or `valence`, as `@workspace/valence-traces` doesn't. Another feature can play it by passing its own `AudioSignal`.
- **Each voice splits into a pure score and a Web Audio shell.** The score maps signal and options to what to play: `moodScore(preset, valence)` interpolates waypoints, and `ambientScore(preset, valence, options)` picks the mode stop and evaluates the curves and arousal multipliers. Scores have unit tests. The shell schedules oscillators from the score and stays thin.
- **One hook owns the `AudioContext`.** `useValenceAudio(choice, signal, { playing, volume })` makes the context on the first Start (a user gesture, as browsers require), swaps the sound when the kind changes, calls `configure` when options change, and calls `update` when the signal changes.
- **The hook mounts in `Emcee`, above `EmceeLayout`, not in the Audio tab.** Tool tabs are Radix tabs in a drawer, so a tab's content unmounts when hidden. Audio started inside the tab would stop when the emcee looks at Phones. The tab gets the controls as props.
- **The choice is per emcee device**, in `useSessionState` (`valence:audio:*`), not in room state. Sound plays from the device that pressed Start, and no other screen needs to know. Moving playback to the front later means moving the choice into the feature's state with a `play` action, and the front calling the same hook.
- **Arousal stays an Ambient option.** Mood Tones has no arousal axis. If a later graph property drives arousal, it becomes an optional `AudioSignal.arousal`, and `ArousalSource` gains `{ source: "room" }`.

## Plan

- [ ] **1. Package and scores.** Scaffold `packages/valence-audio`. Port the Mood Tones presets and `interpolateWaypoints` as `moodScore`, and the Ambient presets, `curve`, `stopIdx` and arousal multipliers as `ambientScore`, with tests. **Gate:** `vp check` and `vp test` pass.
- [ ] **2. Voices.** The Web Audio shells for both voices, the registry, and `useValenceAudio`. **Gate:** a scratch page plays each voice with a slider for valence.
- [ ] **3. Audio tab.** In valence: the mean from `phoneSummary`, the hook in `Emcee`, and `AudioTool` with Start/Stop, volume, select, gear and options dialogs. **Gate:** in the valence demo with sims running, both sounds play and follow the mean, and keep playing with the drawer closed. Checked in the browser.
