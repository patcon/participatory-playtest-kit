# demo-shell

Statechart for `/:uuid/demo`: `demoShellMachine` holds the modes, and `deriveLayout()` turns a snapshot plus the app's role manifest into what each screen shows. See [the intent doc](../../docs/intent/demo-shell.md).

The machine does no networking. A socket layer feeds it presence events from the session room, and forwards the swaps it emits back to the room.

## What the room must do

- **Send a roster on connect.** It carries the room's current assignment and every live connection. The socket layer turns that into `session.assigned` followed by one `peer.joined` per connection, so a device that connects late, or reconnects, catches up.
- **Name every connection.** `peer.joined` and `peer.left` carry the connection id. The machine stays paired while any counterpart connection is live, so a late close from a replaced connection doesn't unpair it.
- **Own the assignment.** On `session.swapRequested` the socket layer sends the new assignment to the room. The room stores it and forwards `session.assigned` to the other devices. Assignments are absolute values, never toggles, so a missed or repeated message can't leave two screens on the same role.
- **Start the first phone as participant.** When the first phone of a session joins, reset the assignment to `normal` and tell the connected desktops.
- **Report your own drops.** When the device's own socket closes, send `self.disconnected`. A paired phone then falls back to the phone-only session, and the roster pairs it again on reconnect.

## Socket pitfalls

These were found in `prototypes/demo-shell-proto`, where the measurements live.

- **Don't close presence sockets with 1008 or 4000–4999.** The agents client treats those codes as final and never reconnects, which leaves the page showing "paired" on a dead socket.
- **Set the protocol on https pages.** The client picks `ws` for localhost and private addresses such as 192.168.x, so an https page on a LAN gets its socket blocked as mixed content. Pass `protocol: location.protocol === "https:" ? "wss" : "ws"`.
- **Expect locked Android phones to flap.** Android Chrome drops the socket 5–8 s after the phone locks. While locked, it keeps reconnecting about every 15 s for a few seconds at a time, then the page freezes. The desktop goes solo and back each time. This was accepted: no grace period.
- **Browser offline emulation doesn't close sockets.** Chrome's emulated offline (DevTools or CDP) holds an open websocket and queues its messages. Test drops by closing the socket or killing the page instead.
