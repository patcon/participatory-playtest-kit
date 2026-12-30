# touch-canvas

A canvas everyone's finger is on, for features to build on: what a place on it is, everyone's cursors, avatars, and a phone's screen around it. It isn't a feature: it has no room, state or streams of its own. [`valence-canvas`](../features/valence-canvas/README.md) puts valence's axis on it, and [`image-canvas`](../features/image-canvas/README.md) a picture. It knows nothing of either, or of valence.

```sh
vp run @workspace/touch-canvas#test
vp run @workspace/touch-canvas#typecheck
```

| Import                               | File             | What                                                                                                                                                                                                                                        |
| ------------------------------------ | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/touch-canvas`            | `src/index.ts`   | For a feature's state, streams and sims. `Point`, `Touch`, `TouchSchema`, `snapPoint`, `samePlace`; `createSprings`, `Springs`; `CursorSettings`, `CursorSettingsSchema`, `DEFAULT_CURSORS`, `CURSOR_SIZE`, `AVATAR_STYLES`, `AvatarStyle`. |
| `@workspace/touch-canvas/react`      | `src/react.ts`   | For its screens. `TouchCanvas`, `PhoneScreen`, `CursorFields`, `usePacedTouch`.                                                                                                                                                             |
| `@workspace/touch-canvas/styles.css` | `src/styles.css` | Import it in the feature's `styles.css`: it points Tailwind at this canvas.                                                                                                                                                                 |

- The first entry has no React and no DiceBear, so a Worker can import it.
- `src/point.ts` — a place is `{ x, y }`, shares from 0 to 1 of the canvas from its top left, so it means the same on every screen. A touch is a place, or null while the finger is lifted.
- `src/cursors.ts` — `CursorSettings` is `{ cursorsOnPhones, avatars, sizePercent }`. A plain dot is as large as an avatar. The schema is strict, and so is one a feature extends from it. A feature shares its `touch` channel with phones while `cursorsOnPhones` is on (`participantStreams`), so turning it off stops the room sending cursors, not only the phones drawing them.
- `src/canvas/` — `TouchCanvas`, on the front and on phones, over whatever `children` the feature puts under the cursors. It fills its box, or takes the shape `ratio` gives. Cursors are read from the feature's `touch` stream and drawn every frame, outside React, so a moving finger re-renders nothing. `springs.ts` glides each cursor to its finger in fixed steps of 1/60 s, the same at any frame rate. `painter.ts` draws only when something changed. A phone draws its own cursor where its finger is now, larger than the rest, not where the room last heard it was.
- `colorsAfter` gives each cursor's colour, asked for every frame so it can fade; a phone's own also tints its canvas. The border around an avatar is wide enough to show it. Without it, cursors are grey and nothing's tinted. With `grey` too, cursors are grey and the tint stays.
- `src/canvas/avatarImage.ts` — avatars, drawn on the device by [DiceBear](https://www.dicebear.com)'s library and never fetched from its web API. It downloads the first time a screen shows avatars. The four styles on offer are all CC0. The fifth avatar, `colors`, is a plain colour of each person's own (`src/canvas/personColor.ts`), from their id, so it's the same on every screen.
- `src/hooks/effects/usePacedTouch.ts` — a phone sends at once, then at most every 50 ms (`src/phone/pacer.ts`), and the last place, or the lift, always goes out. The feature says what to send.
- `src/CursorFields.tsx` — the emcee's fields for `CursorSettings`, for a feature's own tool.
