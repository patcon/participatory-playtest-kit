# Valence watch party

A YouTube video on the front that plays only while enough people keep a finger on their phones. Phones have [Valence canvas](./valence-canvas.md)'s canvas, and the front has it beside the video, with everyone's cursors.

## Sub-features

- `wp-touch`: the video plays once enough of the people here touch, and pauses about a second after too few do.
- `wp-blocked`: a front that hasn't been clicked shows `Start video`, and the emcee reads `The front needs a click to start`.
- `wp-override`: `Touch`, and above it, between rewind and fast-forward, a button that always says what the video is doing, `Playing` or `Paused`. From touch, pressing it takes over and changes nothing; each press after that changes it. The front has neither.
- `wp-jump`: with the icons either side of that button, the emcee jumps back and forward 10 s, playing or paused, and further and faster while the button is held.
- `wp-captions`: the emcee's `CC` turns the video's captions on and off, and they stay as they are through pauses and jumps.
- `wp-speed`: the last button in `Touch`'s row steps the video through ×1, ×1.5 and ×2.
- `wp-threshold`: the emcee sets how many must touch, from 5% to 100%.
- `wp-title`: the front's header has the video's title, and a mouse over the video brings up none of YouTube's buttons.
- `wp-canvas`: the emcee takes the canvas off the front, and the video grows without loading again.
- `wp-labels`: the emcee's `Axis labels` changes the words in the corners, on the front and the phones.
- `wp-video`: the emcee changes the video with a link or an id. Anything else gives an error.
- `wp-cursors`: `Avatars`, `Cursor size` and `Color cursors by valence`, in the drawer's `Canvas` tab, as valence canvas has them.
- `wp-phones`: the emcee takes everyone else's cursors off phones, and puts them back.
- `wp-reload`: a reloaded front carries on from the same time.
- `wp-preview`: the emcee's preview of the front has a still in place of the video.
- `wp-sims`: simulated phones touching.

## How to get to it (user POV)

- Choose `Valence Watch Party` on `/`, or open `/valence-watch-party`.
- As a participant: `/valence-watch-party/<uuid>/participate`. There's no start screen: touch the canvas.
- The emcee's page has the quick controls. `Tools` has every setting as plain fields, in three tabs: `Video` (the link, speed, captions, skipping), `Touch` (what plays it, and how many must touch) and `Canvas` (on the front or not, its words, and the cursors).

## Driving it with control.sh

Preconditions: the baseline, `F='[data-testid=phone-frame]'`, `S='[data-testid=front]'`, and the network, for YouTube.

- **Open.** `url=$($C demo valence-watch-party | tail -1)`. The front has the video, the canvas to its right, and a thin bar between them with no text (its `aria-valuetext` is `0 of 0 touching, needs 1`), and a playhead under the video from `0:00` to its length. The emcee's page reads `0/0 · needs 1`, beside the bar above the threshold's slider, and has the same playhead, from `0:00` to the video's length.
- **Two people.** `for p in ann bob; do $C ab $p open "${url%demo}participate"; $C ab $p wait '[aria-label=Connected]'; done; $C ab desktop wait --text "0/2 · needs 2"`.
- **Touch.** `$C ab ann mouse move 300 300; $C ab ann mouse down`. It reads `1/2 · needs 2`, and the video stays still. `$C ab bob mouse move 600 300; $C ab bob mouse down; $C ab desktop wait --text "Playing"`. The video plays, and the emcee's time goes up.
- **Lift.** `$C ab bob mouse up; $C ab desktop wait --text "Paused"`. It pauses about a second later. Press again and it plays.
- **Override.** `$C ab desktop click "$F [aria-label=Playback] button:nth-of-type(2)"`. Now the button is pressed, and the video plays on, even with both fingers lifted. Press it again: it pauses at once, and reads `Paused`. `$C ab desktop click "$F button[title='Play while enough touch']"` hands it back to touch.
- **Jump.** `$C ab desktop find role button click --name "Forward 10 seconds"`, twice quickly. The emcee's time is 20 s on. Do it while paused as well: it stays paused, and plays from there.
- **Captions.** `$C ab desktop find role button click --name "Captions"` while it plays. The captions are only in the screenshot. Pause, jump and play: they're as they were.
- **Threshold.** Set `Touching needed to play` to 50% with the arrow keys. It reads `needs 1`, and one finger plays it.
- **Canvas off.** `$C ab desktop find role switch click --name "Canvas on front"`. The canvas slides away, the video takes its room, and it plays on from the same time. Switch it back.
- **Another video.** `$C ab desktop click "$F button[aria-label=Tools]"; sleep 1; $C ab desktop find label "YouTube video" fill https://youtu.be/M7lc1UVf-VE; $C ab desktop find role button click --name Change`. The front loads it. An address elsewhere, such as `https://example.com`, gives `That isn’t a link to a YouTube video.` and changes nothing. The id `aaaaaaaaaaa` gives `YouTube won’t play this video here` on the front and the emcee's page.
- **Blocked.** In a new browser, `$C ab front open "${url%demo}front"` with two fingers down. It has `Start video` under the video, and the emcee's page has a second playhead, under `The front needs a click to start`. Press it and it plays.
- **Reload.** Reload that front. The emcee's line for it carries on from about the same time.
- **Preview.** On the emcee's page, `Preview`, then step to `Front`. It has a still of the video. The emcee's page still has one line for each real front.
- **Sims.** `$C ab desktop find role button click --name Start; $C ab desktop wait --text "20/20 connected"`. Cursors wander the canvas, and the count follows.
- **Proof.** `$C proof desktop valence-watch-party/playing` while it plays.

## Gotchas

- The demo page has been clicked by the time it's open, so its front isn't blocked. Only a front opened by itself is.
- In `agent-browser`, YouTube stops at about one minute of video with error 5, even on a bare page. Keep each check shorter, and don't report it as our bug.
- The video is in an iframe from YouTube: a snapshot has little of it, so read its time and `Playing` or `Paused` on the emcee's page, and look at the screenshots.
- Several controls have the same name on the emcee's page and in the drawer, such as `Speed`, `Axis labels` and `Forward 10 seconds`, and `Touch` is a button and a tab. Scope them.
- The tools drawer slides in: a control clicked before it settles is refused as covered.
- Sims lift their fingers at times, so with the threshold high the video stops and starts. `Sims always touching` in the Simulator pane keeps them down, even mid-run.
- The QR code starts over the canvas. With the canvas off the front, that's over the video.
- Sound as heard, and a real finger, aren't reachable from here.
