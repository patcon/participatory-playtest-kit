# Valence

Every phone is a remote sending a value from −1 to +1, by tilt or by touch. The front shows everyone's live, and the emcee sees each person and the mean.

## Sub-features

- `valence-touch`: a finger's height sets the value.
- `valence-tilt`: turning the phone sets it (`Flip`, `Invert`, `Spin`). Checked here with a simulated sensor.
- `valence-front`: a bar per phone with the mean, or the display the emcee picks in `Tools`, `Front` tab.
- `valence-roster`: the emcee's list of people, their values and groups.
- `valence-sims`: simulated phones in groups that move together.
- `valence-sound`: `Tools`, `Audio` tab, and the front's `Sound` button.

## How to get to it (user POV)

- Choose `Valence Gyroscope` on `/`, or open `/valence`.
- As a participant: `/valence/<uuid>/participate`; `?detection=touch` starts in touch mode.

## Driving it with control.sh

Preconditions: the baseline.

- **Open.** `url=$($C demo valence | tail -1)`. The front reads `0 phones`.
- **Join by touch.** `$C ab ann open "${url%demo}participate?detection=touch"; $C ab ann wait '[aria-label=Connected]'; $C ab ann find role button click --name "Tap to start"`. The screen says `Touch higher for +1, lower for −1`.
- **Press high.** `$C ab ann mouse move 400 100; $C ab ann mouse down; $C ab ann mouse move 400 150`. The front reads `1 phone` and a positive `Mean`, and the emcee shows the same value for that person.
- **Press low.** `$C ab ann mouse move 400 600`. The mean turns negative on both.
- **Let go.** `$C ab ann mouse up`.
- **Join by tilt.** `$C ab tia open "${url%demo}participate"; $C ab tia wait '[aria-label=Connected]'; $C ab tia find role button click --name "Tap to start"`. Close Ann first (`$C ab ann close`), so the mean is Tia's alone. Tia's screen says `Waiting for tilt readings…`, or after a moment `No tilt readings from this device.`
- **Tilt.** `$C tilt tia <beta> <gamma>` holds the phone at an angle. The front and emcee follow; wait for each, as in `$C tilt tia 0 0; $C ab desktop wait --text "Mean +1.00"`. Change the mode with `$C ab tia find role radio click --name Invert`.

  | Mode     | +1.00            | 0.00                  | −1.00                 |
  | -------- | ---------------- | --------------------- | --------------------- |
  | `Flip`   | `0 0` (face up)  | `90 0` (on edge)      | `179.9 0` (face down) |
  | `Invert` | `90 0` (upright) | `0 0` (flat)          | `-90 0` (upside down) |
  | `Spin`   | `80 0` (upright) | `0 -80` (on its side) | `-80 0` (upside down) |

- **Sims.** `$C ab desktop find role button click --name Start; $C ab desktop wait --text "20/20 connected"`. The front's bars and mean move.
- **Proof.** `$C proof desktop valence/pressed` while the mouse is down.

## Gotchas

- Report tilt as "simulated tilt". The browser sends the page real orientation events, but a pass says nothing about a real sensor's noise, or the motion permission an iPhone asks for.
- `beta` goes from −180 up to but not including 180, and `gamma` from −90 up to but not including 90. `0` reads `+0.00`.
- `Spin` has no value while the phone lies nearly flat, by design.
- The minus sign is `−` (U+2212), not a hyphen, in `Mean −0.41` and in labels.
- A phone that hasn't pressed or tilted is connected but has no value, so the front shows no mean.
- The displays other than bars are canvases: check them in the screenshot.
