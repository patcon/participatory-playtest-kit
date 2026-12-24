# valence-statements-app

The [`valence-statements`](../../packages/features/valence-statements/README.md) feature's plain screens, as their own Worker: the emcee runs a playlist of statements, and the front shows the current one over valence's display. `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens. [`apps/valence-statements-demo`](../valence-statements-demo/README.md) shows the same screens inside the demo shell.

```sh
vp run valence-statements-app#dev     # local dev (vp dev)
vp run valence-statements-app#test    # build, then the workerd test in tests/
vp run valence-statements-app#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

`vp run dev:share` (`SHARE=1`) also opens a public trycloudflare.com tunnel, for phones off the local network; press `t + enter` to close it, or `a + enter` to extend it past its one hour. The tunnel serves its own https, so the self-signed cert is dropped. Open the desktop at the `Tunnel:` URL so the invite link uses it. Anyone with the link can reach the dev server.

This app holds only what deploying adds. The feature, screens and sims come from `valence-statements`; fix them there.

- `src/main.tsx` — the routes: which screen renders each page.
- `src/index.css` — the styles: `@workspace/ui`'s, and `@workspace/valence-statements/styles.css`, which points Tailwind at the screens, valence's among them.
- `worker/index.ts` — `ValenceStatements`, the feature's room (`featureRoom(valenceStatements)`), routed at `/agents/valence-statements/:uuid` with `routeRoom`.
- `tests/server.test.ts` — checks this Worker serves the feature's room. The feature's own behaviour is tested in `packages/features/valence-statements`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
