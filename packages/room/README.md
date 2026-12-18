# room

A session room that runs one feature. A feature is a pure value: its state, a `reduce` that folds the room's events into that state, the actions each role may send, the view each role gets, and any stream channels its participants send samples on. The room owns everything else: connections, who each participant is, storage, and the wire. See [the intent doc](../../docs/intent/feature-room.md) for why.

| Import                   | What                                                                                                                                                                                                                                                                                                                      | Runs in  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `room`                   | `Feature`, `RoomEvent`, `RoomContext`, `Next`, `StreamsOf`, `StreamSample`, and the wire protocol (`ConnectQuery`, `ServerMessage`, `ACT`, `PONG`, `answerPing`, `sampleFrame`)                                                                                                                                           | anywhere |
| `@workspace/room/server` | `featureRoom(feature)`, the feature's Agent class, and `routeRoom(request, feature, ctx.exports.X)`                                                                                                                                                                                                                       | Worker   |
| `@workspace/room/client` | `connectRoom({ feature, session, role, pid })`: one screen's connection, as a store, with its `sample` and `streams`                                                                                                                                                                                                      | browser  |
| `@workspace/room/react`  | `useRoom(feature, session, role, pid?)`: `{ status, view, act, sample, streams }`; `useStream(streams, channel)`                                                                                                                                                                                                          | browser  |
| `@workspace/room/sims`   | `connectSims(feature, session, { views })`: sims' sockets, each its own participant asking for no views, or with `views: true` its participant view; `roomCrowd({ connect, policy })`, whose sims act; `streamCrowd({ connect, policy, onMessage })`, whose sims send samples and hand what the room sends to `onMessage` | browser  |

## A feature

```ts
export const counter: Feature<CounterTypes> = {
	name: "counter", // the room is at /agents/counter/:session
	initial: { count: 0, taps: {} },
	actions: { participant: IncrementSchema, emcee: ResetSchema },
	reduce(state, event, { present }) { ... return { state, prune? } },
	views: { participant: (state, me) => ..., emcee: (state, room) => ..., front: (state, room) => ... },
};
export class Counter extends featureRoom(counter) {}
```

`packages/features/counter/src/feature.ts` is the working example.

## Roles and identity

- Three roles: `participant`, `emcee`, and `front`. A screen sends its role on the connect query.
- Only `participant` and `emcee` can act. `feature.actions` has a schema for each, and the type gives `front` none. The room parses every action against the sender's role and rejects anything else, so a stray client gets an error back.
- A participant is its `pid`, not its connection. A screen sends `pid` on the connect query, or the connection id stands in. Two devices with one `pid` are one participant: the demo connects as `pid=person` on whichever device holds /participate, so a swap keeps the count.

## What the room does

- **Saves state, without syncing it.** `reduce`'s result goes to `setState`, which stores it in SQLite and keeps it across the room sleeping. `shouldSendProtocolMessages` is `false`, so no Agents state or identity frames go out. Each screen gets `{ type: "room.view", view }` instead, with only its own role's view, and a participant's view is its own.
- **Tells the feature who comes and goes.** A participant `joined` when its first screen connects and `left` when its last one closes. A reconnect that briefly holds two sockets for one `pid` joins once. `RoomContext.present` is everyone with a screen open now. Live sockets are the source of truth, so a feature keeps no `connected` flag of its own.
- **Prunes on request.** When `reduce` returns `prune: true`, such as on a reset, the room tells the feature `pruned` at once, and the feature forgets everyone not in `present`. Then the room pings every participant (`room.ping`). A participant that doesn't answer `room.pong` within 3 s is closed and `left`, and the room sends `pruned` again. This finds connections the runtime never saw close, so a feature never needs to tell a dropped participant from one that left. Anyone who leaves within those 3 s is forgotten too. `applyEvent` is that fold, pure, for a feature's tests. `connectRoom` and `answerPing` answer pings for you.
- **Takes every action through one callable.** `act(action)` is registered without decorator syntax, so this package builds without a decorator transform. The caller's promise rejects with the reason when the room refuses.

## Streams

A continuous input, such as a phone's valence about 20 times a second, isn't an action: it never goes through `reduce`, `setState` or the views. A feature declares its channels in `FeatureTypes["streams"]` and a schema for each in `feature.streams`:

```ts
export const valence: Feature<ValenceTypes> = {
	...
	streams: { valence: z.number().min(-1).max(1).nullable() },
};
```

- **Up.** A participant sends `sample(channel, value)`, a plain `{ type: "room.sample", channel, value }` frame: no reply, latest wins, never saved. The client sends its latest per channel again whenever the socket reopens, so a screen need only send on change. `useRoom`'s `sample` keeps its latest per channel too, for when React connects: a child's mount effect runs before its parent's `useRoom` subscribes, and what it sent then goes out once connected. The room parses the value against its channel's schema and ignores anything else, from any role, logging once per connection.
- **Kept on the connection.** Each socket's latest sample per channel is on its connection's attachment, with when it arrived, so a room that sleeps still knows a phone held still. A participant's value is its newest across its open screens. There's no separate roster.
- **Down.** The emcee and the front get `{ type: "room.stream", samples, left }`: the whole current set right after they connect, then only changes, batched at most every 50 ms. Apply `left` first, forgetting those participants' samples, then `samples`, by channel and pid. A participant is in `left` when it leaves, or when one of its screens closes, followed by what its other screens last sent. Participants and screens asking for no views get none.
- **Read.** `useRoom` gives `streams`, a store apart from the view, so a batch re-renders only what reads it: `useStream(streams, "valence")` is a `ReadonlyMap` from pid to its latest sample. Features don't read streams on the server yet: `RoomContext` has none.

## What it doesn't do yet

- No one-off signals (such as a haptic buzz), and no targeting by region. They are the next things a feature would bring.
- Views are sent whole on every change, to every screen. Fine for Counter. A feature whose views change many times a second would need throttling, or a stream.

## Socket pitfalls

The same as [demo-shell's](../demo-shell/README.md#socket-pitfalls): never close with 1008 or 4000–4999, set the protocol on https pages, and answer the close frame in `onClose`.
