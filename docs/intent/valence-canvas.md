# Intent: valence canvas

Talked through on 2026-12-27. A room of people each hold a finger on one shared canvas, everyone sees everyone else's move, and where a finger is says how its holder feels. Implementation: `packages/features/valence-canvas`, on the canvas in `packages/touch-canvas`. It was the touch canvas until pointing at a picture became [image canvas](image-canvas.md), a demo of its own, the same day. Prior art: the reaction canvas (`polislike-partykit-reaction-canvas`), whose features this ports, not its architecture.

## Outcome

- A phone is a canvas with a word in three corners. A finger on it is a cursor, live on the front and on every other phone.
- Where a finger is is a valence too, so [valence](../../packages/features/valence/README.md)'s displays, groups and sound work with no one switching remotes.
- The front starts on the canvas, with everyone's cursors. The emcee can switch it to any of valence's displays, and back.
- The emcee can take everyone else's cursors off phones, for when people should answer for themselves.
- Cursors can be avatars, or dots as large, at a size the emcee sets, and the emcee picks whether valence colours them. Without it they're grey, and a phone still tints for its own finger.

## Decisions

- **It's its own feature, built from valence's parts**, as [valence statements](valence-statements.md) is. Valence changed only to let a feature put its own display on the front and leave out phone settings it doesn't use.
- **The corners are fixed**: positive top right, negative bottom left, neutral bottom right. Their words are valence's axis labels, so the emcee picks them from the same presets, and the front's bars and traces say the same words.
- **The phone works out its valence.** It sends its finger's place and the valence of that place together. The room's groups read what phones send, so a valence worked out anywhere later wouldn't reach them.
- **Whether phones show cursors is one setting in the room's state**, and the room acts on it: with it off, cursors aren't sent to phones at all. This is what `participantStreams` was added to the room for.
- **Showing one of valence's displays takes the canvas off the front.** Picking a display is asking to see it, so there's no second switch to find.
- **At {−1, 0, +1} a finger counts as the word it's nearest.** Snapping the valence of its place made the ends only the tips of their corners, too late for where a thumb naturally goes. Now 0 is what's nearest its own word, and going straight from one end to the other crosses hardly any of it. {−1, +1} splits the canvas between the two ends. The word that stands out is the one that counts, so the two never disagree. Finer resolutions still snap the place's valence.
- **A cursor's colour is the valence its phone sends, not its place's.** So the emcee's resolution shows: at {−1, 0, +1} there are three colours, the same on the front and every phone. Phones are sent everyone's valences with their cursors, as only the finger's own phone knows which level it's holding near an edge. A change of level fades as valence's remote does, through the colours between.
- **There's no image under it.** Over a picture, the picture says what a place means, not the axis, so a valence for it says nothing. That's a different demo, not a setting of this one, and the room refuses an image.
- **Places are shares of the canvas**, so a finger near a word is near it on every screen, whatever its size.
- **Cursors move outside React.** Each screen reads the latest places every frame and glides cursors towards them, on the reaction canvas's own spring, in fixed steps so that it's the same at any frame rate.
- **Avatars are drawn on the device.** DiceBear's library makes them from the participant's id. Its web API would send every id to someone else, and need a connection. The styles are all CC0, so a canvas needs no credits.

## Not doing

- The reaction canvas's recording, moments, room cap and viewers. Capturing answers is what valence statements is for.
- Corners the emcee can move.
