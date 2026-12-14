# seat-map

Seat Mapping: each phone shows its own 4-digit code above a number pad, people enter the codes of those seated next to them, and the front screen draws the room's map forming as a force-directed graph. A [`room`](../../packages/room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/), from the design docs' protocol 01 (Seat Mapping) and view 01 (Connectivity Graph), with the reaction canvas's `neighbor` plugin as prior art. `/` opens a fresh session's emcee; `/:uuid/{front,participate,emcee}` are its screens. [`apps/seat-map-demo`](../seat-map-demo/README.md) shows the same screens inside the demo shell.

```sh
vp run seat-map#dev     # local dev (vp dev)
vp run seat-map#test    # build, then unit tests and the workerd test in tests/
vp run seat-map#deploy  # build and deploy (needs `cf` login)
```

Dev serves https on every interface, so a phone on the same network can open the QR code's link. The agents SDK calls `crypto.randomUUID()`, which browsers only provide on https or localhost. [`@vitejs/plugin-basic-ssl`](https://github.com/vitejs/vite-plugin-basic-ssl) makes a self-signed cert, so each device shows a certificate warning on its first visit. Open the desktop at the `Network:` URL, not `localhost`, because the invite link reuses the page's host.

This app owns the whole experience. A `-demo` app imports it through the package's `exports`:

| Import                | File                      | What                                                                                                           |
| --------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `seat-map/feature`    | `shared/seatMap.ts`       | The feature: codes issued on join, undirected links from entered codes, a reset, and each role's view.         |
| `seat-map/screens`    | `src/views.tsx`           | `Front` (the graph), `Participate` (your code and a keypad) and `Emcee` (counts and Reset), each on `useRoom`. |
| `seat-map/simulation` | `src/simulation/index.ts` | Sims seated in a grid around a person, entering their neighbours' codes: `seatMapCrowd` and `seating`.         |

- `Participate` takes an optional `pid`, and `Emcee` an optional `previewPid` for its preview's participant. Without them, each uses an id kept for the tab, so a reload is the same participant and another tab someone else. A demo passes fixed ones.
- `worker/index.ts` — `SeatMap`, the feature's room (`featureRoom(seatMap)`), routed at `/agents/seat-map/:uuid` with `routeRoom`.
- `src/main.tsx` — the routes: which screen renders each page.
- `src/front/layout.ts` — the front's force layout, pure and tested: each node has a home scattered over the stage that holds it firmly while it has no links; each link weakens that pull and aims it at the middle of its group's homes, so link and charge forces knit linked people together. A new node starts just off a random edge (`offEdge` from `@workspace/ui/lib/edges`); once it has arrived, the edges push it back and never let it past. Link, charge and collide are sized to the stage, so a full room fits a phone.
- `src/front/ForceGraph.tsx` — runs the layout on the stage and renders it as SVG on each tick. People in the first view fade in at home; later ones fly in from an edge, unless motion is reduced. A new link flashes.
- `src/simulation/` — `seating.ts` (who sits where; row 0 is the front, and facing it, left is the column before), `entering.ts` (a sim's policy: join, then enter its picks' codes at eased times, retrying while a code isn't known yet), and the crowd. A sim gets codes from a `codeOf` its page gives it, such as an emcee view's. Lint lets this folder import only `shared/seatMap.ts`, `room` (the protocol a phone speaks) and `simulator`.
- `cloudflare.config.ts` — Worker config (`cf/config`).
