# counter

A counter per session, built with the [Agents SDK](https://developers.cloudflare.com/agents/). Changes sync live across tabs over WebSocket. `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens.

```sh
vp run counter#dev     # local dev (cf dev)
vp run counter#test    # build, then unit tests and the workerd test in tests/
vp run counter#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

- `worker/index.ts` — the `Counter` Agent. `@callable()` methods change the count with `setState`, which persists it and broadcasts it to every connected client. `validateStateChange` rejects state pushed directly by clients.
- `src/main.tsx` — the routes: which view renders each screen.
- `src/views.tsx` — the screens. Each `useAgent` connects to `/agents/counter/:uuid`, one counter per session. /participate shows "Your counter": it connects with a seat of the tab's own, and the agent keeps each seat's taps in storage, so the count survives reloads. Front and Emcee show the total. /participate also connects with `?role=participant`; the agent sends the participants to every other connection, which Front draws as particles and Emcee lists with their taps.
- `shared/counter.ts` — state type, callable surface and messages shared by both sides, so the browser code never imports Worker code.
- `cloudflare.config.ts` — Worker config (`cf/config`). The Worker routes `/agents/counter/:name` itself via `ctx.exports.Counter`, because the SDK's `routeAgentRequest` only finds Agents on `env`.
