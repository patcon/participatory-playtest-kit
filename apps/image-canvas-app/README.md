# image-canvas-app

The [`image-canvas`](../../packages/features/image-canvas/README.md) feature's plain screens, as their own Worker: everyone's finger on a picture the emcee picks, live on the front and on phones. `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens. [`apps/image-canvas-demo`](../image-canvas-demo/README.md) shows the same screens inside the demo shell.

```sh
vp run image-canvas-app#dev     # local dev (vp dev)
vp run image-canvas-app#test    # build, then the workerd test in tests/
vp run image-canvas-app#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

`vp run dev:share` (`SHARE=1`) also opens a public trycloudflare.com tunnel, for phones off the local network; press `t + enter` to close it, or `a + enter` to extend it past its one hour. The tunnel serves its own https, so the self-signed cert is dropped. Open the desktop at the `Tunnel:` URL so the invite link uses it. Anyone with the link can reach the dev server.

This app holds only what deploying adds. The feature, screens and sims come from `image-canvas`; fix them there.

- `src/main.tsx` — the routes: which screen renders each page.
- `src/index.css` — the styles: `@workspace/ui`'s, and `@workspace/image-canvas/styles.css`, which points Tailwind at the screens.
- `worker/index.ts` — `ImageCanvas`, the feature's room (`featureRoom(imageCanvas)`), routed at `/agents/image-canvas/:uuid` with `routeRoom`, after its pictures, with `routePictures`.
- `tests/server.test.ts` — checks this Worker serves the feature's room and pictures. The feature's own behaviour is tested in `packages/features/image-canvas`.
- `cloudflare.config.ts` — Worker config (`cf/config`), with the R2 bucket for pictures, `PICTURES`. `cf deploy` makes the bucket the first time, which needs R2 enabled on the account. In dev it's a local one, in `.cloudflare/`.
