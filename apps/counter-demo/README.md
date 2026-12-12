# counter-demo

A counter per demo session, built with the [Agents SDK](https://developers.cloudflare.com/agents/), inside the `/:uuid/demo` shell from [`demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain views.

```sh
vp run counter-demo#dev     # local dev: cf dev, plus a watch build of each workspace package it uses
vp run counter-demo#test    # build, then unit tests and the workerd test in tests/
vp run counter-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

- `worker/index.ts` — the `Counter` Agent, plus `DemoRoom` (the session room) exported and routed with `routeDemoRoom`. `@callable()` methods change the count with `setState`, which persists it and broadcasts it to every connected client. `validateStateChange` rejects state pushed directly by clients.
- `src/main.tsx` — the demo manifest: which view plays each role, which is a stand-in (`demo: true`), and the tool panes.
- `src/views.tsx` — the role views and the tool panes. Each `useAgent` connects to `/agents/counter/:uuid`, one counter per session. /participate shows "Your counter": it connects with `seat=person`, and the agent keeps each seat's taps in storage, so the count follows a swap to the other device and survives reloads. Front and Emcee show the total. /participate also connects with `?role=participant`; the agent sends the participants' connection ids to every other connection, and /emcee splits them into people and sims with `isSimId`.
- `src/simulation/` — the Simulator pane's sims, built on [`simulator`](../../packages/simulator/README.md): each joins as a participant with a `sim-` id and taps +1 at random. Lint lets this folder import only `shared/counter.ts` and `simulator`. One tab runs at most 50 sims: past that, every tap fans out to every sim in the tab and the page lags.
- `shared/counter.ts` — state type and callable surface shared by both sides, so the browser code never imports Worker code.
- `cloudflare.config.ts` — Worker config (`cf/config`). The Worker routes `/agents/counter/:name` itself via `ctx.exports.Counter`, because the SDK's `routeAgentRequest` only finds Agents on `env`.
