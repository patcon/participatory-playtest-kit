# @workspace/room-videos

Renders videos of demos being used by 30 people in a dark room, seen from the back row. No app or package imports this. There are five films:

- **Seat Mapping**: they scan a code to join, link up, the map spreads out, and a circle sweeps light over their phones.
- **Valence Watch Party**: a video plays as they scan a code to join. The emcee skips to a clip, which plays once enough thumbs are down, pauses when too few are, and has the whole front for a moment.
- **Arrivals: THX Deep Note** and **Arrivals: Jungle**: each person who joins adds to the count, and to every screen's colour and sound, until all 30 are in, the finale lands, and the app's placeholder for an activity shows. The first goes from black to white, and the second from sunset to night, with lightning.
- **Valence Gyro (Statements)**: the front shows the app's four stock statements, one at a time. People answer by turning their phones face up to agree, face down to disagree, or on edge to pass, and the emcee captures each set of answers after a countdown. The room splits on each as real voters did. It's made with three of the app's sounds, as loud as each other, to compare: Blade Runner, and Ambient's upbeat and melancholic presets.

## What every film does

Unless asked for otherwise, a new film:

1. Fades in from black, its sound too, with `src/fading.ts`.
2. Has the code come out on the front, and people scan it to join, with `src/joining.ts`, whose `starting` has them tap an app's start button. The viewer's own phone is among the first, seen up close.
3. Fades out to black at the end, its sound too.

Seat Mapping came before this, and doesn't fade in.

## Making them

```sh
vp run @workspace/room-videos#render               # makes Seat Mapping's videos, in out/, with no window
vp run @workspace/room-videos#footage              # once, before the watch party: fetches the video it plays
vp run @workspace/room-videos#render-watch-party   # makes out/watch-party.mp4
vp run @workspace/room-videos#render-arrivals      # makes out/arrivals-deep-note.mp4 and out/arrivals-jungle.mp4
vp run @workspace/room-videos#render-statements    # makes out/statements-*.mp4, one a sound
vp run @workspace/room-videos#dev                  # then open http://localhost:5199, which lists the films
```

