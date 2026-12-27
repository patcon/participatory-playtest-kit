# Intent: valence canvas

Talked through on 2026-12-27. A room of people each hold a finger on one shared canvas, everyone sees everyone else's move, and where a finger is says how its holder feels. Implementation: `packages/features/valence-canvas`. Prior art: the reaction canvas (`polislike-partykit-reaction-canvas`), whose features this ports, not its architecture.

## Outcome

- A phone is a canvas with a word in three corners. A finger on it is a cursor, live on the front and on every other phone.
- Where a finger is is a valence too, so [valence](../../packages/features/valence/README.md)'s displays, groups and sound work with no one switching remotes.
- The front starts on the canvas, with everyone's cursors. The emcee can switch it to any of valence's displays, and back.
- The emcee can take everyone else's cursors off phones, for when people should answer for themselves.
- Cursors can be avatars, and the canvas can be an image, such as a map or a chart, to point at.

## Decisions

- **It's its own feature, built from valence's parts**, as [valence statements](valence-statements.md) is. Valence changed only to let a feature put its own display on the front and leave out phone settings it doesn't use.
- **The corners are fixed**: positive top right, negative bottom left, neutral bottom right. Their words are valence's axis labels, so the emcee picks them from the same presets, and the front's other displays say the same words.
- **The phone works out its valence.** It sends its finger's place and the valence of that place together. The room's groups read what phones send, so a valence worked out anywhere later wouldn't reach them.
- **Whether phones show cursors is one setting in the room's state**, and the room acts on it: with it off, cursors aren't sent to phones at all. This is what `participantStreams` was added to the room for.
- **Showing one of valence's displays takes the canvas off the front.** Picking a display is asking to see it, so there's no second switch to find.
- **Places are shares of the canvas, and the canvas takes its image's shape.** A finger on a spot of the image is on that spot on every screen, whatever its size.
- **Over an image, colour means nothing.** Cursors turn grey and phones aren't tinted, as the image says what a place means there, not the axis. The valence is still sent.
- **Cursors move outside React.** Each screen reads the latest places every frame and glides cursors towards them, on the reaction canvas's own spring, in fixed steps so that it's the same at any frame rate.
- **Avatars are drawn on the device.** DiceBear's library makes them from the participant's id. Its web API would send every id to someone else, and need a connection. The styles are all CC0, so a canvas needs no credits.
- **An image is an https address, not an upload.** The room stores only the address, and refuses any other kind.

## Not doing

- The reaction canvas's recording, moments, room cap and viewers. Capturing answers is what valence statements is for.
- Corners the emcee can move.
