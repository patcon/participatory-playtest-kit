<p align="center">
  <img src="apps/kitchen-sink-demo/src/assets/room-of-phones.webp" width="600" alt="A dark room of phones held at different angles, some glowing green and some red, facing a screen with a green or red bar for each phone. One phone, in a hand up close, is tipped right and glows green.">
</p>

# Participatory Playtest Kit

[![Deploy](https://github.com/patcon/participatory-playtest-kit/actions/workflows/deploy.yml/badge.svg)](https://github.com/patcon/participatory-playtest-kit/actions/workflows/deploy.yml)
[![Demo videos](https://github.com/patcon/participatory-playtest-kit/actions/workflows/room-videos.yml/badge.svg?branch=main)](https://github.com/patcon/participatory-playtest-kit/actions/workflows/room-videos.yml?query=branch%3Amain+is%3Asuccess)

Features for participatory events, where a room of people take part from their phones while an emcee runs the session and a front screen shows everyone. Each feature runs on a shared room, one Cloudflare Durable Object per session, and can be tried in a demo shell that pairs a phone with a desktop.

**Try it:** <https://kitchen-sink-demo.patcon.workers.dev> lists every feature's demo.

_This README is a stub._

## Screenshots

<p align="center">
  <img src="docs/images/counter-desktop.png" width="50%" alt="The counter's desktop demo: the front screen shows a shared count of 40, with the simulator's tool pane on the left and the emcee's phone on the right">
</p>

## Layout

| Where                                 | What                                                                                                                                                                                                               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/features/*`                 | The features: `counter`, `arrivals`, `seat-map`, `matchmaking`, `valence`, `valence-statements`, `valence-canvas`, `valence-watch-party`, `image-canvas`, `tldraw`. Each holds its logic, screens, sims and tests. |
| `packages/room`                       | The room every feature runs on: participants, connections, storage, a view per screen, and streams.                                                                                                                |
| `packages/touch-canvas`               | A canvas everyone's finger is on, which `valence-canvas`, `valence-watch-party` and `image-canvas` build on.                                                                                                       |
| `packages/room-sounds`                | Short sounds for what happens in a room, such as someone arriving, and the emcee's choice of them.                                                                                                                 |
| `packages/datasets`                   | Per-person data that activities produce and take as inputs, with sample datasets.                                                                                                                                  |
| `packages/demo-shell`                 | The demo shell: pairs devices, swaps roles, and hosts tool panes.                                                                                                                                                  |
| `packages/demos`                      | Each feature's demo manifest for the demo shell.                                                                                                                                                                   |
| `packages/simulator`<br>`packages/ui` | Simulated participants, and shared components.                                                                                                                                                                     |
| `apps/<feature>-app`                  | Each feature's plain screens, served without the demo shell.                                                                                                                                                       |
| `apps/kitchen-sink-demo`              | Every feature's demo on one site, the one that's deployed. Its `tldraw` needs a licence key there.                                                                                                                 |
| `tools/cf-agent-app`                  | Generates a new feature package and its apps.                                                                                                                                                                      |
| `docs/intent`<br>`docs/research`      | Why the design is the way it is.                                                                                                                                                                                   |

## Development

- Check everything is ready. It tests one package at a time, as tests that wait on real sockets can time out when packages compete:

```bash
vp run ready
```

- Run the tests:

```bash
vp run -r test
```

- Build the monorepo:

```bash
vp run -r build
```

- Run an app's development server, such as the one with every demo:

```bash
vp run kitchen-sink-demo#dev
```

## Editor: Zed

`.zed/settings.json` uses language servers that come from two extensions. Zed doesn't install or suggest them from a project's settings, so install them yourself from Zed's Extensions page:

- **Oxc**: the `oxlint` and `oxfmt` servers, for lint while typing and format on save. Without it, Zed flags both settings blocks as unknown properties, and nothing formats on save.
- **TypeScript Language Server** (`tsgo`): TypeScript 7's own language server, `typescript-ls`, pinned to the project's TypeScript so Zed reports what `vp check` does. Zed's default, vtsls, is turned off for TypeScript, so without this extension TypeScript files get no type checking.

CSS files run Zed's built-in Tailwind language server in place of the default CSS one, which flags Tailwind v4's `@source`, `@theme` and `@custom-variant` as unknown at-rules. It needs no extension.

## Deploy

Every push to `main` runs `vp run ready`, and if it passes, deploys `apps/kitchen-sink-demo` to <https://kitchen-sink-demo.patcon.workers.dev> (`.github/workflows/deploy.yml`). Pull requests run the same checks without deploying. It needs the repo secrets `CLOUDFLARE_API_TOKEN` (Workers edit and R2 edit) and `CLOUDFLARE_ACCOUNT_ID`, and R2 enabled on that account. The job builds arrivals' jungle sounds from Wikimedia Commons and caches the recordings between runs. If Commons rate-limits a run, rerun it: each run keeps what it fetched.

A push that only changes docs (Markdown files, `docs/`, `.zed/`, `.claude/`, `.agents/`) doesn't run the checks or deploy. To skip both for any other push, put `[skip ci]` in the commit message.
