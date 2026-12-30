# Intent: valence watch party

Talked through on 2026-12-29. A room watches one video together, and it plays only while enough people keep a finger on their phones. Implementation: `packages/features/valence-watch-party`, on [valence canvas](valence-canvas.md)'s canvas. Prior art: the reaction canvas (`polislike-partykit-reaction-canvas`), for what it does, not its architecture.

## Outcome

- The front has a YouTube video, and beside it the canvas with everyone's cursors.
- A phone is valence canvas's canvas, with agree, pass and disagree in its corners to start. The emcee picks other words from valence's presets.
- The video plays while enough of the people here have a finger down, and pauses when too few do.
- The emcee tunes it live: how many must touch, play or pause whoever's touching, jump back and forward, its captions and speed, the canvas on the front or not, and the words in its corners. The Tools drawer has all of that as plain fields, in Video, Touch and Canvas tabs. There they also change the video, take everyone's cursors off phones, give cursors avatars, and pick whether valence colours them.

## Decisions

- **The front alone decides whether to play.** It has everyone's touches and owns the player, so nothing has to agree with it. The room keeps only what the emcee sets, and `packages/room` didn't change.
- **Enough is a share of the people here, rounded up, and at least one.** The emcee sets it from 5% to 100%, 80% to start. It's a whole number of percent, as a share such as 0.07 of 100 people comes out just over 7, and would ask for 8.
- **Enough plays at once, and too few pause after a second.** People lift a finger to move it, and the video shouldn't stutter each time.
- **Touch or the emcee decides whether it plays, and only the emcee picks which.** The front only shows how many are touching: a thin bar between the video and the canvas, with a mark where there are enough and no text. The emcee has the numbers, and a bar right above the threshold's slider. Above Touch, between rewind and fast-forward, is one button that always says what the video is doing. Pressing it takes over from touch and leaves the video as it is, so taking over never surprises the room. Each press after that plays or pauses it at once, whoever's touching, and Touch hands it back. A new video goes back to Touch.
- **Jumps are kept as a running total.** Each front applies what's been added since it last looked, so two quick taps both count. A front that opens takes the total so far as already done.
- **The front says what its player is really doing**, as a host stream, and the emcee's page shows that rather than what was asked for. So the emcee can tell when no front is open, when the front needs a click, and when YouTube won't play the video there. With two fronts open, each has a line. It has words only for trouble: the play button already says playing or paused.
- **Nothing covers the video.** YouTube [forbids it](https://developers.google.com/youtube/terms/required-minimum-functionality). So the canvas is beside the video, never over it, and where the video is, and anything the player needs said, are on a line under it. The QR code starts on the canvas's side. Someone can still drag it over the video, and with the canvas off the front the video is under where the code starts.
- **The player takes no mouse, and the video's title is in the header above it.** Otherwise YouTube's title and buttons come up over the video whenever a mouse passes. Nothing covers the player for this. The cost is that nobody can click in it, to skip an ad or open the video on YouTube. YouTube still shows its own title for a few seconds as the video starts.
- **Taking the canvas off the front only resizes the video.** Moving an iframe in the page loads it again.
- **The emcee's preview of the front has a still, not a player.** A second player would sound over the first, and report over it too.
- **A reload carries on from where the video was.** The tab keeps the time. The room doesn't, as each front has its own player.
- **Phones send valence at its default resolution**, and valence's sound, groups, displays and data are left out.

## How YouTube's player behaves

Measured in Chrome 159 on 2026-12-29, as [its reference](https://developers.google.com/youtube/iframe_api_reference) doesn't say all of it. The controller relies on these.

- Before any click on the page, `playVideo()` gives states -1, 3 and -1, then `onAutoplayBlocked`. After a click anywhere on the page, it works from a script. So a blocked front shows a `Start video` button, and isn't asked again until something changes.
- `seekTo` while paused stays paused, but `getCurrentTime` says the old time until it plays again. So the controller goes by its own time after a jump, until the player has played for a second.
- `seekTo` on a video that's cued and has never played starts it. `cueVideoById` with `startSeconds` stays still, but loads the video again, with no time or length meanwhile. So a jump before the first play, or after the end, only moves the front's own time, and `seekTo` starts the video there once it's to play.
- Clicking the video pauses it, even with no controls. The controller puts it back.
- A missing video gives `onError` 150, not 100.
- Captions can be turned off and on while a video plays only with `unloadModule` and `loadModule`, which YouTube doesn't document. Turned off, they come back each time it plays, so the front turns them off again. `loadModule` does nothing in a browser whose own preference is off, unless the player was made with `cc_load_policy: 1`.
- A jump while playing can stall and then give `onError` 5, a fault in the player rather than the video. The front loads the video again where it was. Any other error is final until a new video.
- After the end, `pauseVideo` changes nothing and `playVideo` would start it over. So it holds still until a jump back or a new video.

## Not doing

- Keeping two fronts in time with each other.
- Playlists, captions, volume or a scrub bar.
- Recording what people felt when.
