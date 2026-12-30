# room

A session room that runs one feature. A feature is a pure value: its state, a `reduce` that folds the room's events into that state, the actions each role may send, the view each role gets, and any stream channels its participants, or its emcee and front, send samples on. The room owns everything else: connections, who each participant is, storage, and the wire. See [the intent doc](../../docs/intent/feature-room.md) for why.

| Import                   | What                                                                                                                                                                                                                                                                                                                                              | Runs in  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `room`                   | `Feature`, `RoomEvent`, `RoomContext`, `EventContext`, `Next`, `StreamsOf`, `HostStreamsOf`, `StreamSample`, `DerivedOf`, `ChannelsOf`, `Derivation`, `StreamHistory`, and the wire protocol (`ConnectQuery`, `ServerMessage`, `ACT`, `PONG`, `answerPing`, `sampleFrame`)                                                                        | anywhere |
| `@workspace/room/server` | `featureRoom(feature)`, the feature's Agent class, and `routeRoom(request, feature, ctx.exports.X)`                                                                                                                                                                                                                                               | Worker   |
| `@workspace/room/client` | `connectRoom({ feature, session, role, pid })`: one screen's connection, as a store, with its `id`, `sample`, `samples` and `streams`; `readStream(streams, channel)`, for a screen that draws every frame                                                                                                                                        | browser  |
| `@workspace/room/react`  | `useRoom(feature, session, role, pid?)`: `{ status, view, id, act, sample, samples, streams }`; `useStream(streams, channel)`                                                                                                                                                                                                                     | browser  |
| `@workspace/room/sims`   | `connectSims(feature, session, { views })`: sims' sockets, each its own participant asking for no views, or with `views: true` its participant view; `roomCrowd({ connect, policy })`, whose sims act; `streamCrowd({ connect, policy, onMessage })`, whose sims send samples, one frame a tick each, and hand what the room sends to `onMessage` | browser  |

`@workspace/room/testing` has `until(done, what)` and `sleep(ms)`, for tests that run a room.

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
- `participant` and `emcee` act, each with a schema in `feature.actions`. The front acts only in a feature that gives it actions: `front` in its types' `actions` and a `front` schema (valence's front starts and stops the sound); otherwise its `act` takes `never` and the room answers "This screen can't act." The room parses every action against the sender's role and rejects anything else, so a stray client gets an error back. `ActionOf<T, R>` names a role's actions, and `acted` events carry the role.
- A participant is its `pid`, not its connection. A screen sends `pid` on the connect query, or the connection id stands in. Two devices with one `pid` are one participant: the demo connects as `pid=person` on whichever `/demo` device holds the participant role, so a swap keeps the count.

## What the room does

- **Saves state, without syncing it.** `reduce`'s result goes to `setState`, which stores it in SQLite and keeps it across the room sleeping. A room saved before the feature's state had a key gets it from `initial` as it starts, so adding a setting doesn't break rooms already open. Only top-level keys: a change inside one, or to what one means, is the feature's to handle. `shouldSendProtocolMessages` is `false`, so no Agents state or identity frames go out. Each screen gets `{ type: "room.view", view }` instead, with only its own role's view, and a participant's view is its own. A screen is sent its view when it connects, then only when it differs from the last one it was sent.
- **Tells the feature who comes and goes.** A participant `joined` when its first screen connects and `left` when its last one closes. A reconnect that briefly holds two sockets for one `pid` joins once. `RoomContext.present` is everyone with a screen open now. Live sockets are the source of truth, so a feature keeps no `connected` flag of its own.
- **Prunes on request.** When `reduce` returns `prune: true`, such as on a reset, the room tells the feature `pruned` at once, and the feature forgets everyone not in `present`. Then the room pings every participant (`room.ping`). A participant that doesn't answer `room.pong` within 3 s is closed and `left`, and the room sends `pruned` again. This finds connections the runtime never saw close, so a feature never needs to tell a dropped participant from one that left. Anyone who leaves within those 3 s is forgotten too. `applyEvent` is that fold, pure, for a feature's tests. `connectRoom` and `answerPing` answer pings for you.
- **Takes every action through one callable.** `act(action)` is registered without decorator syntax, so nothing that loads this package needs a decorator transform. The caller's promise rejects with the reason when the room refuses.

