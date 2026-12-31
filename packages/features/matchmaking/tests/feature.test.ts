import type { DataInput, Dataset } from "@workspace/datasets";
import { applyEvent } from "@workspace/room";
import type { ParticipantId, RoomEvent } from "@workspace/room";
import { DEFAULT_SOUNDS } from "@workspace/room-sounds/settings";
import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_CONFIG } from "../src/config.ts";
import type { MatchConfig } from "../src/config.ts";
import { PALETTE } from "../src/cues/colour/colourCue.ts";
import { matchmaking, snapshotOf, viewFor } from "../src/feature.ts";
import type { EmceeAction, MatchmakingState, MatchmakingTypes } from "../src/feature.ts";

/**
 * Ported from the playtest kit's `src/room/matchRoom.test.ts`, case for case. The old reducer kept a
 * `connected` flag; here the room's `present` set says who's here, so each step carries both.
 */
interface Room {
  state: MatchmakingState;
  present: ReadonlySet<ParticipantId>;
  now: number;
  latest: Record<never, never>;
}

type Step =
  | { type: "join" | "leave" | "ready"; id: string }
  | { type: "found"; id: string; found: boolean }
  | EmceeAction;

const EMPTY: Room = { state: matchmaking.initial, present: new Set(), now: 0, latest: {} };

function eventOf(step: Step): RoomEvent<MatchmakingTypes> {
  switch (step.type) {
    case "join":
      return { type: "joined", id: step.id };
    case "leave":
      return { type: "left", id: step.id };
    case "ready":
      return { type: "acted", role: "participant", from: step.id, action: { type: "ready" } };
    case "found":
      return {
        type: "acted",
        role: "participant",
        from: step.id,
        action: { type: "found", found: step.found },
      };
    default:
      return { type: "acted", role: "emcee", from: "emcee", action: step };
  }
}

function run(steps: ReadonlyArray<Step>, from: Room = EMPTY): Room {
  return steps.reduce<Room>(({ state, present }, step) => {
    const here = new Set(present);
    if (step.type === "join") {
      here.add(step.id);
    } else if (step.type === "leave") {
      here.delete(step.id);
    }
    return {
      state: applyEvent(matchmaking, state, eventOf(step), { present: here, now: 0, latest: {} })
        .state,
      present: here,
      now: 0,
      latest: {},
    };
  }, from);
}

const view = ({ state, present }: Room, id: string) => viewFor(state, id, present);
const snapshot = ({ state, present }: Room) => snapshotOf(state, present);

const START: Step = { type: "start", seed: 1 };

/** `ids` joined and tapped Start. */
const readied = (...ids: Array<string>): Array<Step> =>
  ids.flatMap((id): Array<Step> => [
    { id, type: "join" },
    { id, type: "ready" },
  ]);

/** Move on twice: from the round to the activity, then back to the lobby. */
const toLobby: Array<Step> = [{ type: "moveOn" }, { type: "moveOn" }];

const configure = (config: MatchConfig): Step => ({ config, type: "config" });

const pairs = configure({
  ...DEFAULT_CONFIG,
  grouping: { by: "groupSize", fit: "smart", groupSize: 2 },
});

/** Someone else in `id`'s group. */
function partnerOf({ state }: Room, id: string): string {
  const { group } = state.participants.find((p) => p.id === id) ?? {};
  const partner = state.participants.find((p) => p.group === group && p.id !== id);
  if (!partner) {
    throw new Error(`${id} has no partner`);
  }
  return partner.id;
}

const minOf = (groupSize: number): Step =>
  configure({ ...DEFAULT_CONFIG, grouping: { by: "groupSize", fit: "min", groupSize } });

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

/** The group sizes of a round started with `n` people ready under `config`. */
function sizesAt(n: number, config: Step): Array<number> {
  return snapshot(run([config, ...readied(...ids(n)), START])).groups.map((g) => g.size);
}

