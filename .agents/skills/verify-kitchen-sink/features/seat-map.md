# Seat map

Everyone's phone shows a four-digit code. Entering a neighbour's code links the two, and the front draws the room's map as it forms. Then the emcee steps on to scrubbing: a circle swept over the front's map lights up the phones under it.

## Sub-features

- `seat-code`: each phone has a code of its own.
- `seat-link`: entering someone's code links both people, on every screen.
- `seat-room-sounds`: with the front's sound button on, someone arriving, someone away for 5 seconds (once `Leaving` has a sound; it starts on `None`) and each new link have a sound there, but not in the emcee's preview. The tools drawer's `Audio` picks each, or `None`.
- `seat-refuse`: your own code, an unknown one, or one already linked says so and adds nothing.
- `seat-sims`: sims seated around the person in the room chosen in the `Simulator` pane (a theatre, a staggered one or loose rows, with a share of empty chairs) enter codes over time, with toasts naming the codes nearby. The pane's `Room view`, closed at first, draws the room from above, to compare the front's map with.
- `seat-spread`: the front or the emcee spreads the largest group out as a room seen in perspective, narrower and smaller toward the top, then flips or turns it to match the room.
- `seat-poke`: a phone's `Show me on the map` turns its point on the front amber, only while it's pressed.
- `seat-clear`: the emcee takes those who've left off the front; one who rejoins is back with their links.
- `seat-reset`: the emcee clears the links.
- `seat-step`: the emcee's page steps between `Mapping` and `Scrubbing`, which needs a spread map. The page shows the current step's controls, the tools drawer both steps'.
- `seat-scrub`: while scrubbing, a mouse over the front, or a finger dragged on it, has a circle lying on the map. Phones go from black to the colour by how near its centre they are, and the front's nodes with them.
- `seat-sound`: with `Sound` on, phones play the sound picked under `Phones play`, louder or busier the more they're lit, or offer `Tap for sound` first.
- `seat-haptics`: with `Haptics` on, phones vibrate more strongly the more they're lit. One that can't (or opened with `?haptics=sound`) buzzes out loud, unless `Sound` is on. An untapped one offers `Tap to feel it`. A browser on a computer has no motor: record `navigator.vibrate`'s calls.

## How to get to it (user POV)

- Choose `Seat Mapping` on `/`, or open `/seat-map`.
- As a participant: `/seat-map/<uuid>/participate`.

## Driving it with control.sh

Preconditions: the baseline.

- **Open and join twice.** `url=$($C demo seat-map | tail -1); for p in bo cy; do $C ab $p open "${url%demo}participate"; $C ab $p wait '[aria-label=Connected]'; done`. The front reads `2 people · 0 links`.
- **Read Cy's code.** `code=$($C ab cy get text '[data-testid=my-code]')`. Four digits.
- **Bo enters it.** `for d in $(echo "$code" | fold -w1); do $C ab bo find role button click --name "$d"; done; $C ab bo wait --text "Linked with $code"`. Cy's screen reads `1 link`, and the front and emcee read `2 people · 1 link`.
- **Enter it again.** Repeat the last loop. Bo's screen says `Already linked with <code>`, and the count stays at 1 link.
- **Spread out.** Needs four people linked together, so before the reset join two more and link all four in a row: `for p in di ed; do $C ab $p open "${url%demo}participate"; $C ab $p wait '[aria-label=Connected]'; done`, then have Di enter Cy's code and Ed enter Di's, as Bo did. Until the third link, `Spread out` is disabled. Then open the front alone, `$C ab front open "${url%demo}front"`, and `$C ab front find role button click --name "Spread out"`. The four glide out into a row across the screen, clear of its edges, anyone further back smaller.
- **Flip and turn.** `for b in "Flip horizontally" "Flip vertically" "Turn a quarter"; do $C ab front find role button click --name "$b"; sleep 1; $C proof front "seat-map/${b// /-}"; done`. Each screenshot shows the last one's map mirrored left to right, mirrored top to bottom, then turned clockwise. The emcee's page has the same four buttons above `Reset connections`, and they move the front's map too. For a map with rows and columns to check, run the sims (`seat-sims`) first.
- **Poke.** `$C ab bo focus 'button:has-text("Show me on the map")'; $C ab bo keydown " "; $C ab front wait '[data-testid=poke]'`. The point stays amber until `$C ab bo keyup " "`, then goes back at once.
- **Clear the inactive.** Close a linked phone (`$C ab bo close`): its point greys. `$C ab emcee find role button click --name "Reset participants"` (on `/emcee` alone) and it flies off the front, and its links go from the count. If it held a corner of a spread map, the rest spread out again. Rejoining as the same participant needs the same tab, so use the phone frame: `[Swap roles]` away and back.
- **Step to scrubbing.** With the map spread out, on `/emcee` alone: `$C ab emcee open "${url%demo}emcee"; $C ab emcee find role button click --name "Next: Scrubbing"`. Before the spread, that button is disabled and the page says to spread the map out first. The front's map buttons go, and every phone turns black: `$C ab bo wait '[data-testid=scrub-screen]'`.
- **Scrub.** `$C ab front get box '[data-testid=stage]'` gives the map's place on the front. Move over a corner's point, `$C ab front mouse move <x> <y>`, and look at the front: a flattened circle round the pointer, black in light mode and white in dark, and the grey points under it coloured. The colour is also in a swatch beside the counts. The phone there is the most lit, and `$C ab bo get attr '[data-testid=scrub-screen]' data-level` reads 0 to 1. Move away and it falls back to `0.00`. Move onto the front's header and the circle goes.
- **Colour and sound.** On `/emcee`, press `Blue`, then pick a sound under `Phones play`, which turns `Sound` on: lit phones turn blue, and one that hasn't been tapped shows `Tap for sound`. `Steady tone` and `Soft pulse` have pitch buttons too. The gear's `Scrubbing` tool has the same controls, and custom colour, pitch, max volume, circle size, edge fade and glide.
- **Not on the map.** Open one more phone, linked to no one: it's black and says `You're not on the map`.
- **Preview.** While scrubbing, the emcee's `Preview` opens on the front, and dragging there scrubs too. As the observer, it's a black phone.
- **Back to mapping.** `$C ab emcee find role button click --name "Back to Mapping"`. Phones show their codes again. Resetting the connections while scrubbing does the same.
- **Reset.** `$C ab desktop find role button click --name "Reset connections"; $C ab desktop find role button click --name Reset --exact; $C ab desktop wait --text "4 people · 0 links"` (2 people, if you skipped spreading out).
- **Proof.** Before the reset: `$C proof desktop seat-map/desktop; $C proof bo seat-map/bo`. Look at the front's screenshot for the drawn link.

## Gotchas

- The emcee's tools drawer holds the page's controls again. If a click by name finds two, scope it to `main`.
- `Next: Scrubbing` stays disabled until a front is open to say which way round the map goes.
- The emcee's two resets ask first: press `Reset` in the dialog that opens.
- `/demo` shows the front and the emcee together, so it has two of each map button. Open `/front` or `/emcee` alone to click one by name.
- The flip and turn buttons are disabled until the map has been spread out, and again after a reset.
- The code is sent on the fourth digit; there's no enter key. The digits then clear.
- The `Linked with` message fades. Wait for it straight after the last digit.
- `Reset connections` (emcee) and `Reset demo` (Demo Tools, which also stops the sims) are different buttons.