## Streams

A continuous input, such as a phone's valence about 20 times a second, isn't an action: it never goes through `reduce`, `setState` or the views. A feature declares its channels in `FeatureTypes["streams"]` and a schema for each in `feature.streams`:

```ts
export const valence: Feature<ValenceTypes> = {
	...
	streams: { valence: z.number().min(-1).max(1).nullable() },
};
```

- **Up.** A participant sends `sample(channel, value)`, or `samples({ channel: value, ... })` for values that change together, as one plain `{ type: "room.sample", samples }` frame, its values by channel: no reply, latest wins, never saved. The client sends its latest per channel again whenever the socket reopens, so a screen need only send on change. `useRoom`'s `sample` keeps its latest per channel too, for when React connects: a child's mount effect runs before its parent's `useRoom` subscribes, and what it sent then goes out once connected. The room parses each value against its channel's schema, and leaves out any that don't fit. It ignores a frame with none left, or any other frame, from any role, logging once per connection.
- **Kept on the connection.** Each socket's latest sample per channel is on its connection's attachment, with when it arrived, so a room that sleeps still knows a phone held still. A participant's value is its newest across its open screens. There's no separate roster.
- **Down.** The emcee and the front get `{ type: "room.stream", samples, left, cleared?, whole? }`: the whole current set right after they connect, marked `whole`, which replaces what the screen had, then only changes, batched at most every 50 ms. For a change, apply `left` first, forgetting those participants' values on every channel, then `cleared`, forgetting one participant's value on one derived channel, then `samples`, by channel and pid. `samples` holds the derived channels' values too, under their own names. A participant is in `left` when it leaves, or when one of its screens closes, followed by what its other screens last sent. Screens asking for no views or no streams (`streams=none`, as sims do) get none.
- **To participants.** They get none either, unless the feature shares channels with them: `participantStreams(state)` names which, such as each other's cursors. They then get the same frames with only those channels. When a change of state shares more or fewer, every participant gets a `whole` frame at once. With N participants moving, a shared channel sends each of them N values a batch, so share only what phones show.
- **Read.** `useRoom` gives `streams`, a store apart from the view, so a batch re-renders only what reads it: `useStream(streams, "valence")` is a `ReadonlyMap` from pid to its latest sample, and `useStream(streams, "group")` the same for a derived channel. On the server, a feature reads a participant's recent samples through derived channels, and everyone's latest in `reduce` only, as `room.latest`, such as to save them. A sample alone never runs `reduce`.

### Host streams

The emcee and the front can send live samples too, such as where someone is pointing on the front's map. A feature declares those channels apart, in `FeatureTypes["hostStreams"]`, with a schema for each in `feature.hostStreams`:

```ts
export const seatMap: Feature<SeatMapTypes> = {
	...
	hostStreams: { pointer: PointerSchema },
	participantStreams: (state) => (isScrubbing(state) ? ["pointer"] : []),
};
```

- **The same `sample` and `samples`.** An emcee's or a front's take the host channels, and a participant's its own. A frame on the other side's channels is ignored, and logged once per connection.
- **By connection, not by `pid`.** Each value is under the connection id of the screen that sent it, so two fronts, or a front and the emcee's preview of it, never overwrite each other. `useRoom` and `connectRoom` give a screen its own `id`, the same when its socket reopens, to tell its own samples from others'.
- **Gone with the screen.** When a screen closes, its id is in the frame's `left`. If its socket has already reopened, the new one's value follows at once.
- **Down.** They go out in the same `room.stream` frames, to the emcee and the front, and to participants on the channels `participantStreams` names. They never reach `room.latest` or a derived channel: those read participants only.
- **Names.** A host stream can't share a participants' stream's name, nor a derived channel's: the type becomes a message saying so.

