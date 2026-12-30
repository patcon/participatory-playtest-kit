# Image canvas

Everyone's finger on one picture. Each finger is a grey cursor on the front and on every other phone. The emcee picks the picture from a grid on their own page, and adds more. It has nothing of [Valence](./valence.md)'s: for a canvas with words in its corners, see [Valence canvas](./valence-canvas.md).

## Sub-features

- `ic-cursors`: a finger on a phone is a cursor at the same spot of the picture on the front and on the other phones, until it lifts.
- `ic-pick`: the emcee taps a picture in the grid, and it shows on every screen.
- `ic-add`: the emcee adds a picture by pasting an image, by an https link, or by choosing a file. It joins the grid, and doesn't show until it's tapped.
- `ic-refuse`: what isn't a picture, or is over 10 MB, and a link that isn't https or whose site refuses, each give a message.
- `ic-phones`: the emcee takes everyone else's cursors off phones, and puts them back.
- `ic-avatars`: cursors as avatars, in four styles, a colour of each person's own (`Colors`), or plain dots as large (`None`).
- `ic-size`: the emcee's `Cursor size` slider, 50% to 300%, on every screen.
- `ic-sims`: simulated phones touching the picture.

## How to get to it (user POV)

- Choose `Image Canvas` on `/`, or open `/image-canvas`.
- As a participant: `/image-canvas/<uuid>/participate`. There's no start screen: touch the picture.
- The emcee's page is the grid, with `Add a picture` above it. Cursors are in `Tools`, `Cursors` tab.

## Driving it with control.sh

Preconditions: the baseline, `F='[data-testid=phone-frame]'`, and the network, for the default pictures.

- **Open.** `url=$($C demo image-canvas | tail -1)`. The front shows the feelings picture, whole. The emcee reads `0 people here` over a grid of `Feelings`, `Quadrants`, `Values` and `Map of science`, with Feelings pressed: `$C ab desktop wait "$F button[aria-pressed=true]"`.
- **Two people.** `for p in ann bob; do $C ab $p open "${url%demo}participate"; $C ab $p wait '[aria-label=Connected]'; done`. The emcee reads `2 people here`.
- **Touch.** `$C ab ann get box '[data-testid=cursors]'` gives the picture's place on her screen. Aim inside it: `$C ab ann mouse move <x> <y>; $C ab ann mouse down`. Look at the front's and Bob's screenshots: a grey dot on the same spot of the picture.
- **Pick.** `$C ab desktop find role button click --name Quadrants`. It shows on the front and both phones, and its button is the one pressed.
- **Add by link.** `$C ab desktop fill "$F form input:not([type=file])" https://placehold.co/1200x600.png; $C ab desktop click "$F form button[type=submit]"; $C ab desktop wait --text "Added 1"`. The front hasn't changed. Tap `Added 1`, and it has.
- **Add a file.** `$C ab desktop upload "$F form input[type=file]" <path to a PNG>; $C ab desktop wait --text "Added 2"`.
- **Refuse.** Fill the field with an `http://` address and submit: `$C ab desktop wait "$F form [role=alert]"`. The grid is unchanged. Do the same with a text file renamed to `.png`.
- **Reload.** `$C ab desktop reload`, then press `[I can't use a phone right now]`, as the demo opens on its QR screen again. The added pictures are still in the grid, and the one picked still shows.
- **Cursors off phones.** With Ann still pressing, `$C ab desktop click "$F button[aria-label=Tools]"; sleep 1; $C ab desktop find role switch click --name "Everyone’s cursors on phones"`. Her dot goes from Bob's phone and stays on the front. Press the switch again and it's back.
- **Avatars.** `$C ab desktop find role combobox click --name Avatars; $C ab desktop find role option click --name Thumbs`. Her dot is a round face on every screen.
- **Let go.** `$C ab ann mouse up`. Her cursor goes from every screen.
- **Sims.** `$C ab desktop find role button click --name Start; $C ab desktop wait --text "20/20 connected"`. Twenty cursors wander between a few spots on the picture.
- **Proof.** `$C proof desktop image-canvas/touching` and `$C proof bob image-canvas/others` while Ann presses.

## Gotchas

- The tools drawer slides in: a control clicked before it settles is refused as covered.
- Cursors are drawn on a canvas: a snapshot can't see them, so look at the screenshots.
- The canvas is only as large as the picture fits, so aim at the picture, not the page.
- A default is fetched from its own site only the first time. After that it's in the dev server's local bucket, which every session and run shares, so a pass doesn't prove the site still answers.
- Pasting an image: with `eval`, dispatch a `ClipboardEvent` on the field whose `clipboardData` holds a `File`. Report it as simulated. A real paste would need the user's own clipboard.
- A real finger, several at once, a phone's file picker, and how it feels on a phone aren't reachable from here.
