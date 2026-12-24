# Intent: valence audio

Talked through on 2026-12-20. The valence feature (`packages/features/valence`) can play generative audio that follows the room's mean valence, from the front by default, as the emcee sets it, in the valence app and its demo. Two sounds to start: the reaction canvas's [Mood Tones](https://github.com/patcon/polislike-partykit-reaction-canvas) (`plugins/moodTones/component.tsx`, audio only), and the Valence Ambient artifact (`Valence Ambient.html`), with its arousal layer.

## Outcome

- The emcee's tool drawer has an Audio tab, after Phones and Front. It has a Start/Stop button, a volume slider, a "Play on" select (this phone, by default since 2026-12-21 so it works on a phone alone, or the front), and a select for the sound: Mood tones or Ambient. A gear before the sound's select opens its options in a dialog, as the Front tool does for traces.
- The front plays the sound. Browsers won't start audio without a tap, so while the emcee has sound on and the front can't play yet, the front shows a button to turn sound on. The emcee's preview of the front never plays. Since 2026-12-21 the front also has a sound toggle beside its view and geometry buttons, starting and stopping the sound wherever it plays. Since 2026-12-23, holding that toggle opens a menu of the sounds, with the current one's options dialog, so the front can also change the sound, but not the volume or where it plays. Blade Runner is the default sound.
- The mean valence of the phones sending one drives the sound. When no phone has a valence, the sound fades to silence, and fades back in when one does.
- Audio keeps playing when the emcee's drawer closes or another tab opens.
- Mood tones options: the preset (sad → happy, angry → happy, tense → serene, eerie → wonder).
- Ambient options: the preset (Melancholic drift, Upbeat pulse), the tonic, "Also move tempo, tone and register", and arousal. Arousal is "Preset as designed" (the default: no arousal layer, the preset untouched), inferred from valence (a rise on each side, 0 to 1), or set by hand.

Left out on purpose: Mood Tones' bars, lit note, manual mood slider, unit mode and audience-sync toggle. Ambient's note wheel, mode ladder, wander, JSON presets, `postMessage` API and hue theming.

## Data shape

```ts
/** What drives a sound. Only valence for now; graph properties join later as optional fields. */
interface AudioSignal {
  valence: number | null; // −1..+1, the mean; null when no phone has one, and the sound fades out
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
type AudioChoice = {
  [K in keyof typeof VOICES]: { kind: K; options: OptionsOf<K> };
}[keyof typeof VOICES];

/** The emcee's audio settings, in the valence feature's state. */
interface AudioSettings {
  playing: boolean;
  on: "front" | "emcee"; // which screen plays; the emcee's phone by default
  volume: number; // 0..1
  choice: AudioChoice;
}

/** Ambient's arousal. A union, so a later source such as "room" (graph-derived) is one more member. */
type ArousalSource =
  | { source: "preset" } // "Preset as designed": the default, no arousal layer
  | { source: "infer"; dark: number; bright: number } // 0..1 each
  | { source: "manual"; value: number }; // 0..1
```

## Decisions

- **`@workspace/valence-audio`** (`packages/valence-audio`) holds the voices, the registry and the hook. It depends on React, zod and `@workspace/ui`, never on `room` or `valence`, as `@workspace/valence-traces` doesn't. Another feature can play it by passing its own `AudioSignal`.
- **Each voice splits into a pure score and a Web Audio shell.** The score maps signal and options to what to play: `moodScore(preset, valence)` interpolates waypoints, and `ambientScore(preset, valence, options)` picks the mode stop and evaluates the curves and arousal multipliers. Scores have unit tests. The shell schedules oscillators from the score and stays thin.
- **One hook owns the `AudioContext`.** `useValenceAudio(choice, signal, { playing, volume })` swaps the sound when the kind changes, calls `configure` when options change, and `update` when the signal changes. It returns whether the context is running and an `unlock()` to call from a tap, since browsers start audio only from a user gesture. A null valence ramps the sound's gain to 0 over a few seconds, and a number ramps it back.
- **The audio settings live in the feature's state**, set whole by an emcee `audio` action, as `show` sets the front. The front and the emcee both read them in their views. Each screen mounts the hook with `playing && on === <its role>`, so exactly one screen plays.
- **The emcee's hook mounts in `Emcee`, above `EmceeLayout`, not in the Audio tab.** Tool tabs are Radix tabs in a drawer, so a tab's content unmounts when hidden. Audio started inside the tab would stop when the emcee looks at Phones. The tab only edits the settings.
- **`Front` takes a `silent` prop**, set by the emcee's preview sheet, so a preview of the front never plays alongside the real one.
- **Arousal stays an Ambient option.** Mood Tones has no arousal axis. If a later graph property drives arousal, it becomes an optional `AudioSignal.arousal`, and `ArousalSource` gains `{ source: "room" }`.

## Plan

- [x] **1. Package and scores.** Scaffold `packages/valence-audio`. Port the Mood Tones presets and `interpolateWaypoints` as `moodScore`, and the Ambient presets, `curve`, `stopIdx` and arousal multipliers as `ambientScore`, with tests. **Gate:** `vp check` and `vp test` pass.
- [x] **2. Voices.** The Web Audio shells for both voices, the registry, and `useValenceAudio`. **Gate:** a scratch page plays each voice with a slider for valence.
- [x] **3. Audio in valence.** `AudioSettings` in the feature's state and views with an `audio` action, and tests. The mean from `phoneSummary`; the hook in `Front` (with `silent`) and `Emcee`; the front's sound-on button; `AudioTool` with Start/Stop, play-on, volume, sound select, gear and options dialogs. **Gate:** in the valence demo with sims running, the front plays both sounds, follows the mean, and fades out when the sims stop. Playing on the emcee works with the drawer closed. Checked in the browser.

## As built

Built on 2026-12-20. Where it differs from the above, and why:

- **The registry is two maps, not one.** `KINDS` (`@workspace/valence-audio/settings`) holds each kind's label, schema and defaults, and `AudioChoice` and `AudioChoiceSchema` come from it. `VOICES` adds each kind's `start` and `Options`. The feature's state imports the schema on the server, which must not load React or Web Audio, as `@workspace/valence-traces/settings` is split from its visualiser. Both are mapped over one `AudioOptions` interface, so a new kind fails to compile until it's in each.
- **The hook wraps a plain player.** `createPlayer()` (`src/player.ts`) owns the `AudioContext` and converges on what's wanted each time `set` is called, so React's effects only call `set`, and `release` on unmount. The context is made on first need and kept: stopping fades the sound out and suspends the context after a second, rather than closing it, so a later Start needs no new tap.
- **The step 2 gate became part of step 3's.** Rather than a scratch page with a slider, the browser check drove both voices from the sims' mean in the valence demo: Mood Tones scheduling notes, Ambient's pad filter following the mean (1,227 Hz at a mean of −0.22, as its curve gives), the fade to 0.007 within five seconds of the sims stopping and back to 1 when they restart, playing on the emcee with the drawer closed, and the front's "Turn sound on" button in a tab with no tap yet.
- **`@workspace/ui` gained `SliderField`, `SelectField` and a shadcn `Slider`.** A slider shows its drag and sends its value once, on release, so a drag doesn't flood the room with actions.
- **The volume starts at 0.7**, the artifact's, and the sound at Mood Tones' sad → happy.
- **Switching sounds keeps each one's options for the tab**, as switching the front back to traces does.
- **2026-12-21: Blade Runner added**, a third sound with no options, ported from the Valence Rooms artifact's Long swell room, variant 4: string chords from i – ♭VI – iv – ♭II at the dark end to I – IV – II – I at the bright end, and a tremolo layer that stirs only while valence moves, panned toward the side it moves to. Left out: the other rooms, Long swell's other variants (the plain swell, the always-on layer, the Doppler craft) and the readout. The layer reads speed from a 0.15 s follower on valence, not the artifact's raw per-tick deltas, because the room's mean arrives in batches about every 50 ms and a 50 ms tick sees 0, 1 or 2: raw deltas read a slow drift 70% fast, the follower within 6%. A null valence resets the speed, so a return isn't a burst. Ambient's Web Audio helpers moved to `src/web-audio.ts` to share.