`tests/worker/pointers.ts` is the working example, with its behaviour tests in `tests/host-streams.test.ts`.

### Pokes

`pokeStream` is a ready-made channel for "this is me": `poke` is true while a participant holds their poke button, so screens showing everyone can light up their point. It's a stream, not an action or a one-off signal, because it's held: a poke ends if its phone leaves, and survives a reconnect. A feature opts in with `streams: PokeStream` in its types and `streams: pokeStream` in its value, or spread in with its other channels. Its phone shows `@workspace/ui`'s `PokeButton`, with `onPoke={(poking) => sample("poke", poking)}`, and its front reads `useStream(streams, "poke")`. The seat map is the working example.

## Derived channels

A value the room computes per participant from the recent history of the streams, such as a group from the last 30 s of valence. A feature declares each one's value in `FeatureTypes["derived"]` and how to compute it in `feature.derive`:

```ts
export const levels: Feature<LevelsTypes> = {
	...
	streams: { level: z.number() },
	derive: {
		mean: {
			from: ["level"], // the streams whose history it reads
			windowMs: 600, // how far back that history goes
			everyMs: 200, // the least time between two runs
			run: (history, now, previous) => new Map(...), // each participant's value, or none
		},
	},
};
```

- **History.** The room keeps every sample on a stream some derived channel reads, with when it arrived, in memory. `run` gets each `from` stream's samples by pid, oldest first: those within its window, and the one before, which says what the participant held when the window opened, since a screen sends only on change. A participant's history goes when its last screen closes.
- **When it runs.** Only when a stream batch goes out: once `everyMs` has passed since its last run, or at once when the batch has someone in `left`, so a leaver drops out. One skipped while samples it reads came in gets a batch of its own once it's due. There's no tick: a room where nothing moves doesn't recompute, so values stay as they were while the window would slide on.
- **Pure.** `run` must give the same result for the same `history`, `now` and `previous`. `previous` is the last run's values, without anyone who left since, so a feature can keep its values stable, such as a group's code.
- **Out.** Results go in the same `room.stream` frame as samples, to the emcee and the front, and only what changed. A participant still here whose value went is in `cleared`. A screen that connects gets the current values with the whole set. They're never saved and never go through `reduce` or the views.
- **Names.** A derived channel can't share a stream's name: `Feature["derive"]`'s type becomes a message saying so.
- **Sleep.** History is in memory, so a room that sleeps starts again from each participant's last sample, kept on its connection, and has a full window one window later. The first run after it wakes clears every participant it gives no value, since screens may still hold one from before.

`tests/worker/levels.ts` is the working example, with its behaviour tests in `tests/derive.test.ts`.

## Timers

A feature that needs something to happen at a set time, such as a countdown's end, keeps that time in its state and says so with `timerAt(state)`. The room reads it after every event and sends `reduce` a `timer` event then. Setting another time moves the timer, and `undefined` calls it off, so the state is the only record of it. `RoomContext.now` is the room's clock, for setting the time in `reduce` and for telling screens how long is left, as their own clocks can be off.

`timer` can come late: it's held in memory, and a room that was down at that time sends it once it's running again. Compare `now` with the time asked for if late is worse than never. Each time asked comes once.

`tests/worker/snaps.ts` is the working example, with its behaviour tests in `tests/timer.test.ts`.

## What it doesn't do yet

- No one-off signals (such as a haptic buzz), and no targeting by region. They are the next things a feature would bring.
- A view that changed is sent whole. Fine for Counter. A feature whose views change many times a second would need throttling, or a stream.

## Socket pitfalls

The same as [demo-shell's](../demo-shell/README.md#socket-pitfalls): never close with 1008 or 4000–4999, set the protocol on https pages, and answer the close frame in `onClose`.
