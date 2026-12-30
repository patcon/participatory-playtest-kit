# @workspace/room-videos

Renders Seat Mapping being used by 30 people in a dark room, seen from the back row: they scan a code to join, link up, the map spreads out, and a circle sweeps light over their phones. No app or package imports this.

```sh
vp run @workspace/room-videos#render   # makes the videos, in out/, with no window
vp run @workspace/room-videos#dev      # then open http://localhost:5199
```

`render` opens `/?render`, below, in headless Chrome, which must be installed (`CHROME` says where, if it isn't found), as must `ffmpeg`. It runs beside a dev server. On `main`, [`room-videos.yml`](../../.github/workflows/room-videos.yml) runs it when what it draws from changes, and keeps the videos as an artifact, `room-videos`, on the run's page.

With the dev server:

- `/` plays it live. `Play with sound` starts it again with its sound, after a few seconds to work it out.
- `/?at=12.5` shows one moment, in seconds.
- `/?render=sound` makes the sounds and videos again from the frames already in `out/`, which is quicker.
- `/?render` makes the videos, in `out/` (ignored by git): the whole, `seat-mapping.mp4`, with crickets, and each part, with scrubbing as a loop in each of six sounds. It needs `ffmpeg`. Each frame is sent to the dev server, so a slow computer takes longer but never drops one. It clears `out/` first.

| File                               | What                                                                                                     |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/seat-mapping/story.ts`        | What happens when, and the parts to cut. Every frame is worked out from its time alone.                  |
| `src/seat-mapping/thumb.ts`        | The way the emcee's thumb sweeps over the front, and its pace.                                           |
| `src/sound.ts`                     | What the viewer hears: the app's own voice for each phone, rendered offline, and panned wider than life. |
| `src/render.ts`                    | What to make: frames, sounds and videos.                                                                 |
| `src/status.ts`                    | What the page tells `scripts/render.ts` as it goes.                                                      |
| `src/audience.ts`                  | Who sits where, their codes, and whose they enter.                                                       |
| `src/room.ts`                      | The room, in three.js: the phones, their glow, the front screen and the camera.                          |
| `src/seat-mapping/front.ts`        | The front screen, drawn to a canvas.                                                                     |
| `src/seat-mapping/phone-screen.ts` | A phone's screen while joining and mapping, drawn to a canvas: its camera, then the keypad.              |
| `src/qr.ts`                        | The code they scan, a real one that opens the demo.                                                      |

The map's layout and perspective, the circle, and which phones it lights come from `@workspace/seat-map` and `@workspace/ui`. The front and the keypad are redrawn here, so a change to how the app's screens look needs making here too.

## Credit

The crickets' recording is [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), so wherever a video with them is published, credit it:

> Crickets: [BioAcoustica 432 2 Gryllus campestris 656r1b](https://commons.wikimedia.org/wiki/File:BioAcoustica_432_2_Gryllus_campestris_656r1b.flac), via [BioAcoustica](http://bio.acousti.ca/node/9706), CC BY 3.0. Cut and cleaned up.
