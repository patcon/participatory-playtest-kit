# valence

A counter per session, as a [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/): the feature, its screens, its sims and its Simulator pane. It deploys nothing itself. Two thin apps wrap it: [`apps/valence-app`](../../../apps/valence-app/README.md) serves the plain screens, and [`apps/valence-demo`](../../../apps/valence-demo/README.md) shows them inside the demo shell.

```sh
vp run @workspace/valence#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence#typecheck
```

| Import                          | File                      | What                                                                                              |
| ------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------- |
| `@workspace/valence/feature`    | `src/feature.ts`          | The feature: state, a pure `reduce`, the actions each role may send, and each role's view.        |
| `@workspace/valence/screens`    | `src/screens.tsx`         | `Front`, `Participate` and `Emcee`, each calling `useRoom`. The emcee's tools drawer is here too. |
| `@workspace/valence/simulation` | `src/simulation/index.ts` | Sims that join as participants and tap +1 at random, and `useCounterSims`.                        |
| `@workspace/valence/tools`      | `src/tools.tsx`           | `Simulator`, a tool pane that runs up to 50 sims from one tab.                                    |
| `@workspace/valence/styles.css` | `src/styles.css`          | Import it in an app's CSS: it points Tailwind at these screens, which sit outside the app.        |

- `Participate` takes an optional `pid`, and `Emcee` an optional `previewPid` for its preview's participant. Without them, each uses an id kept for the tab, so a reload is the same participant and another tab someone else. A demo passes fixed ones.
- `src/particles/` — the front screen's particles, one per participant.
- `src/simulation/` — lint lets this folder import only `../feature.ts`, `room` (the protocol a phone speaks) and `simulator`.
- `tests/server.test.ts` — the room's behaviour, against `tests/worker`, a Worker that serves only this feature's room.
- Lint keeps this package from importing the demo shell or a `-demo` app.
