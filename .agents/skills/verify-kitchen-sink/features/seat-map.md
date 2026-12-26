# Seat map

Everyone's phone shows a four-digit code. Entering a neighbour's code links the two, and the front draws the room's map as it forms.

## Sub-features

- `seat-code`: each phone has a code of its own.
- `seat-link`: entering someone's code links both people, on every screen.
- `seat-refuse`: your own code, an unknown one, or one already linked says so and adds nothing.
- `seat-sims`: a grid of sims seated around the person enters codes over time, with toasts naming the codes nearby.
- `seat-reset`: the emcee clears the links.

## How to get to it (user POV)

- Choose `Seat Mapping` on `/`, or open `/seat-map`.
- As a participant: `/seat-map/<uuid>/participate`.

## Driving it with control.sh

Preconditions: the baseline.

- **Open and join twice.** `url=$($C demo seat-map | tail -1); for p in bo cy; do $C ab $p open "${url%demo}participate"; $C ab $p wait '[aria-label=Connected]'; done`. The front reads `2 people · 0 links`.
- **Read Cy's code.** `code=$($C ab cy get text '[data-testid=my-code]')`. Four digits.
- **Bo enters it.** `for d in $(echo "$code" | fold -w1); do $C ab bo find role button click --name "$d"; done; $C ab bo wait --text "Linked with $code"`. Cy's screen reads `1 link`, and the front and emcee read `2 people · 1 link`.
- **Enter it again.** Repeat the last loop. Bo's screen says `Already linked with <code>`, and the count stays at 1 link.
- **Reset.** `$C ab desktop find role button click --name Reset; $C ab desktop wait --text "2 people · 0 links"`.
- **Proof.** Before the reset: `$C proof desktop seat-map/desktop; $C proof bo seat-map/bo`. Look at the front's screenshot for the drawn link.

## Gotchas

- The code is sent on the fourth digit; there's no enter key. The digits then clear.
- The `Linked with` message fades. Wait for it straight after the last digit.
- `Reset` (emcee) and `Reset demo` (Demo Tools, which also stops the sims) are different buttons.
