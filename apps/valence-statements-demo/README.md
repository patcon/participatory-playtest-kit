# valence-statements-demo

The [`valence-statements`](../../packages/features/valence-statements/README.md) feature inside the `/:uuid/demo` shell from [`@workspace/demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain screens.

```sh
vp run valence-statements-demo#dev     # local dev: vp dev, plus a watch build of each workspace package it uses
vp run valence-statements-demo#test    # build, then the workerd test in tests/
vp run valence-statements-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

`vp run dev:share` (`SHARE=1`) also opens a public trycloudflare.com tunnel, for phones off the local network; press `t + enter` to close it, or `a + enter` to extend it past its one hour. The tunnel serves its own https, so the self-signed cert is dropped. Open the desktop at the `Tunnel:` URL so the invite link uses it. Anyone with the link can reach the dev server.

This app holds only its routes, Worker and config. The screens, the feature, the sims and the Simulator and Data panes come from `valence-statements`, and the demo manifest from [`@workspace/demos/valence-statements`](../../packages/demos/README.md); fix them there.

- `src/main.tsx` — `<DemoApp>` showing the manifest: which screen plays each role, which is a stand-in (`demo: true`), and the tool panes, `@workspace/valence-statements/tools`'s Simulator first, then Data. On `/demo` the shell gives the demo's participant a fixed pid, `person`, so its bar follows a swap between devices.
- `src/index.css` — the styles: `@workspace/ui`'s, and `@workspace/valence-statements/styles.css` and `@workspace/demos/styles.css`, which point Tailwind at the screens and the manifest's panes.
- `worker/index.ts` — `ValenceStatements`, the feature's room, whose playlist starts with stock statements, and `DemoRoom`, the session room, routed with `routeRoom` and `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves the feature's room, stocked. The feature's own behaviour is tested in `packages/features/valence-statements`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
