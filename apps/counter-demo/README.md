# counter-demo

A counter per demo session, built with the [Agents SDK](https://developers.cloudflare.com/agents/), inside the `/:uuid/demo` shell from [`demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain views.

```sh
vp run counter-demo#dev     # local dev (cf dev)
vp run counter-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`vite-plugin-mkcert`](https://github.com/liuweiGL/vite-plugin-mkcert) signs the cert with a local CA:

- The first `dev` downloads mkcert to `~/.vite-plugin-mkcert/` and asks for your password to trust the CA on this machine.
- Each phone needs that CA once: send `$(~/.vite-plugin-mkcert/mkcert -CAROOT)/rootCA.pem` to it, install it, and on iOS enable it under Settings → General → About → Certificate Trust Settings.
- Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

- `worker/index.ts` — the `Counter` Agent, plus `DemoRoom` (the session room) exported and routed with `routeDemoRoom`. `@callable()` methods change the count with `setState`, which persists it and broadcasts it to every connected client. `validateStateChange` rejects state pushed directly by clients.
- `src/main.tsx` — the demo manifest: which view plays each role, which is a stand-in (`demo: true`), and the tool panes.
- `src/views.tsx` — the role views and the Simulator pane. Each `useAgent` connects to `/agents/counter/:uuid`, one counter per session.
- `shared/counter.ts` — state type and callable surface shared by both sides, so the browser code never imports Worker code.
- `cloudflare.config.ts` — Worker config (`cf/config`). The Worker routes `/agents/counter/:name` itself via `ctx.exports.Counter`, because the SDK's `routeAgentRequest` only finds Agents on `env`.
