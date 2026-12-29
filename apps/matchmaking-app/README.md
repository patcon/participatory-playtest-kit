# matchmaking-app

The [`@workspace/matchmaking`](../../packages/features/matchmaking/README.md) feature's plain screens, as their own Worker. `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens. [`apps/kitchen-sink-demo`](../kitchen-sink-demo/README.md) shows the same screens inside the demo shell.

```sh
vp run matchmaking-app#dev     # local dev (vp dev)
vp run matchmaking-app#test    # build, then the workerd test in tests/
vp run matchmaking-app#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

`vp run dev:share` (`SHARE=1`) also opens a public trycloudflare.com tunnel, for phones off the local network; press `t + enter` to close it, or `a + enter` to extend it past its one hour. The tunnel serves its own https, so the self-signed cert is dropped. Open the desktop at the `Tunnel:` URL so the invite link uses it. Anyone with the link can reach the dev server.

This app holds only what deploying adds. The feature, screens, sims and birdsong recordings come from `@workspace/matchmaking`; fix them there.

- `src/main.tsx` — the routes: which screen renders each page.
- `src/index.css` — the styles: `@workspace/ui`'s, and `@workspace/matchmaking/styles.css`, the screens' Tailwind source.
- `worker/index.ts` — `Matchmaking`, the feature's room (`featureRoom(matchmaking)`), routed at `/agents/matchmaking/:uuid` with `routeRoom`.
- `tests/server.test.ts` — checks this Worker serves the matchmaking room. The feature's own behaviour is tested in `packages/features/matchmaking`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
