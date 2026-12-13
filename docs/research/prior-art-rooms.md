# Prior art: rooms in the playtest kit and the reaction canvas

Read on 2026-12-13 for [the feature room design](../intent/feature-room.md). Both repos are the user's own earlier work.

- `~/repos/collective-intelligence-playtest-kit`: example apps, five of them with their own Agents SDK room and message protocol (valence remote, matchmaking, quizzes, arrivals, and a tally).
- `~/repos/polislike-partykit-reaction-canvas`: a reaction canvas on `partyserver` with 17 plugins in `plugins/`.

## What carried over

- **Pure logic behind a thin adapter.** The kit's `004-quizzes` keeps all room logic in a pure `reduce(state, event, rng)` with `viewFor` and `snapshotOf` selectors. Its `QuizRoom` Agent only turns socket events into reducer events. The reaction canvas does the same with a runtime-agnostic `Room` interface (`party/room.ts`) and a partyserver adapter (`party/worker.ts`), so room logic tests in node. `Feature.reduce` and `featureRoom` follow this split.
- **A feature is a bundle.** A canvas plugin is one folder: `index.ts` (metadata), `component.tsx` (the screen), `configModal.tsx` (emcee settings), and `server.ts` (room logic), registered in one list. A feature is the same bundle, with the emcee settings as the emcee's screen.
- **Identity is the person, not the socket.** The canvas reads `?userId=`, falls back to the connection id, and `sendToUser` reaches every connection of one user. That is the feature room's `pid`.
- **People see different things.** Many canvas plugins broadcast, but the emcee's tools aim at people: one user (`sendToUser`), a list (`targetUserIds`), or everyone in a reaction region (`targetRegion`). The kit's quiz and matchmaking rooms send each participant their own `view`. This is why the feature room sends each screen its own view and turns off Agents state sync.

## What it showed we hadn't planned for

- **Streams are a different kind of data.** Canvas cursors arrive about 20 times a second, and the room sends them out batched every 50 ms (`cursorBatch`), apart from plugin state. Features read the stream without owning it: `getCursorPositions()`, and targeting by region. A stream layer in the room is the likely shape. It isn't built yet.
- **Some messages are events, not state.** `pushHaptic`, voice-call signaling, and `startFlashTimer` happen once and are aimed at people. A view can't say "buzz now". This needs a second output from `reduce`. It isn't built yet.
- **Sims are programs on a tick.** Canvas sims implement `tick(tMs, dtMs)` with a seed, and run on an engine with a swappable clock and sink (`app/lib/simulation`). One connection can carry many sims (`simCursorBatch`), so 25 to 100 sims cost one message per tick.

## What to leave behind

- **One central union of every message.** `party/types.ts` has about 40 `ClientEvent` variants. Plugins get `onMessage(type: string, payload: unknown)` and return `true` when they handle it, so the first plugin to answer wins and the types say nothing. In the feature room, each feature owns its action schemas.
- **Hand-written sends and saves.** Plugins change state in place, call `ctx.broadcast(JSON.stringify(...))`, and must remember `persistState()`. With a pure `reduce`, the room saves and sends.
- **The base room knowing a feature.** The canvas's `server.ts` puts soccer's `ballState` in its snapshot.
- **Lifecycle hooks with no users.** Every plugin implements `onActivate` and `onDeactivate`, and only soccer's do anything.
- **A socket per panel.** Each canvas panel opens its own `usePartySocket` and parses JSON. A screen in the feature room calls `useRoom` once.
