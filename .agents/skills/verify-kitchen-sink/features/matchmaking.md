# Matchmaking

The emcee splits everyone who's ready into groups. Each phone gets a cue its group shares, people find each other and say so, and then the room moves on to an activity.

## Sub-features

- `match-lobby`: phones get ready, and the emcee sees how the room would divide.
- `match-round`: starting gives each group its own cue.
- `match-found`: people mark their group found, and the front and progress follow.
- `match-activity`: the emcee starts and ends the activity, back to the lobby.
- `match-config`: the emcee's `Tools`: `Configuration` (algorithm, cue), `Front` (colours) and `Audio` (the front's sounds).
- `match-room-sounds`: with the front's sound button on, someone arriving, someone away for 5 seconds (once `Leaving` has a sound; it starts on `None`) and each person who joins others found in their group have a sound there, but not in the emcee's preview.

## How to get to it (user POV)

- Choose the matchmaking demo on `/`, or open `/matchmaking`.
- As a participant: `/matchmaking/<uuid>/participate`.

## Driving it with control.sh

Preconditions: the baseline.

- **Fill the lobby.** `$C demo matchmaking; $C ab desktop find role button click --name Start; $C ab desktop wait --text "7 ready"`. The split reads `7 ready, 2 groups of 4, 3`, and the front `7 people, 0 found their group`.
- **Start.** `$C ab desktop find role button click --name "Start matchmaking"; $C ab desktop wait --text "Round 1"`. The emcee reads `0 of 7` under `People found`.
- **See the groups.** `$C ab desktop find role tab click --name Participants; $C ab desktop snapshot -s '[role=tabpanel]'`. Each sim is `looking`, and everyone in a group has the same colour.
- **Find.** `$C ab desktop find role button click --name "Found them"`. That sim reads `found`. The others find theirs by themselves, and `People found` climbs to `7 of 7`.
- **Activity and back.** `$C ab desktop find role button click --name "Start activity"; $C ab desktop wait --text "Round 1 · Activity"; $C ab desktop find role button click --name "End activity"; $C ab desktop wait --text "7 ready"`.
- **A real phone.** Open `${url%demo}participate` as another device, press `Ready for Demo` before `Start matchmaking`, and check its cue against `Participants`.
- **Proof.** `$C proof desktop matchmaking/round` during the round.

## Gotchas

- `Start` (sims, in Demo Tools) and `Start matchmaking` (emcee) are different buttons, and names match by substring: once `Start` is disabled or the tab has changed, give the full name.
- `Start matchmaking` with too few ready looks disabled, and says why in a popover when pressed.
- `Start activity` never waits for everyone to be found.
- Sims act on their own, so exact mid-round counts move between two looks.
- The birdsong and haptic cues can't be proven here; colour can, from the screenshot.
