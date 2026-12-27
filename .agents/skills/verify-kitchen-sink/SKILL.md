---
name: verify-kitchen-sink
description: Launch and drive this repo's real app (apps/kitchen-sink-demo, the web demos of counter, arrivals, seat-map, matchmaking, valence, valence-statements, valence-canvas and image-canvas) in a browser, as several people on several devices, and capture evidence. Use to prove a change to a feature, the room, the demo shell or shared UI works for a user, to reproduce a UI bug, or whenever asked to run, check or screenshot the app.
---

# Verify the kitchen sink

`apps/kitchen-sink-demo` is the deployed site: every feature's demo on one origin. Each feature runs in a room (a Durable Object) named by a session uuid, seen from three roles: **front** (the shared screen), **participate** (a phone) and **emcee** (the host's phone). Verify here whatever feature package you changed. The `-app` and other `-demo` apps are thin wrappers of the same packages.

Everything goes through one script. Set this at the start of each shell call, from the repo root:

```sh
C=.agents/skills/verify-kitchen-sink/scripts/control.sh
$C            # lists its commands
```

It drives browsers with the `agent-browser` CLI, which the user chose for this repo. Never use Claude in Chrome here, and don't fall back to Playwright: if `agent-browser` doesn't run, stop and ask. The script finds the binary itself, as the `agent-browser` mise shim on `PATH` fails without a default version. `AGENT_BROWSER=/path` overrides it.

## Launch

```sh
$C up
```

It packs the workspace packages, starts `vp dev` on `https://127.0.0.1:5391` (or the next free port), and returns once the page and the Worker both answer. That is ready: there are no migrations, seed data, env vars or sign-in. It prints `ready: <url>` and the run's evidence folder. If dependencies are missing, run `vp install` first.

**One instance per checkout.** Vite locks the app folder, and the dependency cache and room storage in it are shared. If someone else's dev server is running, `up` refuses: it's probably the user's, so don't drive it, stop it or pass `--bypass-lock`. Use a git worktree instead (`git worktree add --detach <dir>`, `vp install` there, run that copy's script). Instances in separate worktrees run side by side. A worktree has only committed files, so copy over the uncommitted change you're verifying, and this skill if it isn't committed.

## Doctor

```sh
$C doctor
```

Read-only. Checks the server is the one we started, the port is ours, the page and Worker answer, the packed packages aren't stale, and `agent-browser` runs. Exits 1 on any `FAIL`. Run it first whenever something looks off.

Edits to a feature, `packages/demos`, `packages/ui` or the app reload by themselves. `packages/room`, `packages/demo-shell` and `packages/simulator` are read from their packed `dist`: after editing one, run `$C rebuild` and reload the pages, or you verify the old code.

## Drive

```sh
url=$($C demo counter | tail -1)                    # fresh session on "desktop", past the QR screen, front and emcee connected
$C ab ann open "${url%demo}participate"             # a second person, in their own browser
$C ab ann wait '[aria-label=Connected]'
$C ab ann find role button click --name "+1"
$C ab desktop wait --text "1 taps"
```

- `ab <device> …` is `agent-browser` in that device's own browser. Any name makes a new one, with its own storage, so its own participant.
- `/<feature>` starts a fresh session at `/<feature>/<uuid>/demo`. The bare screens are `/<feature>/<uuid>/{front,participate,emcee}`.
- The demo page shows three things at once. Scope selectors to one, as names such as `Join`, `Reset` and `Connected` repeat:
  - Front: `[data-testid=front]`
  - Phone frame: `[data-testid=phone-frame]`, with `data-role=emcee` (at first) or `participate`; `[Swap roles]` changes it
  - Demo Tools: tabs, `Simulator` first, content in `[role=tabpanel]`
- `find role <role> click --name <name>` takes the first match on the page, and Demo Tools come before the front and the phone. For a repeated name, scope with CSS: `click '[data-testid=phone-frame] button[aria-label=Capture]'`.
- To look around: `$C ab desktop snapshot -s '[data-testid=phone-frame]'`. For more commands: `$C ab desktop skills get core`.
- After an action, wait for its result (`wait --text`, or `wait <css>`), never a fixed sleep. Never wait for network idle: the sockets stay open.
- The brackets in labels such as `[Swap roles]` are really on screen: the shell's copy is placeholder text.

[The feature map](features/README.md) has the recipe for each feature. Read it before driving one.

## Evidence

```sh
$C proof desktop counter-after-taps     # .aria.txt (URL and snapshot), .png, .errors.txt (page errors)
$C download desktop "Export JSON" responses.json
```

Evidence goes to `.audit/verify-kitchen-sink/<run>/`, which is gitignored, with `server.log` and `build.log`.

A proof:

- Takes the user's path: the controls on screen. Not `eval` into the page, a hand-made socket message or the test Workers. Sims are fine for a crowd, but prove a participant's own action with a real participant screen.
- Captures the state before, the action, and the state after, not only the last screen.
- Checks the change on a second screen too: a room change must reach the other roles. For persistence, reload the page and look again.
- Opens any downloaded file and checks what's in it.
- Has an empty `.errors.txt` and no new kind of message in `server.log` (as of December 2026, `tooltip… The trigger is a disabled button` warnings are normal).
- Look at the `.png` for canvases (the front's particles, traces and colours): a snapshot can't see them.

Nothing here is mocked: image canvas fetches its default pictures from their own sites the first time, so it needs the network. Report what you couldn't drive (below, and each feature's Gotchas) as not verified.

`$C tilt <device> <beta> <gamma>` holds a device at an angle through the browser's own sensor override ([valence](features/valence.md) has the poses). Report what it shows as simulated tilt.

**Not reachable from here:** a real phone's motion sensor and its permission prompt, vibration, sound as heard, wake locks, and scanning a QR code with a camera. `up` serves only this machine. For a real phone, ask the user to run `vp run kitchen-sink-demo#dev`.

## Cleanup

```sh
$C down
```

Closes this run's browsers and stops the process group `up` started, nothing else, then lists the evidence it kept. Run it after a failed attempt too. Never kill by process name: the user may have a dev server of their own.

Rooms are left in `apps/kitchen-sink-demo/.cloudflare/state`, which the user's own dev sessions share. Leave that folder alone; each run uses new uuids, so old rooms never matter. If you made a worktree, copy its evidence out before removing it.
