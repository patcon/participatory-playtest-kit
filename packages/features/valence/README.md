# valence

Each phone streams a valence, from −1 to +1 or null when it can't tell, and the front shows one bar per phone and the room's mean. A [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/), ported from the playtest kit's `examples/001-valence-remote`, and the room's first stream: valence never goes through `reduce`, state or views. It deploys nothing itself. Two thin apps wrap it: [`apps/valence-app`](../../../apps/valence-app/README.md) serves the plain screens, and [`apps/valence-demo`](../../../apps/valence-demo/README.md) shows them inside the demo shell.

```sh
vp run @workspace/valence#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence#typecheck
```

| Import                          | File              | What                                                                                       |
| ------------------------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| `@workspace/valence/feature`    | `src/feature.ts`  | The feature: one stream channel, `valence`, and no state, actions or views of its own.     |
| `@workspace/valence/screens`    | `src/screens.tsx` | `Front`, `Participate` and `Emcee`, each calling `useRoom`.                                |
| `@workspace/valence/styles.css` | `src/styles.css`  | Import it in an app's CSS: it points Tailwind at these screens, which sit outside the app. |

- `src/front/` — the front's bars, one per phone, from the centre towards −1 or +1 in the phone's own colour. A null (a lifted finger) fades the bar out where it last was. The emcee shows the same bars for now.
- `tests/server.test.ts` — the room's stream behaviour, against `tests/worker`, a Worker that serves only this feature's room.
- Lint keeps this package from importing the demo shell or a `-demo` app.
