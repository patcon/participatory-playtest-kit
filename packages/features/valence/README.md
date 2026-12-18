# valence

Each phone streams a valence, from −1 to +1 or null when it can't tell, and the front shows one bar per phone and the room's mean. A [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/), ported from the playtest kit's `examples/001-valence-remote`, and the room's first stream: valence never goes through `reduce`, state or views. It deploys nothing itself. Two thin apps wrap it: [`apps/valence-app`](../../../apps/valence-app/README.md) serves the plain screens, and [`apps/valence-demo`](../../../apps/valence-demo/README.md) shows them inside the demo shell.

```sh
vp run @workspace/valence#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence#typecheck
```

| Import                          | File              | What                                                                                       |
| ------------------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| `@workspace/valence/feature`    | `src/feature.ts`  | The feature: one stream channel, `valence`, and no state, actions or views of its own.     |
| `@workspace/valence/screens`    | `src/screens.tsx` | `Front`, `Participate` (the remote) and `Emcee`, each calling `useRoom`.                   |
| `@workspace/valence/styles.css` | `src/styles.css`  | Import it in an app's CSS: it points Tailwind at these screens, which sit outside the app. |

- `src/remote/` — the playtest kit's valence remote, copied: the phone's tilt (flip, invert, spin) or a finger's height (touch) as a valence, snapped to steps of 0.01 and sent on change at most every 50 ms, through `sample("valence", v)`. A lifted finger sends null. `?detection=` picks the mode on /participate, and the badge on the running screen cycles through them. The kit's room settings, calibration requests, and activity and baseline reports aren't wired: the hook's props for them are left unset.
- `src/hooks/effects/` — the remote's effects: device orientation, and `useInterval` and `useOnChange` from the kit's `common`.
- `src/front/` — the front's bars, one per phone, from the centre towards −1 or +1 in the phone's own colour. A null (a lifted finger) fades the bar out where it last was. The emcee shows the same bars for now.
- `tests/server.test.ts` — the room's stream behaviour, against `tests/worker`, a Worker that serves only this feature's room.
- Lint keeps this package from importing the demo shell or a `-demo` app.