`render` opens `/?film=seat-mapping&render`, below, in headless Chrome, which must be installed (`CHROME` says where, if it isn't found), as must `ffmpeg`. It runs beside a dev server. On `main`, [`room-videos.yml`](../../.github/workflows/room-videos.yml) runs it when what it draws from changes, and keeps the videos as an artifact, `room-videos`, on the run's page. CI doesn't make the watch party, as it has no footage, or arrivals or the statements.

`footage` needs `uvx`, for `yt-dlp`, and `ffmpeg`. The video belongs to someone else, so `footage/` is ignored by git.

Jungle needs arrivals' recordings, built once with `uv run packages/features/arrivals/scripts/jungle/build.py`.

With the dev server, `/` links to each film. For any of them, such as `/?film=arrivals-jungle`:

- `/?film=…` plays it live. `Play with sound` starts it again with its sound, after a few seconds to work it out.
- `/?film=…&at=12.5` shows one moment, in seconds.
- `/?film=…&render=sound` makes the sounds and videos again from the frames already in `out/`, which is quicker.
- `/?film=…&render` makes the videos, in `out/` (ignored by git). For Seat Mapping, that's the whole, `seat-mapping.mp4`, with crickets, and each part, with scrubbing as a loop in each of six sounds. It needs `ffmpeg`. Each frame is sent to the dev server, so a slow computer takes longer but never drops one.

No video in `out/` is ever lost to a new one: making it again moves the last to `out/past/`, named by when it was made, once the new one's finished.

| File                           | What                                                                                                 |
| ------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `src/main.ts`, `src/player.ts` | The list of films, and playing or rendering one.                                                     |
| `src/film.ts`                  | What a film is: a shot for any time, worked out from that alone, its sound, and the videos to make.  |
| `src/room.ts`                  | The room, in three.js: the phones, their glow, the front screen and the camera.                      |
| `src/poses.ts`                 | How each phone is held, to scan with or to flip, and which way is up for its tilt sensor.            |
| `src/backdrop.ts`              | What makes the front a projector's: its lifted blacks, and the curtain its picture lights.           |
| `src/audience.ts`              | Who sits where, their codes, and whose they enter.                                                   |
| `src/joining.ts`, `src/qr.ts`  | Everyone joining by the code on the front, a real one that opens the demo, and tapping to start.     |
| `src/start-screen.ts`          | The app's start screen on a phone, and words in lines.                                               |
| `src/fading.ts`                | The fade in, the fade out, and how long that makes a film.                                           |
| `src/chrome.ts`                | The app's colours and font, and what's in its headers.                                               |
| `src/sound.ts`                 | What the viewer hears: the app's own voice for each phone, or a recording from the front's speakers. |
| `src/restless.ts`              | How a thumb with nothing to do moves, made from measurements of a recorded one.                      |
| `src/thumb-arc.ts`             | The arc a thumb takes from one place on a phone to another, about its base.                          |
| `src/render.ts`                | Sends frames and sounds, and has videos cut from them.                                               |
| `src/status.ts`                | What the page tells `scripts/render.ts` as it goes.                                                  |
| `src/seat-mapping/story.ts`    | What happens when, and the parts to cut.                                                             |
| `src/seat-mapping/thumb.ts`    | The way the emcee's thumb sweeps over the front, and its pace.                                       |
| `src/watch-party/story.ts`     | What happens when, and by the app's own rule for enough thumbs, whether the video plays.             |
| `src/watch-party/thumbs.ts`    | What everyone's thumb does, tuned by hand to what's said in the video.                               |
| `src/watch-party/footage.ts`   | Which video, which parts of it, and loading them. `scripts/footage.ts` fetches them.                 |
| `src/arrivals/story.ts`        | Who joins and taps when, and the colour, count and lightning on every screen.                        |
| `src/arrivals/screens.ts`      | The front, and a phone's start screen and count, drawn to a canvas.                                  |
| `src/arrivals/sound.ts`        | The app's own player on the front and on each phone, from its tap.                                   |
| `src/statements/answers.ts`    | The real votes, and who in the room gives which answer.                                              |
| `src/statements/tilts.ts`      | How everyone turns their phone to answer, made up and tuned by eye.                                  |
| `src/statements/story.ts`      | What happens when, and the valence each phone reads from the way it's drawn being held.              |
| `src/statements/words.ts`      | The statement and the countdown on the front.                                                        |
| `src/statements/icons.ts`      | The app's own icons, drawn to a canvas.                                                              |
| `src/statements/sound.ts`      | Any of the app's own sounds on the front, following the room's mean.                                 |
| `front.ts`, `phone-screen.ts`  | In the other films' folders: the front screen, and a phone's once it's joined, drawn to a canvas.    |

The map's layout and perspective, the circle, and which phones it lights come from `@workspace/seat-map` and `@workspace/ui`. The watch party's rule for enough touching, valences, colours and cursors are the app's own code too. Arrivals' colours, finale and sounds are the app's own as well. So are the statements' dots, how a phone's tilt becomes a valence, the picture on the phones and the sound. The rest of each front and phone screen is redrawn here, so a change to how the app's screens look needs making here too. The watch party's were measured against the app's real screens, in its dark theme at the same sizes. The statements' were too. The watch party's emcee has cursors with no avatars, not coloured by valence, and not shown on phones; each phone is still tinted by its own valence, as in the app.

## Tests

`vp run @workspace/room-videos#test` checks that a phone held for flipping reads as the app would read it in every seat, that the room's answers at each capture split as the votes did, and that no phones pass through each other in the statements' film.

## Credit

The crickets' recording is [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), so wherever a video with them is published, credit it:

> Crickets: [BioAcoustica 432 2 Gryllus campestris 656r1b](https://commons.wikimedia.org/wiki/File:BioAcoustica_432_2_Gryllus_campestris_656r1b.flac), via [BioAcoustica](http://bio.acousti.ca/node/9706), CC BY 3.0. Cut and cleaned up.

The watch party plays about 40 seconds of a podcast that isn't ours. Wherever that video is published, credit it, and check first that its makers are happy with it:

> [Traditionalism or Progressivism: What are AMERICAN Values? PODCAST Ep 202](https://www.youtube.com/watch?v=HMycIvbhmCU), Living Room Conversations.

Arrivals: Jungle plays recordings by many people, most under CC BY-SA. Wherever it's published, credit them with a link to [their list](../../packages/features/arrivals/scripts/jungle/CREDITS.md), and say that they were cut, filtered and mixed. CC BY-SA also asks that a video set to such a recording is itself shared under CC BY-SA, so publish it under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Arrivals: THX Deep Note is made by the app, with no recording. It's after a sound that's a trademark of THX, so don't suggest that they made or back the video.

Valence Gyro (Statements) splits the room as people voted on the same statements, in Spanish, in a [Polis report](https://pol.is/report/r29kkytnipymd3exbynkd), as it was on 2026-12-31. Wherever it's published, credit the report, and say that who answers what is made up. The votes are in `src/statements/answers.ts`.
