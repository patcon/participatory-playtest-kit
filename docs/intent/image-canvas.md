# Intent: image canvas

Talked through on 2026-12-27. A room of people each hold a finger on one picture, such as a feelings wheel, a chart or a map, and everyone sees where everyone else points. Implementation: `packages/features/image-canvas`, on the canvas in `packages/touch-canvas`. It began as a background image in the touch canvas, now [valence canvas](valence-canvas.md).

## Outcome

- A phone is the picture. A finger on it is a cursor, live on the front and on every other phone.
- The front is the picture with everyone's cursors, and nothing else.
- The emcee picks the picture from a grid on their phone's page. Four are there from the start, and it opens on Feelings.
- The emcee adds their own by pasting an image, pasting an https link, or choosing a file. It joins the grid, and shows once it's tapped.
- The emcee can take everyone else's cursors off phones, give cursors avatars, and set their size.

## Decisions

- **It's a demo of its own, with nothing of valence**: no valence code, streams, colours, sound or other front views. One feature with a mode was turned down, as valence would still be in this one's room. The two share only a library, `packages/touch-canvas`, which knows nothing of valence either.
- **The grid is the emcee's page, not a tool in the drawer.** Picking the picture is what the emcee is there to do.
- **The picture says what a place means**, so cursors are grey and phones aren't tinted.
- **The canvas takes its picture's shape.** A finger on a spot of the picture is on that spot on every screen, whatever its size.
- **The repo holds no picture files**, the defaults' included: only a name and a link each. The Worker fetches a default when it's first asked for, and keeps it in R2. From then on R2 serves it, so a room doesn't hang on another site being up. It's kept by its link, so changing the link changes the picture.
- **Added pictures are kept too, not linked to.** The Worker fetches a link once, so no phone asks another site for it, and a site that forbids showing its images elsewhere still works if it answers the Worker. If it doesn't, the emcee is told to paste the picture itself.
- **There's a button to choose a file**, as phones can't easily paste images.
- **An added picture belongs to its session.** Another session gets a 404 for it, though anyone in the session can load it.
- **One owner each.** The room's state says what's in the grid, and R2 only holds bytes. A picture's id is the SHA-256 of its bytes, so adding it twice is adding it once.
- **One check for every picture, whatever its origin**: a PNG, JPEG, WebP or GIF by its first bytes, at most 10 MB. Its claimed type isn't trusted, as sites get it wrong: Squarespace serves WebP under a .png name. SVG is refused, as it can hold scripts.

## Not doing

- Taking a picture out of the grid, naming one, or deleting old sessions' pictures from R2.
- Knowing what a finger points at.
