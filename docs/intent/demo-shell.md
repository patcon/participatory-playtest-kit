# Intent: `/demo` shell

Confirmed 2026-12-11 via interview; reconnect behaviour decided 2026-12-11 after the prototype (`prototypes/demo-shell-proto`). Implementation: `packages/demo-shell`.

## Outcome

A statechart for `/:uuid/demo` that reacts to two inputs:

- **Device presence** — which devices are live on this session (desktop / phone), changing at any time.
- **App role manifest** — which of `front` / `participate` / `emcee` exist, which are marked `demo: true` (a stand-in rather than a real app screen), and which tool panes are available.

The shape of the flow never changes; missing roles only trim it (e.g. no swap button when only one phone role exists). With no custom `front`, the front view shows the demo name.

## Routing

- `/` redirects to `/:uuid/demo` (fresh uuid). Only `/demo` has the coordinating chrome.
- An app may mount the whole flow under a base path, such as `/counter`, so one site can host several demos, each with its own sessions. Every route here is then relative to it, the invite link included.
- `/:uuid/{front,participate,emcee}` are the plain realtime views. The app's own QR codes point there; joining that way bypasses the demo flow.
- Within the demo flow, the QR code and the Web Share link carry the inviting connection's id, so `/demo` knows "a phone joined from my QR" / "a desktop opened my share link".
- Live websocket connections are the source of truth. No explicit pairing step, no security.
- The session room owns the role assignment (which phone role the real phone holds). Every device follows it, and any desktop tab on the session may pair and swap. Swaps are absolute values, never toggles.

## Flows

- **Desktop, no phone yet:** full-screen QR + "I can't use a phone right now".
- **Phone, no desktop yet:** "desktop is better" screen, Web Share button ("send to your device"), and "I can't use a desktop right now".
- **Paired:** desktop shows front with one floating phone frame showing **emcee**. The first time a phone joins a session it starts as **participant** (its sensors are useful). After that it keeps its last role: a phone returning from a lock or app switch resumes the same role, and a swap made while it was away applies when it returns. The real phone and the frame always show different roles. Frame button group: swap (exchanges the two roles across devices), minimize, and a QR button (disabled while paired).
- **Desktop solo:** same front view with one frame; swap cycles the mock phone between participant and emcee. QR button stays available; scanning moves to paired. If the phone disconnects, the desktop drops back to solo and the QR button re-enables.
- **Phone solo:** the emcee view, which embeds front and participate, adapted to host the tool panes. Opening the share link on a desktop moves to paired.
- **Phone loses the desktop** (the desktop left, or the phone's own connection dropped): the phone falls back to phone solo, then re-pairs on its own when the connection returns. There is no grace period on either side: a dropped phone shows as gone right away.
- **Tool panes:** a movable, minimizable modal over the front view, tabbed when there are several. The simulator lives here.

## Out of scope

- The two-frame layout (both phone roles framed at once).
- "Phone disconnected" messages.
- Any demo chrome on the plain `/:uuid/{front,participate,emcee}` routes.
- People joining through the app's own QR codes.
- Shared multi-person rooms for one demo session.
