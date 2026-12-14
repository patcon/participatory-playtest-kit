# seat-map-demo

The [`seat-map`](../seat-map/README.md) app inside the `/:uuid/demo` shell from [`@workspace/demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain screens.

```sh
vp run seat-map-demo#dev     # local dev: vp dev, plus a watch build of each workspace package it uses
vp run seat-map-demo#test    # build, then the workerd test in tests/
vp run seat-map-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app holds only what the demo adds. The screens, the feature and the sims come from `seat-map`; fix them there.

- `src/main.tsx` — the demo manifest: which screen plays each role, and the tool panes, Simulator first. The demo's person connects as `person`, the pid the sims seat mid-grid, and the emcee's preview as `emcee`.
- `src/index.css` — the styles. Tailwind scans only this app's folder, so it adds `@source` for the screens in `apps/seat-map`; without it, classes only they use are missing.
- `src/neighbourToasts.tsx` — on `/:uuid/demo`, a toast for each sim seated in front of, behind, left and right of the person, with its code, so the user can enter it on the phone. Each direction has a fixed id, so a toast updates in place, and they all go when the sims stop.
- `src/sims.ts` — the session's sims (`crowdsByKey`, so they outlive the pane), and one emcee connection whose view gives the sims, and the toasts, everyone's code.
- `src/tools.tsx` — the Simulator pane (rows, columns, neighbours each, who they enter, and over how long; Start, Stop and a status line) and Reset demo.
- `worker/index.ts` — `SeatMap`, the feature's room, and `DemoRoom`, the session room, routed with `routeRoom` and `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves the seat map's room. The feature's own behaviour is tested in `apps/seat-map`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
