# Valence statements

Valence with a playlist: the front shows one statement at a time, people answer with their phones, and the emcee captures everyone's value, which moves on to the next. The captured responses export as a dataset.

## Sub-features

- `st-stock`: a new demo session starts with four stock statements.
- `st-capture`: `Capture` saves everyone's value for the current statement and shows the next.
- `st-timer`: a capture after 3, 5 or 10 s, counted down on the front, which can be cancelled.
- `st-add`: the emcee adds statements, now, next or last. Also editing, moving and removing them.
- `st-restore`: the Data pane puts back removed stock statements.
- `st-export`: the responses download as JSON.

## How to get to it (user POV)

- Choose `Valence Gyro (Statements)` on `/`, or open `/valence-statements`.
- As a participant: `/valence-statements/<uuid>/participate`, the same remote as [Valence](./valence.md).
- Export from Demo Tools' `Data` tab, or the emcee's `Tools`, `Responses` tab.

## Driving it with control.sh

Preconditions: the baseline, and `F='[data-testid=phone-frame]'`.

- **Open.** `$C demo valence-statements`. The emcee lists four statements, the front shows the first (`If there hadn't been vandalism…`), and `Capture` is disabled.
- **Give it answers.** `$C ab desktop find role button click --name Start; $C ab desktop wait --text "20 phones"; $C ab desktop wait "$F button[aria-label=Capture]:enabled"`.
- **Capture.** `$C ab desktop click "$F button[aria-label=Capture]"; $C ab desktop wait "$F section[aria-label=Captured]"`. The emcee reads `Captured (1)` with `20 phones · mean …`, and the front shows the second statement (`Peaceful marches…`).
- **Timed capture.** `$C ab desktop find role radio click --name "3 s"; $C ab desktop click "$F button[aria-label=Capture]"; $C ab desktop wait "[data-testid=front] [aria-label^='Capturing in']"; $C ab desktop wait --text "Captured (2)"`. While it counts, the button is `Cancel capture`.
- **Add one now.** `$C ab desktop fill "$F [aria-label='New statement']" "Verify says hello"; $C ab desktop press Enter; $C ab desktop wait --text "Verify says hello"`. It shows on the front at once.
- **Export.** `$C ab desktop find role tab click --name Data; $C download desktop "Export JSON" responses.json`. The file has 20 `ids`, and a column per captured statement with 20 `values`.
- **Remove and restore.** `$C ab desktop click "$F button[aria-label^='Remove “I think the focus']"; $C ab desktop wait --text "4 statements, 3 in the playlist"; $C ab desktop find role button click --name "Add missing"; $C ab desktop wait --text "4 statements, 4 in the playlist"`.
- **Proof.** `$C proof desktop valence-statements/captured` after a capture, and the exported file.

## Gotchas

- `Capture` is off while no phone has a value, and rests for a second after each capture. Wait for `:enabled`.
- A capture can't be undone. Start a new session to try again.
- Restored statements go to the end of the playlist, not back to their old place.
- Only the demo starts with stock statements. The plain `valence-statements-app` starts empty.
- `Turn on the mic` dictates a statement, and needs a real microphone: not verified here.