describe("reduce", () => {
  it("rejects a start with no one ready", () => {
    const room = run([{ id: "a", type: "join" }]);
    expect(run([START], room).state).toBe(room.state);
  });

  it("rejects a start that would leave anyone in a group of one", () => {
    const alone = run(readied("a"));
    expect(run([START], alone).state).toBe(alone.state);
    const threeIntoTwo = run([
      configure({ ...DEFAULT_CONFIG, grouping: { by: "groupCount", groupCount: 2 } }),
      ...readied("a", "b", "c"),
    ]);
    expect(run([START], threeIntoTwo).state).toBe(threeIntoTwo.state);
  });

  it("rejects a start with people for only one group", () => {
    const two = run(readied("a", "b"));
    expect(run([START], two).state).toBe(two.state);
  });

  it("rejects a start with more groups than the cue can tell apart", () => {
    const tooMany = run([pairs, ...readied(...ids(2 * (PALETTE.length + 1)))]);
    expect(run([START], tooMany).state).toBe(tooMany.state);
  });

  it("starts a round with exactly the group sizes groupSizes gives", () => {
    expect(sizesAt(32, minOf(15))).toEqual([16, 16]);
    expect(sizesAt(13, minOf(3))).toEqual([4, 3, 3, 3]);
  });

  it("rejects a start with a group short of a Min", () => {
    const short = run([minOf(12), ...readied(...ids(17))]);
    expect(run([START], short).state).toBe(short.state);
  });

  it("matches everyone ready into groups, each with its own cue", () => {
    const room = run([pairs, ...readied("a", "b", "c", "d"), START]);
    expect(room.state.phase).toBe("round");
    expect(room.state.round).toBe(1);
    expect(room.state.groups).toHaveLength(2);
    expect(new Set(room.state.groups.map((cue) => JSON.stringify(cue))).size).toBe(2);
    expect(view(room, "a")).toMatchObject({ group: { found: 0, size: 2 }, status: "matched" });
  });

  it("remembers the config a round started with, through config changes and the activity, until the lobby", () => {
    const started = run([pairs, ...readied("a", "b", "c", "d"), START]);
    const avatars = configure({ ...DEFAULT_CONFIG, cue: "avatarShapes" });
    const changed = run([avatars, { type: "moveOn" }], started);
    expect(snapshot(changed).roundConfig).toEqual(started.state.config);
    expect(snapshot(changed).config.cue).toBe("avatarShapes");
    expect(snapshot(run([{ type: "moveOn" }], changed)).roundConfig).toBeNull();
  });

  it("leaves out anyone still on the start screen", () => {
    const room = run([...readied("a", "b", "d", "e"), { id: "c", type: "join" }, START]);
    expect(room.state.phase).toBe("round");
    expect(view(room, "c")).toEqual({ status: "joined" });
  });

  it("counts a found tap for everyone in the group, once", () => {
    const started = run([pairs, ...readied("a", "b", "c", "d"), START]);
    const room = run(
      [
        { found: true, id: "a", type: "found" },
        { found: true, id: "a", type: "found" },
      ],
      started,
    );
    expect(view(room, "a")).toMatchObject({ group: { found: 1, size: 2 }, status: "found" });
    expect(view(room, partnerOf(room, "a"))).toMatchObject({
      group: { found: 1, size: 2 },
      status: "matched",
    });
    expect(
      snapshot(room)
        .groups.map((g) => g.found)
        .toSorted((a, b) => a - b),
    ).toEqual([0, 1]);
  });

  it("makes anyone ready after the start late, and matches them next round", () => {
    const late = run([...readied("a", "b", "d", "e"), START, ...readied("c")]);
    expect(view(late, "c")).toEqual({ status: "late" });
    const next = run([...toLobby, START], late);
    expect(view(next, "c").status).toBe("matched");
  });

  it("unticks found, taking it off the group count", () => {
    const started = run([
      pairs,
      ...readied("a", "b", "c", "d"),
      START,
      { found: true, id: "a", type: "found" },
    ]);
    const room = run([{ found: false, id: "a", type: "found" }], started);
    expect(view(room, "a")).toMatchObject({ group: { found: 0, size: 2 }, status: "matched" });
    expect(run([{ found: false, id: "a", type: "found" }], room).state).toBe(room.state);
  });

  it("keeps the group and cue of someone who leaves mid-round and comes back", () => {
    const started = run([
      pairs,
      ...readied("a", "b", "c", "d"),
      START,
      { found: true, id: "a", type: "found" },
    ]);
    const back = run(
      [
        { id: "a", type: "leave" },
        { id: "a", type: "join" },
      ],
      started,
    );
    expect(view(back, "a")).toEqual(view(started, "a"));
  });

  it("drops a leaver from the counts", () => {
    const started = run([
      pairs,
      ...readied("a", "b", "c", "d"),
      START,
      { found: true, id: "a", type: "found" },
    ]);
    const partner = partnerOf(started, "a");
    const room = run([{ id: "a", type: "leave" }], started);
    expect(view(room, partner)).toMatchObject({ group: { found: 0, size: 1 } });
    expect(snapshot(room).participants.map((p) => p.id)).not.toContain("a");
  });

  it("forgets someone who leaves the lobby", () => {
    const room = run([...readied("a"), { id: "a", type: "leave" }]);
    expect(room.state.participants).toEqual([]);
  });

  it("moves every group on to the activity, keeping its cue, whether or not they found each other", () => {
    const started = run([
      pairs,
      ...readied("a", "b", "c", "d"),
      START,
      { found: true, id: "a", type: "found" },
    ]);
    const room = run([{ type: "moveOn" }], started);
    expect(room.state.phase).toBe("activity");
    expect(room.state.groups).toEqual(started.state.groups);
    for (const id of ["a", "b", "c", "d"]) {
      const { group } = started.state.participants.find((p) => p.id === id) ?? {};
      expect(view(room, id)).toMatchObject({
        cue: started.state.groups[group ?? -1],
        group: { size: 2 },
        status: "activity",
      });
    }
  });

  it("keeps someone who leaves during the activity, so they come back to it", () => {
    const activity = run([...readied("a", "b", "c", "d"), START, { type: "moveOn" }]);
    expect(activity.state.phase).toBe("activity");
    const back = run(
      [
        { id: "a", type: "leave" },
        { id: "a", type: "join" },
      ],
      activity,
    );
    expect(view(back, "a")).toEqual(view(activity, "a"));
  });

  it("returns everyone to waiting when the activity ends", () => {
    const room = run([
      ...readied("a", "b", "c", "d"),
      START,
      { found: true, id: "a", type: "found" },
      ...toLobby,
    ]);
    expect(room.state.phase).toBe("lobby");
    expect(room.state.round).toBe(1);
    expect(room.state.groups).toEqual([]);
    expect(["a", "b", "c", "d"].map((id) => view(room, id))).toEqual(
      Array.from({ length: 4 }, () => ({ status: "waiting" })),
    );
  });

  it("goes back from a round to the lobby, undoing the round", () => {
    const room = run([...readied("a", "b", "c", "d"), START, { type: "back" }]);
    expect(room.state.phase).toBe("lobby");
    expect(room.state.round).toBe(0);
    expect(view(room, "a")).toEqual({ status: "waiting" });
  });

  it("goes back from the activity to its round, keeping groups and ticks", () => {
    const round = run([
      pairs,
      ...readied("a", "b", "c", "d"),
      START,
      { found: true, id: "a", type: "found" },
    ]);
    const room = run([{ type: "moveOn" }, { type: "back" }], round);
    expect(room.state).toEqual(round.state);
  });

  it("ignores back in the lobby", () => {
    const lobby = run(readied("a", "b"));
    expect(run([{ type: "back" }], lobby).state).toBe(lobby.state);
  });

  it("returns everyone to waiting on reset, from any phase, and starts the round count again", () => {
    const round = run([...readied("a", "b", "c", "d"), START]);
    expect(round.state.phase).toBe("round");
    for (const from of [round, run([{ type: "moveOn" }], round)]) {
      const room = run([{ type: "reset" }], from);
      expect(room.state.phase).toBe("lobby");
      expect(room.state.round).toBe(0);
      expect(view(room, "a")).toEqual({ status: "waiting" });
    }
  });

  it("forgets anyone gone at the end of a round", () => {
    const room = run([
      ...readied("a", "b", "c", "d"),
      START,
      { id: "a", type: "leave" },
      ...toLobby,
    ]);
    expect(room.state.participants.map((p) => p.id)).toEqual(["b", "c", "d"]);
  });

  it("applies a config change made mid-round to the next round", () => {
    const started = run([pairs, ...readied("a", "b", "c", "d", "e", "f"), START]);
    const changed = run(
      [configure({ ...started.state.config, grouping: { by: "groupCount", groupCount: 2 } })],
      started,
    );
    expect(changed.state.groups).toEqual(started.state.groups);
    expect(run([...toLobby, START], changed).state.groups).toHaveLength(2);
  });

  it("ignores a found tap outside a round, a start outside the lobby, and move on in the lobby", () => {
    const lobby = run(readied("a", "b", "c", "d"));
    expect(run([{ found: true, id: "a", type: "found" }], lobby).state).toBe(lobby.state);
    expect(run([{ type: "moveOn" }], lobby).state).toBe(lobby.state);
    const started = run([START], lobby);
    expect(started.state.phase).toBe("round");
    expect(run([START], started).state).toBe(started.state);
    const activity = run([{ type: "moveOn" }], started);
    expect(run([START], activity).state).toBe(activity.state);
    expect(run([{ found: true, id: "a", type: "found" }], activity).state).toBe(activity.state);
  });
});

