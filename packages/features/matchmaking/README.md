# @workspace/matchmaking

Splits a room into small groups at random. Each group gets a cue (a colour, an avatar, a birdsong or a vibration), and people find everyone else with the same cue, then tick "Found them". Ported from the playtest kit's `examples/002-matchmaking` as a [`room`](../../room/README.md) feature on the [Agents SDK](https://developers.cloudflare.com/agents/). This package is the feature, its screens, its sims, its tool panes and its birdsong recordings. It deploys nothing itself. Two apps show it: [`apps/matchmaking-app`](../../../apps/matchmaking-app/README.md) serves the plain screens, and [`apps/kitchen-sink-demo`](../../../apps/kitchen-sink-demo/README.md) shows them inside the demo shell.

The [checklist](#behaviour-checklist) says what the port must do, and [TODO.md](TODO.md) what comes next.

```sh
vp run @workspace/matchmaking#test       # build the test Worker, then unit tests and the workerd tests in tests/
vp run @workspace/matchmaking#typecheck
```

| Import                              | File                      | What                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@workspace/matchmaking/feature`    | `src/feature.ts`          | The feature: state, a pure `reduce`, the actions each role may send (zod schemas), and each role's view.                                                                                                                                                                                                               |
| `@workspace/matchmaking/screens`    | `src/screens.tsx`         | `Front` (for now only the activity's name), `Participate` and `Emcee`, each calling `useRoom`. The emcee's Configuration and Front tools are here too.                                                                                                                                                                 |
| `@workspace/matchmaking/simulation` | `src/simulation/index.ts` | Sims that join as participants, ready themselves, and tick "Found them" 2–8 s after they're matched, or at once from their card.                                                                                                                                                                                       |
| `@workspace/matchmaking/tools`      | `src/tools.tsx`           | Tool panes: `Simulator` (how many sims, Start and Stop, and + or − one while they run), `Participants` (a card each), `Data` (the room's data inputs in `@workspace/ui`'s `DataPane`: add a sample, import or export JSON, and each column summarised over the people here) and `ResetDemo` (stops them, then resets). |
| `@workspace/matchmaking/styles.css` | `src/styles.css`          | The `@source` that points Tailwind at the screens. Import it after `@workspace/ui`'s CSS.                                                                                                                                                                                                                              |

- `Participate` takes an optional `pid`, and `Emcee` an optional `previewPid` for its preview's participant. Without a `pid`, `Participate` uses an id kept for the tab, so a reload is the same participant and another tab someone else. A demo passes fixed ones.
- `src/matching/` and `src/cues/*Cue.ts` — the matching engine and cue assignment, kept pure: no React and no room imports. `split.ts` turns a head count into group sizes, `match.ts` hands them to the algorithm (`random.ts`, or `diversity.ts`, which orders people along the first principal component of their data (`firstComponent`, from `@workspace/datasets`), cuts that order into runs or deals it in a snake, then swaps people between groups while a swap spreads each group more, or less), and each cue type deals distinct cues to groups. Randomness comes from the seeded RNG in [`@workspace/datasets`](../../datasets/README.md), seeded by the emcee's `start` action, so `reduce` stays pure and a seed always gives the same groups.
- `src/cues/birdsong/recordings/` — the six birdsong recordings and their `ATTRIBUTION.md`. `recordings.ts` imports each with Vite's `?url`, so an app bundles them with no config of its own, and a phone fetches only the one it plays.
- Data inputs: the emcee's `inputs` action replaces the room's list of datasets, each a `DataInput` (a sample or a table) checked by `DataInputsSchema`, both from [`@workspace/datasets`](../../datasets/README.md). A diversity round reads its picked fields from them for everyone ready. A reset keeps them.
- `src/emcee/` — the emcee's parts: the Configuration tool (algorithm, with a gear before it opening, inside the emcee's frame, the data fields diversity reads; cue and found count), the Front tool (the data column the front's dots are coloured by, with its legend), the phase flow, the progress bar, the group-segment wizard (people per group or number of groups, with a fit), and the pure `phaseFlow`, `progressOf` and `nextGrouping` they use.
- `src/front/` — the front's dots, drawn together as a group finds each other, and `frontColours`, the column the emcee picked as each person's colour and a legend, which the front and the Front tool share. The mapping itself, `dataColours` (a label's levels in `LEVEL_COLOURS`, a number or a vector's first component on a scale), and `DataLegend` live in `@workspace/ui` (`lib/data-colours`, `components/data-legend`), as valence colours its traces the same way.
- The front's sounds for someone arriving, leaving or joining their group come from [`@workspace/room-sounds`](../../room-sounds/README.md), as the emcee's Audio tool picks: `MatchmakingState.sounds`, which a reset keeps. `joinings` in `src/front/foundLinks.ts` gives one for each person who joins those already found, not one for each pair. The front's header has a sound button, as a browser plays nothing until a press. The emcee's preview of the front is silent.
- `src/participant/` — what a phone shows: the start screen (from `@workspace/ui`), waiting and late messages, the cue, "Found them", and the activity card.
- `src/sims.ts` — the session's crowd: one emcee connection per tab reads every sim's status, and the sims connect with `views: "none"`.
- `src/simulation/` — lint lets this folder import only `../feature.ts`, `@workspace/room` and `@workspace/simulator`.
- `tests/` — the kit's tests, ported as characterization tests, and `server.test.ts`, the room's behaviour against `tests/worker`, a Worker that serves only this feature's room.

## Behaviour checklist

What the port must do, from the kit's intent, spec and tests. The kit's roles map here as host → emcee.

### Phases

1. The room moves lobby → round → activity → lobby. A participant is `joined`, `waiting` (ready), `late` (ready after the round began), `matched`, `found` or in `activity`.
2. **Start matchmaking** is refused with 0 ready, with 1 ready, when someone would be alone, when there'd be more groups than the cue has, or when a group falls short of its size.
3. Moving on from the round never waits for "Found them". The emcee can start the activity with nobody found.
4. **Back** from the round returns to the lobby and undoes the round's number. Back from the activity returns to the round with its groups and ticks kept.
5. **Reset** from any phase returns to the lobby at round 0. Phones here stay ready, and the config stays.

### Grouping

6. **Number of groups** spreads people evenly (7 in 2 groups is 4·3), with at least 2 groups.
7. **People per group** with fit **Smart** picks the split closest to the size and never leaves anyone alone (7 by 2 is 3·2·2, 20 by 3 is six 3s and a 2). **Min** makes groups of at least the size (13 by 3 is 4·3·3·3, 32 at 15 is 16·16); when it can't (20 at 15 leaves 15·5), Start is refused. **Max** never goes over the size (13 by 3 is 3·3·3·2·2).
8. Matching deals exactly those sizes, and each group's cue is distinct, up to the cue's limit: colour 12, birdsong 6, vibration 6, avatars no limit.

### People

9. Leaving mid-round or during the activity keeps a person's group and cue, out of the counts. Leaving the lobby forgets them.
10. A reload (the same pid) rejoins the same group with the same cue.
11. Someone who readies during a round is late, and is matched next round.
12. "Found them" is a checkbox: it can be unticked, and it counts per person.

### Settings and the emcee

13. Config changed mid-round applies to the next round, except **Hide found count from participants**, which takes effect on phones at once, and the Front tool's colours, which take effect on the front at once.
14. The emcee sees "People found x of y" during the round, and "This round: <algorithm> · <cue>" for the round's settings.

## What the port dropped

- The PWA, its service worker and workbox. The kit's apps were offline-first; these apps are Workers like the other features'.
- The Alchemy deploy and dev. Apps here deploy with `cf`.
- The stray-sim workaround: the `remove` host message, the `removed_participants` table and close code 4001. The room's live sockets are the source of truth, so a sim that's gone is gone.
- The restart sweep in `onStart`, for the same reason.
- The fallback for stored configs from before `fit` existed, the raw socket parsers and the cue validators. Actions are zod schemas at the room's boundary; views are typed.
- The `/` → `/demo` redirect and the one room named `demo`. Sessions are by uuid, as for every feature.
- The kit's prototype variants of the group-segment wizard, its `SimulatedCrowd` and `SimulatedParticipant` classes, and its Kumo and Phosphor components and icons.
