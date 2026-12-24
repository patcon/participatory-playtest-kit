# Intent: valence statements

Talked through on 2026-12-23. An emcee prepares statements ahead of an event, then runs them one at a time: the front shows the current one over [valence](../../packages/features/valence/README.md)'s neighbourhoods, people answer with their phones, and everyone's valence for it is captured. Implementation: `packages/features/valence-statements`. Prior art: the reaction canvas's moments, whose countdown and snapshot ran in the emcee's browser.

## Outcome

- The emcee adds statements by typing, pasting a list or holding the mic to speak, on the front at once (the default), next or at the end, and edits, removes and reorders those still to come.
- Typed or spoken words stay in the emcee's box until approved: the front never shows a draft, for now. A capture mid-edit saves the wording the front shows. Decided 2026-12-23.
- The front shows the current statement, large and still near the top, clear of the neighbourhoods' dots, whose space starts below it, over whichever display the emcee picks. Phones don't show it.
- The emcee captures with a camera's shutter, at once or after 3, 5 or 10 seconds, which the front counts down. The front flashes, and the next statement comes up.
- A captured statement is locked. All the responses are one dataset, to export or to colour and order the front's traces by.

## Decisions

- **It's its own feature, built from valence's parts.** Valence stays the plain remote and front. Its reducer, streams and groups are reused as they are, and its screens split into connected ones and parts that take any room's streams, view and `act`, so neither feature has a copy and valence doesn't know about this one.
- **The current statement is derived**: the first not saved. There's no action to activate one, so there's no pointer to go stale. To ask another now, move it to the top.
- **Saved statements are always the first.** They can't change, go or move, and nothing goes ahead of them, so a dataset's columns keep their names and order as more are captured.
- **The room takes the capture, not a screen.** It has everyone's latest valence, and it times the countdown itself (`timerAt`). The emcee's phone only asks for one. This is what the room's timers were added for.
- **A capture needs an answer.** With no phone that has a valence, at the press or at the countdown's end, nothing is saved and the statement stays up, as saving would lock it with no responses.
- **A countdown belongs to the words people are answering.** If the current statement or its text changes, by any action, the countdown is off. One comparison in `reduce` decides it. A room down past the end of a countdown cancels it if it's more than 2 s late, rather than save answers to something no longer being asked.
- **The responses are an input for each view, never stored as one.** The playlist is the only record of them. The emcee's Data pane lists only what the emcee loaded.
- **Sims answer for themselves.** Valence's sims share one scene, so a crowd moves together. Here each statement splits the room its own way and each sim draws its own answer, with no groups that hold across statements. Decided 2026-12-23.
- **Everything is in the room's saved state**, per session. There's no other database.
- **A demo starts with stock statements, the plain app with none.** They're the room's initial state, not actions from a screen, so they're there once, whoever opens the session first, and don't come back when removed. Decided 2026-12-24.
- **A statement is at most 140 characters.** The room refuses a longer one. The emcee's box keeps it, with a count, to shorten; nothing is cut. Decided 2026-12-24.
- **Code says item, playlist, capture and responses.** "Statement" is only for people, and the package's name.

## Not doing

- Showing the statement on phones, or a history of each phone's valence while a statement was up.
- Undoing a capture. The shutter rests for a second after one, so a double tap can't take the next statement with it.