describe("snapshotOf", () => {
  it("lists everyone connected with their status and group", () => {
    const room = run([...readied("a", "b"), { id: "c", type: "join" }]);
    expect(snapshot(room)).toMatchObject({
      groups: [],
      participants: [
        { group: null, id: "a", status: "waiting" },
        { group: null, id: "b", status: "waiting" },
        { group: null, id: "c", status: "joined" },
      ],
      phase: "lobby",
    });
  });
});

describe("the room around the reducer", () => {
  it("gives the same groups and cues for the same seed, and others for another", () => {
    const ready = run([pairs, ...readied(...ids(8))]);
    const groupsOf = (seed: number) => run([{ type: "start", seed }], ready).state;
    expect(groupsOf(5)).toEqual(groupsOf(5));
    expect(groupsOf(5)).not.toEqual(groupsOf(6));
  });

  it("asks the room to prune on reset, so a socket that never closed is dropped", () => {
    const round = run([...readied("a", "b", "c", "d"), START]);
    const reset = matchmaking.reduce(round.state, eventOf({ type: "reset" }), round);
    expect(reset.prune).toBe(true);
  });

  it("gives each phone its own view, the next cue type, and the found-count switch at once", () => {
    const round = run([pairs, ...readied("a", "b", "c", "d"), START]);
    const shown = run(
      [configure({ ...round.state.config, cue: "birdsong", showFoundCount: true })],
      round,
    );
    expect(matchmaking.views.participant(shown.state, "a", shown)).toEqual({
      me: view(round, "a"),
      nextCue: "birdsong",
      showFoundCount: true,
    });
  });
});

