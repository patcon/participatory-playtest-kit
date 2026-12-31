# room-sounds

Short sounds for what happens in a room: someone arriving, someone leaving, and people linking. All are made in Web Audio, with no recordings. It knows nothing of the room or any feature: the caller passes who's there, what links there are and where it draws them. For sound that goes on and follows a value, see [`valence-audio`](../valence-audio/README.md).

```sh
vp run @workspace/room-sounds#test
vp run @workspace/room-sounds#typecheck
```

| Import                            | File              | What                                                                                                                                                                                      |
| --------------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/room-sounds`          | `src/index.ts`    | `useRoomSounds`, which plays them on a screen; `useSoundSwitch` and `SoundButton`, to turn that screen's sound on; `SoundFields`, the emcee's Audio tool.                                 |
| `@workspace/room-sounds/settings` | `src/settings.ts` | `SoundChoices` and `SoundChoicesSchema`, for a feature's state, and `DEFAULT_SOUNDS`: Wood for arriving, none for leaving, Snap for linking. No React or Web Audio, for a server to load. |
| `@workspace/room-sounds/play`     | `src/play.ts`     | `playSound`, for one sound into any audio context, such as a video's.                                                                                                                     |

It's in four parts, so that where sounds play can change without the rest ([why](../../docs/intent/room-sounds.md)):

- **What happened.** `src/watch.ts` compares each look at the room with the last, and gives `Happening`s: what, and to whom, never on which screen. What's there at the first look didn't just happen. Someone has left once they've been away 5 seconds, so a reload or a lost connection is silent, for them and for their links. Pure and tested.
- **When it's seen.** `src/drawn.ts` holds each back until the screen draws it: an arrival until its dot is on the stage, a link until its dots meet, or stop as near as they'll get. So sound and picture stay together however slowly the screen draws. Pure and tested. Link sounds are strongest at their start, to land as the dots meet.
- **What it sounds like.** `SoundChoices` names a sound, or none, for each occasion. `src/sounds/` has them. A sound for leaving answers the one of the same name for arriving. Each has a `gain` that makes it about as loud as the others for its occasion, measured by its loudest 100 ms; those for leaving are 3 dB quieter. All use one scale, so any that overlap are in tune.
- **Who plays it.** `useRoomSounds` plays what happens in what its screen passes it. A sound plays as its event is seen, or not at all, so there can be fewer sounds than events: several of a kind at once have one, and one within 60 ms of the last is left out. `src/crowd.ts` decides that, and makes each quieter in a rush.

To add a sound, add its name to `src/settings.ts`, its label to `src/SoundFields.tsx`, and the sound to `src/sounds/`. The types fail until it's in each.
