# simulator

Simulated participants for a demo: each one joins over its own WebSocket with a `sim-` connection id and acts until stopped. Ported from the playtest kit's `common/simulation`.

| Import                       | What                                                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `simulator`                  | `policyCrowd()`, `crowdsByKey()`, `SimCrowd`, `ConnectSim`, `newSimId()`, `isSimId()`, `randomDelay()`, `seededRng()` |
| `@workspace/simulator/react` | `useCrowd(crowd)`: a crowd's state, read without owning the crowd                                                     |

- A crowd belongs to the page, not to a component. `crowdsByKey(create)` keeps one per key, such as the session uuid, so sims keep running while the pane that started them is hidden or swapped out, until Stop. Closing the page closes their sockets.
- A feature writes a `SimPolicy`: given its own seeded `random` and its sim id, a function from the time since the sim was added to the crowd (ms) to the actions it takes then. It also gets the crowd's clock (`crowdMs`), the time since the crowd's first sim was added, the same for every sim and started again once the crowd empties, for sims that share a timeline. It sees no socket or timer, so a test can call it with made-up times.
- `policyCrowd({ connect, policy, send, joinAt?, seed?, clock? })` runs one policy for a whole crowd on one timer (`TICK_MS`, 100 ms). A sim acts only while its socket is open. The same seed gives each sim the same draws, in the order sims are added, and a `SimClock` lets tests step time by hand.
- `joinAt(random)` says when a sim's socket opens, in ms after it's added; without it, or at 0, the socket opens at start. A later join opens on the first tick at or past it. Its `random` is seeded the same as the policy's, so a policy that draws an arrival time first and a `joinAt` that does the same agree on it.
- `SimCrowd(build)`, which `policyCrowd` is built on, runs `start(n)`, `resize(n)`, `stop()` and `dispose()`. `resize` keeps the sims already in, adding new ones or taking the newest out, for a feature whose sims must stay put while the crowd changes, such as matchmaking's groups. `build(id, events)` connects one sim and starts it acting; the crowd counts open sockets and actions from `events`.
- Nothing here opens a socket: a crowd is given a `ConnectSim`, whose sockets `call` (a request the room answers) and `send` (a frame it doesn't). [`@workspace/room/sims`](../room/README.md) gives one for a feature's room, and `roomCrowd`, a `policyCrowd` whose sims act through the room. Each sim's `random` is `seededRng` from [`@workspace/datasets`](../datasets/README.md), which `simulator` passes on for a policy that seeds something of its own, such as a scene its whole crowd shares.
- Any page can tell sims from people with `isSimId(connectionId)`. Nothing here knows about the demo shell.