/** Nine people, three of each upbringing: r0 r1 r2 rural, s0… suburban, u0… urban. */
const NINE = ["r", "s", "u"].flatMap((level) => [0, 1, 2].map((i) => `${level}${i}`));

const SURVEY: Dataset = {
  producedBy: "Survey",
  ids: NINE,
  columns: {
    upbringing: {
      kind: "label",
      levels: ["rural", "suburban", "urban"],
      ordered: false,
      codes: NINE.map((id) => ["r", "s", "u"].indexOf(id[0] ?? "")),
    },
  },
};

const INPUTS: Array<DataInput> = [
  { id: "survey", source: { kind: "table", dataset: SURVEY } },
  { id: "opinions", source: { kind: "sample", sample: "opinions", seed: 4 } },
];

const loaded: Step = { type: "inputs", inputs: INPUTS };

const diverse = (aim: "max" | "min"): Step =>
  configure({
    ...DEFAULT_CONFIG,
    algorithm: { by: "diversity", aim, fields: [{ dataset: "survey", column: "upbringing" }] },
    grouping: { by: "groupCount", groupCount: 3 },
  });

/** Each group's upbringings, as their initials, sorted. */
function levelsIn({ state }: Room): Array<string> {
  return state.groups.map((_, g) =>
    state.participants
      .filter((p) => p.group === g)
      .map((p) => p.id[0])
      .toSorted()
      .join(""),
  );
}

