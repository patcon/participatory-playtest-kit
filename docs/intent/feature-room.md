# Intent: features on a shared room

Talked through on 2026-12-13, with the playtest kit and the reaction canvas as prior art ([what we learned from them](../research/prior-art-rooms.md)). Implementation: `packages/room`, first used by the `counter` feature (`packages/features/counter`), which `apps/counter-app` serves and `apps/counter-demo` shows in the demo shell.

## Outcome

Experiences ported from the playtest kit become **features**. A feature bundles a set of screens (`/participate`, `/emcee`, `/front`) with the logic that drives them. Each one runs on a shared room that owns the plumbing every feature needs. For now each feature is a hard-coded experience at those routes, shown in a `foo-demo` app through the demo shell. Later, features may compose into an app that runs a whole event. That later step must stay possible, but it doesn't shape this design.

## Decisions

- **One room per session runs one pure feature.** The alternative was a Durable Object per feature, as the playtest kit has. In that model each feature re-implements participant identity, presence, ping and sweep, and message parsing. The kit has five hand-written copies of that plumbing, one per example app with a room, and Counter had about 100 lines of it. With one room, the feature is a pure value (`Feature<T>` in `packages/room/src/feature.ts`). It runs and tests without sockets, and the room is the only owner of connections and storage.
- **A feature is a package, and its apps are thin wrappers.** Decided 2026-12-14. `packages/features/counter` (package `counter`) holds the feature, its screens, its sims, its Simulator pane and its behaviour tests, and exports them as `@workspace/counter/feature`, `@workspace/counter/screens`, `@workspace/counter/simulation`, `@workspace/counter/tools` and `@workspace/counter/styles.css`. `apps/counter-app` serves the plain screens and `apps/counter-demo` shows them in the demo shell. Each holds only its routes, Worker, config and a smoke test, plus, for the demo, the manifest, `DemoRoom` and the fixed pids its two participants use. The `-app` and `-demo` suffixes keep the apps' names apart from the feature's. Before, `apps/counter` was both a deployable app and the library its demo imported, so the demo reached into its folders (Tailwind `@source` paths, and for arrivals its sound build and public folder). Before that, the two apps were copies that had drifted. The `cf-agent-app` generator follows the same split. Arrivals and seat-map still use the older shape.
- **The demo shell stays separate.** `DemoRoom` owns devices (which phone and desktop are paired, the role swap, the theme). The feature room owns participants. They have different lifecycles, so they have different owners, and a demo session has both.
- **Participants are identified by `pid`, not by demo seats.** Confirmed by the user. A screen connects with a `pid`. Two connections with one `pid` are one participant, which is how a count follows a demo swap. Counter's `DemoSeat` is gone, and the feature no longer knows the demo exists.
- **Keep the Agents SDK, turn off its state sync.** `setState` broadcasts one whole value to every client, and nothing scopes it by role or person. Counter already worked around that with two custom message channels. The reaction canvas targets messages by person and by region. So the room still uses `setState` to save (it writes SQLite and survives the room sleeping), but `shouldSendProtocolMessages` is `false`. Each screen gets its own view. `DemoRoom` and the kit's `QuizRoom` already do the same.
- **One `act` callable, not a callable per feature method.** Methods like `increment()` on the Agent class tie a feature's behavior to its Durable Object class, which a composed room couldn't host. One `act(action)` keeps the promise reply and the caller's identity that callables give, and the room checks each action against the sender's role.
- **Sims are seeded policies on one timer.** Following the reaction canvas, a feature's sim is a `SimPolicy`: given a seeded `random`, a function from time since joining to the actions taken then. `policyCrowd` in `simulator` runs the whole crowd on one timer, with a clock tests can step, and sends actions only on open sockets. The same seed replays the same run. A crowd belongs to the page's session (`crowdsByKey`), not to the pane showing it, so switching tool tabs doesn't stop it.
- **No lifecycle events.** The reaction canvas has `onActivate` and `onDeactivate`, but only its soccer plugin uses them, and soccer is a one-off that gets no special support. A countdown is a deadline in state that screens count down to. A server-side timer, if one is ever needed, is one new `RoomEvent` variant, and exhaustive checks will find every place that must handle it.

## Not yet decided

- **Streams.** A continuous input such as the valence remote (about 20 samples a second per phone) should not go through `reduce` and `setState`. The reaction canvas keeps cursors in a separate layer, batched every 50 ms, that features can read. The likely shape is a stream layer that the room owns and features can read through `RoomContext`.
- **Signals.** One-off events aimed at people, such as a haptic buzz or voice-call signaling, aren't state, so a view can't carry them. The likely shape is a second output from `reduce`, sent as `room.signal`.
- **Surfaces.** The reaction canvas has screens that the emcee switches independently (`personal`, `commons`), and overlays that draw on a canvas that stays put. Three fixed roles cover the hard-coded features for now. This gets decided when a feature needs more.
- **One socket for many sims.** The reaction canvas sends a whole crowd's cursors in one message per tick (`simCursorBatch`). Counter's sims still open a socket each, because each must be its own participant. This gets decided with the first stream-heavy feature.

## Not doing

- An event-plan runner, labels, or step ids. The playtest kit's event plan spec is a rough sketch, not a target.
- Anything specific to the reaction canvas's soccer plugin.

## What the Counter port showed

- The three behavior tests in `tests/server.test.ts` (now in `packages/features/counter`) passed after the port. Only their connect helpers changed. The tests check that the count matches the taps sent, that a person's count follows them across devices, and that a reset drops silent connections. A fourth test checks that the room refuses actions from a role that may not send them.
- The counter's Worker went from 223 lines to 18. The room's generic code is 219 lines in `packages/room/src/server.ts` (count with `wc -l`). It now serves any feature.
- One behavior changed on purpose. A participant who joins and leaves without tapping now stays listed, greyed out, until the next reset. Before, that happened only to connections without a seat.
- In a browser (`vp preview`, agent-browser), the demo worked end to end. A swap keeps the person's count, the Simulator pane's sims show up as sims, and Reset clears everyone who left.
- Two things seen in that browser check are still open. First, a demo page's sockets sometimes take about 8 s to open on a fresh session. `main` shows it too (2 of 8 runs, against 1 of 8 on the branch), so the port didn't cause it. Second, in the first browser run, an emcee page got its first view but none of the later ones, while the participant kept updating. Fresh runs from the browser and from Node didn't reproduce it, so its cause is unknown.
