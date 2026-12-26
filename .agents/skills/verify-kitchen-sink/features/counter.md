# Counter

One shared count: every participant's `+1` adds to it, the front and emcee see the total and who's here, and the emcee resets it.

## Sub-features

- `count-tap`: a tap raises that person's own count, and the total everywhere.
- `count-sims`: simulated people join and tap.
- `count-roster`: the emcee's list shows each person's taps, and those who left.
- `count-reset`: the emcee puts everyone back to 0.

## How to get to it (user POV)

- Choose `Counter` on `/`, or open `/counter`.
- As a participant: `/counter/<uuid>/participate`, or the phone frame after `[Swap roles]`.

## Driving it with control.sh

Preconditions: the baseline.

- **Open.** `url=$($C demo counter | tail -1)`. The front reads `Shared counter` and `0`; the emcee reads `0 people` and `0 taps`.
- **Join as Ann.** `$C ab ann open "${url%demo}participate"; $C ab ann wait '[aria-label=Connected]'`. The emcee reads `1 person`.
- **Tap twice.** `$C ab ann find role button click --name "+1"`, two times. Ann's screen reads `2`; `$C ab desktop wait --text "2 taps"`, and `$C ab desktop get text '[data-testid=front] output'` is `2`.
- **Reset.** `$C ab desktop find role button click --name Reset; $C ab desktop wait --text "0 taps"`. The front and Ann (`$C ab ann get text output`) are back at `0`.
- **Sims.** `$C ab desktop find role button click --name Start; $C ab desktop wait --text "10 sims"`. The count climbs by itself. `Stop` removes them; the emcee still lists them, greyed.
- **Proof.** `$C proof desktop counter/desktop; $C proof ann counter/ann`.

## Gotchas

- The total always reads `taps`, so `1 taps` is right.
- With sims running the total keeps moving. Prove exact counts without them.
- `Demo Tool` and the emcee's `Emcee Tool` are stand-ins, with nothing to verify.