describe("data inputs", () => {
  it("replaces the inputs, the same each time, and shows them to the emcee", () => {
    const once = run([loaded]);
    expect(run([loaded], once).state).toEqual(once.state);
    expect(snapshot(once).inputs).toEqual(INPUTS);
    expect(snapshot(run([{ type: "inputs", inputs: [] }], once)).inputs).toEqual([]);
  });

  it("keeps the inputs through a reset", () => {
    const round = run([loaded, ...readied("a", "b", "c", "d"), START, { type: "reset" }]);
    expect(round.state.inputs).toEqual(INPUTS);
  });

  it("at max diversity, puts one of each upbringing in each group", () => {
    for (const seed of [1, 2, 3]) {
      const room = run([loaded, diverse("max"), ...readied(...NINE), { type: "start", seed }]);
      expect(levelsIn(room)).toEqual(["rsu", "rsu", "rsu"]);
    }
  });

  it("colours the front by a column from the moment the emcee picks it, mid-round too", () => {
    expect(snapshot(run([loaded])).config.frontColour).toBeNull();
    const round = run([loaded, ...readied("r0", "s0", "u0", "r1"), START]);
    const frontColour = { dataset: "survey", column: "upbringing" };
    const coloured = run([configure({ ...round.state.config, frontColour })], round);
    expect(matchmaking.views.front(coloured.state, coloured).config.frontColour).toEqual(
      frontColour,
    );
    expect(snapshot(coloured).groups).toEqual(snapshot(round).groups);
    expect(snapshot(coloured).roundConfig).toEqual(snapshot(round).roundConfig);
  });

  it("at min diversity, puts each upbringing in a group of its own", () => {
    const room = run([loaded, diverse("min"), ...readied(...NINE), START]);
    expect(levelsIn(room).toSorted()).toEqual(["rrr", "sss", "uuu"]);
  });

  it("matches anyone the data lacks into the places left over", () => {
    const room = run([loaded, diverse("max"), ...readied(...NINE, "x0", "x1", "x2"), START]);
    expect(snapshot(room).groups.map((g) => g.size)).toEqual([4, 4, 4]);
    expect(room.state.participants.every((p) => p.group !== null)).toBe(true);
  });

  it("won't start when the picked input is gone, rather than matching at random", () => {
    const room = run([diverse("max"), ...readied(...NINE), START]);
    expect(room.state.phase).toBe("lobby");
    expect(room.state.groups).toEqual([]);
  });

  it("won't start diversity with no fields picked", () => {
    const none = configure({
      ...DEFAULT_CONFIG,
      algorithm: { by: "diversity", aim: "max", fields: [] },
      grouping: { by: "groupCount", groupCount: 3 },
    });
    const room = run([loaded, none, ...readied(...NINE), START]);
    expect(room.state.phase).toBe("lobby");
  });

  it("starts diversity when only some of those ready have values", () => {
    const room = run([
      loaded,
      diverse("max"),
      ...readied("r0", "s0", "x0", "x1", "x2", "x3"),
      START,
    ]);
    expect(room.state.phase).toBe("round");
  });
});

describe("the room's sounds", () => {
  it("are the defaults until the emcee picks others, which a reset keeps", () => {
    expect(snapshot(EMPTY).sounds).toEqual(DEFAULT_SOUNDS);
    const sounds = { ...DEFAULT_SOUNDS, arriving: "none", linking: "snap" } as const;
    const room = run([{ type: "sounds", sounds }, { type: "reset" }]);
    expect(snapshot(room).sounds).toEqual(sounds);
  });
});
