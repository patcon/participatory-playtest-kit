# @workspace/arrivals

People arriving fill the room, and every phone's light and sound with it, until the count reaches the threshold and the room moves on to the activity. Ported from the playtest kit's `examples/005-arrivals` as a [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/). This package is the feature, its screens, its sims, its tool panes and its sound assets. It deploys nothing itself. Two apps show it: [`apps/arrivals-app`](../../../apps/arrivals-app/README.md) serves the plain screens, and [`apps/kitchen-sink-demo`](../../../apps/kitchen-sink-demo/README.md) shows them inside the demo shell.

The [checklist](#behaviour-checklist) says what the port must do.

```sh
vp run @workspace/arrivals#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/arrivals#typecheck
```

| Import                           | File                      | What                                                                                                                       |
| -------------------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/arrivals/feature`    | `src/feature.ts`          | The feature: state, a pure `reduce`, the actions each role may send (zod schemas), and each role's view.                   |
| `@workspace/arrivals/screens`    | `src/screens.tsx`         | `Front`, `Participate` and `Emcee`, each calling `useRoom`. The emcee's Configuration drawer is here too.                  |
| `@workspace/arrivals/simulation` | `src/simulation/index.ts` | Sims that join as participants, each arriving at a time drawn from a shape, and `useArrivalSims`.                          |
| `@workspace/arrivals/tools`      | `src/tools.tsx`           | Tool panes: `Simulator` (up to 50 sims from one tab, over a window, in a shape) and `ResetDemo` (stops them, then resets). |
| `@workspace/arrivals/styles.css` | `src/styles.css`          | The screens' animations, and the `@source` that points Tailwind at them. Import it after `@workspace/ui`'s CSS.            |
| `@workspace/arrivals/vite`       | `vite.ts`                 | `arrivalsAssets()`, for an app's Vite plugins: serves `public/` as the app's, and builds the sounds before a build.        |

- `Participate` takes an optional `pid`, and `Emcee` an optional `previewPid` for its preview's participant. Without a `pid`, `Participate` uses an id kept for the tab, so a reload is the same participant and another tab someone else. A demo passes fixed ones.
- `src/emcee/` — the emcee's parts: the phase stepper, the threshold field, the Configuration drawer, and the jungle's credits (read from `scripts/jungle/CREDITS.md`).
- `src/participant/` — what a phone plays and shows: the finale's timings (`finale.ts`), what the sound does at each stage (`arrivalSound.ts`), the deep note, the visuals (`visualLook.ts`), and sound programs such as the jungle (`soundscape/`).
- `public/` — the favicon, and once built, the jungle's sounds. `arrivalsAssets()` makes it each app's public folder.
- `scripts/jungle/` — `build.py` fetches the jungle's recordings from Wikimedia Commons and builds `public/sounds/jungle/` (gitignored); `CREDITS.md` credits each one. Run it with `uv run packages/features/arrivals/scripts/jungle/build.py` from the repo root; it needs uv, curl and ffmpeg, and does nothing when the files are up to date. Every production build of an app using `arrivalsAssets()` runs it first, `vp run test`'s included, and fails if it can't, so a deploy never ships a silent jungle. Dev doesn't, so run it once before trying the jungle in dev. The files load only when a phone plays the jungle.
- `src/simulation/arrivalSchedule.ts` — where in the window a sim arrives, drawn from its own `random` for each shape (bell, rush, spread).
- `src/simulation/` — lint lets this folder import only `../feature.ts`, `@workspace/room` (the protocol a phone speaks) and `@workspace/simulator`.
- `tests/server.test.ts` — the room's behaviour, against `tests/worker`, a Worker that serves only this feature's room.

## Behaviour checklist

What the port must do, from the playtest kit's `examples/005-arrivals` README. Each item is one behaviour a test or a browser check can confirm. The kit's roles map here as host → emcee and viewer → front.

### Counting

1. A phone with `/participate` open counts under **Connected** as soon as the page loads, before any tap.
2. Tapping **Ready for Demo** counts the phone under **Ready**.
3. **Count source** picks which phones count: **Ready** (the default) counts phones here now that tapped Ready; **Connected** counts every phone here now.
4. A phone counts once, however often it taps Ready and however many screens share its pid.
5. A phone that leaves stops counting. Back with the same pid, it counts as Ready again without tapping.
6. `/front` never counts, under either source, and the room refuses any action it sends.
7. Simulated people are participants, so they count like phones under either source.

### Phases and finales

8. A new room is on **Arriving**, with a threshold of 20.
9. On Arriving, once the count reaches the threshold, the room moves on to **Activity** by itself, and its finale count goes up by one.
10. On Arriving, lowering the threshold to the count or below moves it on the same way.
11. The emcee can move on to Activity early, and that counts a finale too.
12. **Back** onto a full room moves straight on again, with one more finale, so every phone replays it.
13. Picking the phase the room is already on changes nothing.
14. On Activity, arrivals and threshold changes count no finale.
15. **Reset** puts the room back on Arriving. Phones here stay in the room and keep counting. Phones that left are forgotten, and connections that don't answer the reset's ping are dropped.

### Settings

16. The threshold is a whole number from 1 to 1000. The room refuses anything else.
17. **Audio** is **THX Deep Note** (the default) or **Jungle**. **Orchestra Tuning** is listed, disabled.
18. **Sound before first join** (on by default) plays the sound's opening quietly while the room is empty. Off, phones start silent.
19. **Visual** is **Dark to Light** (the default, black to white) or **Sundown Lightning** (mid-sunset down into night). Either visual plays with either audio.
20. **Show numbers** (on by default) shows the count over the threshold on phones and `/front`. Off, they show only the colour.
21. **Sound dispersal** shows **All phones**, with **No phones** and **Distributed** listed, disabled. **Haptic** shows **None**, with **Strength increasing** and **Rate increasing** listed, disabled.

### A phone

22. `/participate` opens on a start screen. Its tap unlocks audio and holds a screen wake lock, then shows the canvas.
23. The screen's colour and the sound follow the fill, the count over the threshold.
24. Each time the finale count goes up, the phone's count climbs to the threshold, from the count it last showed on Arriving, or from 0 after Back onto a full room. A climb from 0 takes `CLIMB_MS`; a shorter one takes its share.
25. The finale shows for `FINALE_MS`. The numbers fade into the full screen first, then the activity placeholder fades in while the sound rings out under it.
26. The deep note's thirty tones glide from a random cluster into one chord as the room fills. At the finale the chord lands, holds for `SUSTAIN_MS`, and fades over `FADE_OUT_S`.
27. The jungle starts as crickets and fills into a dense rainforest. Distant thunder plays as the fill passes about half. The finale's thunderclap silences all but the layers that outlast it.
28. With Sundown Lightning, a flash of lightning comes just ahead of the thunderclap, then the screen goes back to dark.
29. A phone that opens on Activity stays silent.
30. `/front` shows exactly what `/participate` shows, start screen included, without counting.

### The emcee

31. The emcee sees a stepper through Arriving → Activity, with Back and Next arrows and tappable steps, the count against the threshold, and the threshold.
32. The emcee sees how many phones are connected, how many are ready, and every setting.
33. The demo's **Simulator** pane takes how many people (1 to 50, the most one tab runs), over how many seconds (1 to 600), and in what shape: **Bell**, **Rush** or **Spread**. Each sim arrives at its own time drawn from the shape: under **Connected** its socket opens then, under **Ready** it taps Ready then. Start begins a fresh run. Stop removes every simulated person.
34. The emcee shows a QR code for `/participate`, a Preview of what a phone and the front show, and the jungle's credits in its Meta tool.
35. The jungle's files load only when a phone plays the jungle.
