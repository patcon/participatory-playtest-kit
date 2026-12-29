# demo-shell

Statechart for `/:uuid/demo`: `demoShellMachine` holds the modes, and `deriveLayout()` turns a snapshot plus the app's role manifest into what each screen shows. See [the intent doc](../../docs/intent/demo-shell.md).

The machine does no networking. A socket layer feeds it presence events from the session room, and forwards the swaps it emits back to the room.

| Import                           | What                                                                               | Runs in  |
| -------------------------------- | ---------------------------------------------------------------------------------- | -------- |
| `demo-shell`                     | `demoShellMachine`, `deriveLayout()`                                               | anywhere |
| `@workspace/demo-shell/protocol` | zod schemas for every room and device message                                      | anywhere |
| `@workspace/demo-shell/room`     | `DemoRoom` (the session room) and `routeDemoRoom(request, ctx.exports.DemoRoom)`   | Worker   |
| `@workspace/demo-shell/client`   | `connectDemoSession()`: the machine plus its socket layer                          | browser  |
| `@workspace/demo-shell/react`    | `<DemoApp manifest base>`: the routes and every shell screen, from `@workspace/ui` | browser  |

`@workspace/demo-shell/react` renders only from `deriveLayout(snapshot)`. The app hands it a `DemoManifest`: each role and tool pane with the component that renders it, given the session uuid, and optionally an `overlay` rendered beside the shell on `/:uuid/demo` only. `/` opens a fresh `/:uuid/demo`; `/:uuid/{front,participate,emcee}` render the bare views. On `/demo` the shell gives the views fixed pids, `person` for the participant and `emcee` for the emcee's preview, so each follows a swap between devices. A bare view gets none, so whoever scans a QR code to `/participate` is a new participant. `base` mounts all of it under a path instead, such as `/counter`, so one site can host several demos: `/counter` opens a fresh `/counter/:uuid/demo`, the invite link points there, and any path outside `base` is not found. `route()` and `demoPath()` in `src/routes.ts` are the one place these paths are read and built. All shell copy and the demo badge are placeholders in `src/react/placeholders.tsx`. One dev switch reads the URL: `?ff=phone|desktop` overrides form-factor detection. Apps need `@source` for this package's `src` in their Tailwind CSS; `@workspace/ui`'s globals.css has it.

`tests/room.test.ts`, `tests/client.test.ts` and `tests/replay.test.ts` run the room on real WebSockets through `@cloudflare/test-server`. The package's test script (`vp run test`) builds the fixture Worker in `tests/worker` first.

## What the room must do

- **Send a roster on connect.** It carries the room's current assignment and every live connection. The socket layer turns that into `session.assigned` followed by one `peer.joined` per connection, so a device that connects late, or reconnects, catches up.
- **Name every connection.** `peer.joined` and `peer.left` carry the connection id. The machine stays paired while any counterpart connection is live, so a late close from a replaced connection doesn't unpair it.
- **Own the assignment.** On `session.swapRequested` the socket layer sends the new assignment to the room. The room stores it and sends it back to every device, the sender included, so concurrent swaps and a swap sent before a reconnect's roster still converge. Assignments are absolute values, never toggles, so a missed or repeated message can't leave two screens on the same role. It lives in `ctx.storage.kv`, which survives the room sleeping (`tests/sleep.test.ts`).
- **Own the theme.** `light` or `dark`, one for the whole session. It's in the roster, and a `demo.theme` from any device is stored and sent back to every device as `demo.themed`, the sender included, like the assignment. The shell sets `.dark` on `<html>` from it and hands it to `@workspace/ui`'s `ThemeProvider`, so an `EmceeLayout` shows a toggle in its header; the Demo Tools bar has one too. The plain routes have no room, so no toggle and no theme. Each browser also keeps the last theme it saw for a session in `localStorage` under `demo-shell.theme:<uuid>`, and the machine starts from it; an app's `index.html` should read that key in a blocking `<script>` and set `.dark` before first paint, as `apps/kitchen-sink-demo/index.html` does, so a reload doesn't flash light.
- **Start the first phone as participant.** When the first phone of a session joins, reset the assignment to `normal` and tell the connected desktops.
- **Report your own drops.** When the device's own socket closes, send `self.disconnected`. A paired phone then falls back to the phone-only session, and the roster pairs it again on reconnect.

## Socket pitfalls

These were found in `prototypes/demo-shell-proto`, where the measurements live.

- **Don't close presence sockets with 1008 or 4000–4999.** The agents client treats those codes as final and never reconnects, which leaves the page showing "paired" on a dead socket.
- **Set the protocol on https pages.** The client picks `ws` for localhost and private addresses such as 192.168.x, so an https page on a LAN gets its socket blocked as mixed content. Pass `protocol: location.protocol === "https:" ? "wss" : "ws"`.
- **Expect locked Android phones to flap.** Android Chrome drops the socket 5–8 s after the phone locks. While locked, it keeps reconnecting about every 15 s for a few seconds at a time, then the page freezes. The desktop goes solo and back each time. This was accepted: no grace period.
- **Answer the close frame in the room.** Under workerd the room's `onClose` must call `close()` back; until then the device never gets its close event.
- **Browser offline emulation doesn't close sockets.** Chrome's emulated offline (DevTools or CDP) holds an open websocket and queues its messages. Test drops by closing the socket or killing the page instead.
