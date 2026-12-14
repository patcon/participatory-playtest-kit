# arrivals

A counter per session, built as a [`room`](../../packages/room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/). `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens. A `-demo` app can show the same screens inside the demo shell, as [`apps/counter-demo`](../counter-demo/README.md) does.

```sh
vp run arrivals#dev     # local dev (cf dev)
vp run arrivals#test    # build, then unit tests and the workerd test in tests/
vp run arrivals#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app owns the whole experience. A `-demo` app imports it through the package's `exports`:

| Import                | File                      | What                                                                                              |
| --------------------- | ------------------------- | ------------------------------------------------------------------------------------------------- |
| `arrivals/feature`    | `shared/counter.ts`       | The feature: state, a pure `reduce`, the actions each role may send, and each role's view.        |
| `arrivals/screens`    | `src/views.tsx`           | `Front`, `Participate` and `Emcee`, each calling `useRoom`. The emcee's tools drawer is here too. |
| `arrivals/simulation` | `src/simulation/index.ts` | Sims that join as participants and tap +1 at random, and `useCounterSims`.                        |

- `Participate` takes an optional `pid`, and `Emcee` an optional `previewPid` for its preview's participant. Without them, each uses an id kept for the tab, so a reload is the same participant and another tab someone else. A demo passes fixed ones.
- `worker/index.ts` — `Counter`, the feature's room (`featureRoom(counter)`), routed at `/agents/counter/:uuid` with `routeRoom`.
- `src/main.tsx` — the routes: which screen renders each page.
- `src/particles/` — the front screen's particles, one per participant.
- `src/simulation/` — lint lets this folder import only `shared/counter.ts`, `room` (the protocol a phone speaks) and `simulator`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
