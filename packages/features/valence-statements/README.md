# valence-statements

An emcee runs a playlist of statements prepared ahead of time. The front shows the current one drifting over [valence](../valence/README.md)'s display, and the room saves everyone's valence for it, at once or after a countdown, as a phone's camera would. A [`room`](../../room/README.md) feature built on valence: the same phones, streams, groups, settings, displays and sound, with a playlist beside them. It deploys nothing itself. Two thin apps wrap it: [`apps/valence-statements-app`](../../../apps/valence-statements-app/README.md) serves the plain screens, and [`apps/valence-statements-demo`](../../../apps/valence-statements-demo/README.md) shows them inside the demo shell. See [the intent doc](../../../docs/intent/valence-statements.md) for why.

```sh
vp run @workspace/valence-statements#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/valence-statements#typecheck
```

| Import                                     | File              | What                                                                                                                                                |
| ------------------------------------------ | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/valence-statements/feature`    | `src/feature.ts`  | The feature: valence's state and the playlist's, each with its own reducer, and each role's view.                                                   |
| `@workspace/valence-statements/screens`    | `src/screens.tsx` | `Front`, `Participate` and `Emcee`: valence's own screens (`@workspace/valence/parts`) in this feature's room, with the statement and the playlist. |
| `@workspace/valence-statements/tools`      | `src/tools.tsx`   | `Simulator`, sims that each answer every statement for themselves; `Data`, an export of the responses over valence's data inputs.                   |
| `@workspace/valence-statements/styles.css` | `src/styles.css`  | Import it in an app's CSS: it points Tailwind at these screens and valence's, and has the front's animations.                                       |

- `src/playlist.ts` — an item is `{ id, text, saved }`, its id made by the client that adds it. The current item is the first not saved; nothing sets it. `editPlaylist` adds, edits, removes and moves items, only those not saved, and never ahead of a saved one, so the saved ones are always the first.
- `src/feature.ts` — a `capture` with no delay saves the current item in `reduce`, from the room's `latest` samples; with one it sets `captureAt`, which `timerAt` returns, and the room's `timer` event saves. `reduce` compares the current item before and after each event, in one place: if it's another, or its text changed, the countdown is off. With no phone that has a valence, nothing is saved. If the room was down and `timer` comes more than 2 s late, it's off too. The rows saved are valence's `phoneRows`: every phone that has sent anything, null for one on its start screen or with no reading.
- `src/responses.ts` — `responsesDataset(items)`, a row per person in any saved item and a number column per saved item, named by its text, with " (2)" and so on for the same text again. `withResponses` adds it to the data inputs a view shows, as "Statements / captured", for traces to colour or order phones by. It's never in state, nor among the inputs the emcee loads.
- `src/front/` — `CurrentText`, the text and the countdown over whichever display the emcee picks, letting presses through, the text still with reduced motion; and `Flash`, once per capture while connected, not for one taken before the screen loaded or while it was away.
- `src/emcee/` — `Playlist`, the current statement with the live count and mean, those to come (`Queue`, reordered by handle or arrow keys) and those captured; `CaptureBar`, the bar in thumb's reach. The shutter rests for a second after a capture, so a second tap doesn't capture the next statement. `dictation.ts` turns speech into text while a button is held, with the browser's `SpeechRecognition`.
- `src/simulation/` — `ownOpinions`: every item splits the room its own way between for, against and no strong view, and each sim draws its own answer, so there's a spread on each and no groups across them. Sims know the current item by its id in the participant's view, which a phone doesn't show.
- `src/hooks/effects/` — the countdown, counted from what the room said was left rather than this screen's clock, the shutter's rest, and dictation's mount.
- `tests/feature.test.ts` — the playlist's and the capture's rules. `tests/server.test.ts` — the room's behaviour, against `tests/worker`: captures at once, after a countdown and cancelled, a late front, and sims. `tests/opinions.test.ts` — the sims' spread.
- Lint keeps this package from importing the demo shell or a `-demo` app.
