# @workspace/motion-takes

Records how a finger moves, so that an agent can be shown a motion rather than told about it. By mouse or on a phone, over a YouTube video or over nothing.

```sh
vp run @workspace/motion-takes#dev   # then open http://localhost:5200
```

- **Record** takes down every finger on the pad until **Stop**, on the page or the phone. With a video open, it plays while recording.
- **Touch starts recording**, on unless it's switched off, has a touch on the pad do what Record does, playing the video too. It's still Stop that ends it, so a take can have lifts.
- **Use phone** shows a code for a phone on the same Wi-Fi, whose whole screen is then the pad. It opens port 5201 to the network with only the phone's page, at an address with a key, until the dev server stops.
- A video's marks are moments to hop to, kept in `marks.json`, by its id. `/?v=<id>` opens one.

## For an agent

Each take is a file in `takes/` (ignored by git), named by when it was made. Its `name` says what it's of. `touches` are in order, one a line:

- `at`: seconds since it started
- `id`: which finger
- `x`, `y`: from 0 to 1, across and down a `pad` that's `width` by `height` CSS pixels; or `up: true` for a lift
- `video`: the video's own time then, in seconds, if one was open

A finger that's held still says so every 50 ms, so a gap is never a pause. `src/take.ts` has the schema. What else a phone can sense, such as its orientation, would go beside `touches`; a browser only gives that to a page on https.
