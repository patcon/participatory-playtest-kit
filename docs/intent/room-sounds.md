# Intent: room sounds

Talked through on 2026-12-30 and 31. The front can have a sound for someone arriving, someone leaving, and people linking, first in the seat map and matchmaking. The user chose from a throwaway page of sounds made in code.

## Outcome

- The emcee's tools drawer has an Audio tab with a select for each of Arriving, Leaving and Linking. Each offers None and six sounds. Wood for arriving, None for leaving and Snap for linking are the defaults.
- The front plays them once its sound button has been pressed. The emcee's preview of the front never plays.

## Decisions

- **The Audio tab describes the room's sounds, not the front's.** The user wants sound to stop belonging to a screen, and later to choose between the front and the phones in the room. So what happened (`Happening`: what, and to whom), what it sounds like (`SoundChoices`, in the feature's state) and who plays it (the screen that calls `useRoomSounds`) are apart. Playing on phones changes only the last: a phone passes what happened to its own person.
- **No routing yet.** A "Play on" select, as valence's Audio tool has, comes with the first second place to play.
- **Arriving and leaving are picked apart,** so there can be one without the other, though each pair of sounds is made to match.
- **Someone has left after 5 seconds away.** Phones lock and reload, and a sound each time would say people were leaving when they weren't.
- **A sound plays exactly as its event happens, or not at all.** The user's rule, 2026-12-31, after hearing near-simultaneous sounds wait their turn: the delay and the stacking sounded strange. The number of sounds needn't match the number of events.
- **The drawing sets off the sound.** The user's ask, 2026-12-31: sound and animation stay in sync, and linking sounds as the dots snap together. Measured on the layout, a pair takes about 6 frames to meet and someone joining a group 10 or more, and a new dot is off the stage for its first 3 to 8, so neither the event nor a fixed delay after it matches. A sound for leaving still waits for the 5 seconds.
- **Matchmaking has one link sound for each person who joins others found in their group,** not one for each pair, which would be six for a group of four.
- **Apart from `valence-audio`,** whose sounds go on and follow a value. These are short, and set off by something happening.

## Tried and left out

- **Sounds that follow progress toward a total**, such as each link higher than the last, or a chord that fills out, and a flourish at the end. The user left them out for now. Matchmaking has a total (people found, of those in groups). The seat map doesn't: the room doesn't know how many neighbours each person has.
