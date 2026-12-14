# seat-map-demo

The [`@workspace/seat-map`](../../packages/features/seat-map/README.md) feature inside the `/:uuid/demo` shell from [`@workspace/demo-shell/react`](../../packages/demo-shell/README.md). `/` opens a fresh session; `/:uuid/{front,participate,emcee}` are the plain screens.

```sh
vp run seat-map-demo#dev     # local dev: vp dev, plus a watch build of each workspace package it uses
vp run seat-map-demo#test    # build, then the workerd test in tests/
vp run seat-map-demo#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app holds only what the demo adds. The screens, the feature, the sims and the tool panes come from `@workspace/seat-map`; fix them there.

- `src/main.tsx` — the demo manifest: which screen plays each role, and the tool panes, Simulator first, then Reset demo, both from `@workspace/seat-map/tools`. The demo's person connects as `PERSON` (`person`), the pid the sims seat mid-grid, and the emcee's preview as `emcee`. It also mounts the `Toaster` the neighbour toasts use.
- `src/index.css` — the styles: `@workspace/ui`'s, and `@workspace/seat-map/styles.css`, which points Tailwind at the screens.
- `src/neighbourToasts.tsx` — on `/:uuid/demo`, a toast for each sim seated in front of, behind, left and right of the person, with its code, so the user can enter it on the phone. Each direction has a fixed id, so a toast updates in place, and they all go when the sims stop. It reads the sims through `@workspace/seat-map/sims`. It stays in this app because it knows the demo shell's route.
- `worker/index.ts` — `SeatMap`, the feature's room, and `DemoRoom`, the session room, routed with `routeRoom` and `routeDemoRoom`.
- `tests/server.test.ts` — checks this Worker serves the seat map's room. The feature's own behaviour is tested in `packages/features/seat-map`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
