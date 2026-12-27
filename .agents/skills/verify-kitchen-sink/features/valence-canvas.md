# Valence canvas

One canvas everyone's finger is on. Each finger is a cursor on the front and on every other phone, and where it is, between the words in the corners, is also that person's value from −1 to +1, as in [Valence](./valence.md).

## Sub-features

- `tc-cursors`: a finger on a phone is a cursor on the front and on the other phones, until it lifts.
- `tc-valence`: top right is +1, bottom left −1 and bottom right 0; the emcee's list and mean follow, and the phone's nearest word stands out.
- `tc-phones`: the emcee takes everyone else's cursors off phones, and puts them back.
- `tc-front`: the front starts on the canvas; the emcee switches it to valence's displays and back.
- `tc-avatars`: cursors as avatars, in four styles.
- `tc-image`: a background image by its address, whose shape the canvas takes.
- `tc-sims`: simulated phones touching the canvas.

## How to get to it (user POV)

- Choose `Valence Canvas` on `/`, or open `/valence-canvas`.
- As a participant: `/valence-canvas/<uuid>/participate`. There's no start screen: touch the canvas.
- The emcee's settings: `Tools`, `Canvas` tab. The corners' words are `Tools`, `Phones` tab, `Axis labels`.

## Driving it with control.sh

Preconditions: the baseline, and `F='[data-testid=phone-frame]'`.

- **Open.** `url=$($C demo valence-canvas | tail -1)`. The front shows `disagree`, `agree` and `pass` in three corners, in capitals, and no cursors.
- **Two people.** `for p in ann bob; do $C ab $p open "${url%demo}participate"; $C ab $p wait '[aria-label=Connected]'; done`.
- **Touch.** `$C ab ann mouse move 1100 120; $C ab ann mouse down; $C ab ann mouse move 1150 110; $C ab ann wait '[data-active=true]'`. Ann's canvas turns green and `agree` stands out. The front, and Bob's phone, show a green dot near the top right: look at both screenshots. The emcee's list has a positive value for her.
- **Move.** `$C ab ann mouse move 100 650`. `disagree` stands out, and her dot glides to the bottom left on both.
- **Cursors off phones.** With Ann still pressing, `$C ab desktop click "$F button[aria-label=Tools]"; sleep 1; $C ab desktop find role tab click --name Canvas; $C ab desktop find role switch click --name "Everyone’s cursors on phones"`. Her dot goes from Bob's phone and stays on the front. Press the switch again and it's back.
- **Let go.** `$C ab ann mouse up`. Her dot goes from every screen.
- **Another display.** In `Tools`, `Front` tab, pick another display. The front leaves the canvas for it. The Canvas tab's `Canvas on the front` switch is now off, and turning it on brings the canvas back.
- **Avatars.** In the Canvas tab, with Ann pressing: `$C ab desktop find role combobox click --name Cursors; $C ab desktop find role option click --name Thumbs`. Her dot is a round face on every screen.
- **Image.** In the Canvas tab, `$C ab desktop fill "$F form input" https://placehold.co/1200x600.png; $C ab desktop click "$F form button[type=submit]"`. It shows on the front and phones, whole, with cursors in grey. An `http://` address gives a message and changes nothing.
- **Sims.** `$C ab desktop find role button click --name Start; $C ab desktop wait --text "20/20 connected"`. Twenty dots wander the front's canvas.
- **Proof.** `$C proof desktop valence-canvas/touching` and `$C proof bob valence-canvas/others` while Ann presses.

## Gotchas

- The tools drawer slides in: a tab clicked before it settles is refused as covered.
- `find role button click --name Use` presses another button whose name has "use" in it. Click the form's submit button.
- Cursors are drawn on a canvas: a snapshot can't see them, so look at the screenshots. `[data-active=true]` is the one sign of a touch in the page.
- A phone shows its own finger only while it's down, larger than the others.
- With an image, the canvas is only as large as the image fits, so aim at the image, not the page.
- The image needs the network, and a site may refuse to serve its images to other sites.
- A real finger, several at once, and how it feels on a phone aren't reachable from here.
