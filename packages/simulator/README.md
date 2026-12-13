# simulator

Simulated participants for a demo: each one joins over its own WebSocket with a `sim-` connection id and acts until stopped. Ported from the playtest kit's `common/simulation`.

| Import            | What                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------- |
| `simulator`       | `newSimId()`, `isSimId()`, `randomDelay()`, `SimCrowd`, `crowdsByKey()`, `connectAgent()` |
| `simulator/react` | `useCrowd(crowd)`: a crowd's state, read without owning the crowd                         |

- A crowd belongs to the page, not to a component. `crowdsByKey(create)` keeps one per key, such as the session uuid, so sims keep running while the pane that started them is hidden or swapped out, until Stop. Closing the page closes their sockets.
- `SimCrowd(build)` runs `start(n)`, `stop()` and `dispose()`. `build(id, events)` connects one sim and starts it acting; the crowd counts open sockets and actions from `events`.
- `connectAgent({ agent, name, query })` opens an Agents SDK connection as `useAgent` would, with the sim id as its connection id. Sims make calls with `call()`, which sends the same `rpc` frame a page does; a raw frame works too but the client logs a warning for every reply.
- Any page can tell sims from people with `isSimId(connectionId)`. Nothing here knows about the demo shell.
