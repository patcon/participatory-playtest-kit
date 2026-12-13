# counter-demo

A counter per demo session, built with the [Agents SDK](https://developers.cloudflare.com/agents/), inside the `/:uuid/demo` shell from [`demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain views.

```sh
vp run counter-demo#dev     # local dev: cf dev, plus a watch build of each workspace package it uses
vp run counter-demo#test    # build, then unit tests and the workerd test in tests/
vp run counter-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

- `shared/counter.ts` — the counter as a [`room`](../../packages/room/README.md) feature: its state, a pure `reduce`, the actions each role may send (a participant's `increment`, the emcee's `reset`) and the view each role gets. Both the Worker and the browser import it.
- `worker/index.ts` — `Counter`, the feature's room (`featureRoom(counter)`), plus `DemoRoom` (the session room). The Worker routes `/agents/counter/:uuid` with `routeRoom` and the demo room with `routeDemoRoom`.
- `src/main.tsx` — the demo manifest: which view plays each role, which is a stand-in (`demo: true`), and the tool panes.
- `src/views.tsx` — the role views and the tool panes. Each screen calls `useRoom(counter, uuid, role, pid)` and renders the view the room sends it. /participate shows "Your counter". In the demo it connects as `pid=person`, so the count follows a swap to the other device. Anywhere else it uses an id kept for the tab, so a reload is the same participant. The emcee's preview takes part as `pid=emcee`. Front and Emcee show the total and every participant, and /emcee splits them into people and sims with `isSimId`.
- `src/simulation/` — the Simulator pane's sims, built on [`simulator`](../../packages/simulator/README.md): each joins as a participant with a `sim-` id and taps +1 at random through the room's `act` callable. Lint lets this folder import only `shared/counter.ts`, `room` (the protocol a phone speaks) and `simulator`. One tab runs at most 50 sims: past that, every tap fans out to every sim in the tab and the page lags.
- `cloudflare.config.ts` — Worker config (`cf/config`).
