# Arrivals

People arriving fill the room. Every phone and the front brighten and swell in sound until the count reaches the threshold, when the room plays a finale and moves from Arriving to Activity.

## Sub-features

- `arrive-ready`: `Ready for Demo` counts a phone as ready.
- `arrive-threshold`: reaching the threshold moves the room to Activity by itself.
- `arrive-steps`: the emcee moves between the phases by hand.
- `arrive-config`: the emcee's `Tools`, `Configuration` tab: what counts, audio, visual, numbers.
- `arrive-reset`: `Reset demo` stops the sims and goes back to Arriving.

## How to get to it (user POV)

- Choose the arrivals demo on `/`, or open `/arrivals`.
- As a participant: `/arrivals/<uuid>/participate`.

## Driving it with control.sh

Preconditions: the baseline.

- **Open.** `url=$($C demo arrivals | tail -1)`. The emcee reads `0 connected · 0 ready` and `0 of 20`, on step `1 Arriving`.
- **Arrive as Ann.** `$C ab ann open "${url%demo}participate"`, then `$C ab ann find role button click --name "Ready for Demo"`. The emcee reads `1 connected · 1 ready`.
- **Lower the threshold.** `$C ab desktop find label Threshold fill 5; $C ab desktop press Enter`. The emcee reads `1 of 5`.
- **Fill the room.** `$C ab desktop fill 'input[aria-label=People]' 5; $C ab desktop press Tab; $C ab desktop find label "Over (seconds)" fill 2; $C ab desktop find role button click --name Start`. Within a few seconds the count reaches 5 and `$C ab desktop wait 'button[aria-label="Back to Arriving"]:enabled'` passes: the room is on Activity.
- **Reset.** `$C ab desktop find role button click --name "Reset demo"`, then `$C ab desktop wait 'button[aria-label="Next: Activity"]:enabled'`. The sims are gone and the step is Arriving; Ann still counts, and the threshold stays 5.
- **Fill it again.** Press `Start` with the same settings. The front holds the full count for about 3.5 s before the Activity card, as the first time, rather than jumping to it.
- **Proof.** `$C proof desktop arrivals/desktop; $C proof ann arrivals/ann`. Look at Ann's screenshot for the brightness.

## Gotchas

- The front has its own start screen with a `Ready for Demo` button. It only unlocks the front's sound and picture: the front never counts.
- `Back to Arriving` on a full room replays the finale and lands on Activity again at once. That's by design; use `Reset demo` to go back.
- The jungle sound is silent in dev until `uv run packages/features/arrivals/scripts/jungle/build.py` has been run once. It downloads from Wikimedia Commons and needs ffmpeg.
- The package README's behaviour checklist numbers everything this feature must do.
