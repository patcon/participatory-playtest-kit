# valence

Each phone streams a valence, from −1 to +1 or null when it can't tell, and the front shows one bar per phone and the room's mean. A [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/), ported from the playtest kit's `examples/001-valence-remote`, and the room's first stream: valence never goes through `reduce`, state or views. It deploys nothing itself. Two thin apps wrap it: [`apps/valence-app`](../../../apps/valence-app/README.md) serves the plain screens, and [`apps/valence-demo`](../../../apps/valence-demo/README.md) shows them inside the demo shell.

```sh
vp run @workspace/valence#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence#typecheck
```

| Import                          | File                      | What                                                                                       |
| ------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------ |
| `@workspace/valence/feature`    | `src/feature.ts`          | The feature: one stream channel, `valence`, and no state, actions or views of its own.     |
| `@workspace/valence/screens`    | `src/screens.tsx`         | `Front`, `Participate` (the remote) and `Emcee`, each calling `useRoom`.                   |
| `@workspace/valence/simulation` | `src/simulation/index.ts` | `sharedExperience(seed)`, sims watching one shared scene, and `useValenceSims`.            |
| `@workspace/valence/tools`      | `src/tools.tsx`           | `Simulator`, a tool pane that runs up to 50 sims from one tab.                             |
| `@workspace/valence/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens, which sit outside the app. |

- `src/remote/` — the playtest kit's valence remote, copied: the phone's tilt (flip, invert, spin) or a finger's height (touch) as a valence, snapped to steps of 0.01 and sent on change at most every 50 ms, through `sample("valence", v)`. A lifted finger sends null. `?detection=` picks the mode on /participate, and the badge on the running screen cycles through them. The kit's room settings, calibration requests, and activity and baseline reports aren't wired: the hook's props for them are left unset.
- `src/hooks/effects/` — the remote's effects: device orientation, and `useInterval` and `useOnChange` from the kit's `common`.
- `src/front/` — the front's bars, one per phone, from the centre towards −1 or +1 in the phone's own colour. A null (a lifted finger) fades the bar out where it last was. With no phones the front shows only the heading and the axis. The emcee is an admin view instead: who's here (people and sims) and the mean, then a row per phone (people first, then by pid, so rows hold still), each with a small bar of the same kind and its value, or — and dimmed while a finger is lifted. Its preview observes the remote (connected as the front, sending nothing), takes part as the emcee's own participant, or shows the front.
- `src/simulation/sharedExperience.ts` — the sims, from the valence-sim prototype's "shared experience" policy. The crowd watches one scene: every so often (14 s apart on average, from half to one and a half times that) a moment lands with a level from −1 to +1, leaning a little on the one before. Sims are split into groups sized 1:2:3 (of the canvas's 1:2:3:5), each with a resting opinion and a gain; the largest always goes with the scene, so moments move the room's mean, and a smaller one is contrarian a quarter of the time. Each moment hits each group at 0.5–1.2×, and reactions settle 45% of the way back to rest. Each sim reacts after its own delay (0.7–3 s, or 0.25–1.15 s for the 30% who are lively), eases in on a spring, has a fixed lean and a nudge per moment, wobbles at rest, misses 12% of moments (reacting at a third), and lifts its finger after 7% of them for 1.5–5 s, sending null. Sims join over the first 4 s. The scene runs on the crowd's clock, so every sim sees the same moments; each sim's own `random` draws the rest. A sim sends only when its value, at two decimals, changes.
- `src/simulation/` — lint lets this folder import only `../feature.ts`, `room` (the protocol a phone speaks) and `simulator`.
- `tests/simulation.test.ts` — the sims' behaviour on a stepped clock: moments move the mean, the largest group goes with the scene, lifted fingers send null and come back.
- `tests/server.test.ts` — the room's stream behaviour, against `tests/worker`, a Worker that serves only this feature's room.
- Lint keeps this package from importing the demo shell or a `-demo` app.
