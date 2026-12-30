# Kitchen sink verification map

The maintained source for verifying what users see. Read this, then the feature's own file.

## Baseline

- `$C` is `.agents/skills/verify-kitchen-sink/scripts/control.sh`, run from the repo root.
- `$C up` has succeeded and `$C doctor` has no `FAIL`.
- Each recipe starts its own session with `$C demo <feature>`, so recipes don't affect each other. Run at most two at once, under different device names, and close a recipe's browsers when it's done (`$C ab <device> close`): each device is a whole Chrome, and all the recipes at once overload the machine until waits time out.
- `F='[data-testid=phone-frame]'` is the phone frame on the demo page, showing the emcee at first.

## Conventions

- In a recipe, `desktop` is the demo page and other names are separate people. The names are free to change.
- Prefer roles and accessible names. Scope to a screen when a name repeats.
- Wait for the state a step names before the next step.
- `Failed to read: Resource temporarily unavailable` means the machine is overloaded and the command may still have run. Look at the page before repeating a tap.
- Record the feature and entry point with each piece of evidence, as in `$C proof desktop counter/swap`.
- Report a path you couldn't drive, with the command tried and what was missing. Never count it as verified through another path.

## Entry points every feature shares

- `/` lists the demos; each link opens `/<feature>`.
- `/<feature>` starts a session and opens `/<feature>/<uuid>/demo`.
- `/<feature>/<uuid>/{front,participate,emcee}` are the bare screens, as in a real event.
- The emcee's `Preview` shows a phone (looking on, or taking part as `emcee`) or the front.

## File shape

An H1 and one paragraph, then exactly four H2s: `Sub-features`, `How to get to it (user POV)`, `Driving it with control.sh` (starting with `Preconditions:`), and `Gotchas`. Keep implementation out.

## Features

- [Demo shell](./demo-shell.md): the list of demos, starting alone, pairing a phone, swapping roles, the shared theme.
- [Counter](./counter.md): the simplest room; one count everyone adds to and the emcee resets. The smoke test.
- [Arrivals](./arrivals.md): the room fills until it moves on to the activity.
- [Seat map](./seat-map.md): people link up by entering each other's codes.
- [Matchmaking](./matchmaking.md): rounds that split people into groups to find each other.
- [Valence](./valence.md): every phone sends a value from −1 to +1, live.
- [Valence statements](./valence-statements.md): valence answered statement by statement, captured and exported.
- [Valence canvas](./valence-canvas.md): everyone's finger on one canvas, live on the front and on phones, each place also a value from −1 to +1.
- [Valence watch party](./valence-watch-party.md): a YouTube video on the front that plays only while enough people keep a finger down.
- [Image canvas](./image-canvas.md): everyone's finger on a picture the emcee picks from a grid, or adds.
