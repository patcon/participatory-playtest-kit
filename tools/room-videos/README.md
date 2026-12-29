# @workspace/room-videos

Renders Seat Mapping being used by 30 people in a dark room, seen from the back row: they link up, the map spreads out, and a circle sweeps light over their phones. No app or package imports this.

```sh
vp run @workspace/room-videos#dev   # then open http://localhost:5199
```

- `/` plays it live, and `/?at=12.5` shows one moment, in seconds.
- `/?render` makes the videos, in `out/` (ignored by git): the whole, `seat-mapping.mp4`, and each part. It needs `ffmpeg`. Each frame is sent to the dev server, so a slow computer takes longer but never drops one. It clears `out/` first.

| File              | What                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------- |
| `src/story.ts`    | What happens when, and the parts to cut. Every frame is worked out from its time alone. |
| `src/thumb.ts`    | The way the emcee's thumb sweeps over the front, and its pace.                          |
| `src/audience.ts` | Who sits where, their codes, and whose they enter.                                      |
| `src/room.ts`     | The room, in three.js: the phones, their glow, the front screen and the camera.         |
| `src/front.ts`    | The front screen, drawn to a canvas.                                                    |
| `src/keypad.ts`   | A phone's screen while mapping, drawn to a canvas.                                      |

The map's layout and perspective, the circle, and which phones it lights come from `@workspace/seat-map` and `@workspace/ui`. The front and the keypad are redrawn here, so a change to how the app's screens look needs making here too.
