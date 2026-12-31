import { applyEvent } from "@workspace/room";
import type { ParticipantId, RoomEvent } from "@workspace/room";
import { DEFAULT_SOUNDS } from "@workspace/room-sounds/settings";
import { describe, expect, it } from "vite-plus/test";
import { nthCode, seatMap } from "../src/feature.ts";
import type {
  ArrangeAction,
  Corners,
  SeatMapState,
  SeatMapTypes,
  Scrub,
  Step,
} from "../src/feature.ts";
import { DEFAULT_SCRUB } from "../src/scrub.ts";
import { flipped } from "../src/spread.ts";

type Event = RoomEvent<SeatMapTypes>;

interface Room {
  state: SeatMapState;
  present: ReadonlySet<ParticipantId>;
  now: number;
  latest: Record<never, never>;
}

const EMPTY: Room = { state: seatMap.initial, present: new Set(), now: 0, latest: {} };

function run(events: ReadonlyArray<Event>, from: Room = EMPTY): Room {
  return events.reduce<Room>(({ state, present }, event) => {
    const here = new Set(present);
    if (event.type === "joined") {
      here.add(event.id);
    } else if (event.type === "left") {
      here.delete(event.id);
    }
    return {
      state: applyEvent(seatMap, state, event, { present: here, now: 0, latest: {} }).state,
      present: here,
      now: 0,
      latest: {},
    };
  }, from);
}

const joined = (id: string): Event => ({ type: "joined", id });
const left = (id: string): Event => ({ type: "left", id });
const pruned: Event = { type: "pruned" };
const enter = (from: string, code: string): Event => ({
  type: "acted",
  role: "participant",
  from,
  action: { type: "enter", code },
});
const reset: Event = { type: "acted", role: "emcee", from: "emcee", action: { type: "reset" } };

const arrange = (action: ArrangeAction, role: "front" | "emcee" = "emcee"): Event => ({
  type: "acted",
  role,
  from: role,
  action,
});
const spread = arrange({ type: "spread" });
const flip = (axis: "horizontal" | "vertical") => arrange({ type: "flip", axis });
const turn = arrange({ type: "turn" });
const face = (corners: Corners): Event => ({
  type: "acted",
  role: "front",
  from: "front",
  action: { type: "face", corners },
});

const codeOf = (room: Room, id: string) => seatMap.views.participant(room.state, id, room).code!;
const phone = (room: Room, id: string) => seatMap.views.participant(room.state, id, room);

/** Who's in the corners, as the front and the emcee both see it. */
const cornersOf = (room: Room) => {
  const { corners } = seatMap.views.front(room.state, room);
  expect(seatMap.views.emcee(room.state, room).corners).toEqual(corners);
  return corners;
};

/** The corners a press has found, for a front to say which way round. */
const foundIn = (room: Room) => seatMap.views.front(room.state, room).found;

const shown = (room: Room) => seatMap.views.front(room.state, room).nodes.map(({ id }) => id);

const inactive = (room: Room) => seatMap.views.emcee(room.state, room).inactive;

describe("codes", () => {
  it("gives everyone who joins a different 4-digit code", () => {
    const ids = Array.from({ length: 200 }, (_, i) => `p${i}`);
    const room = run(ids.map(joined));
    const codes = ids.map((id) => codeOf(room, id));
    expect(new Set(codes).size).toBe(200);
    expect(codes.every((code) => /^\d{4}$/.test(code))).toBe(true);
  });

  it("keeps a code when its participant leaves and comes back", () => {
    const first = run([joined("a"), joined("b")]);
    const back = run([left("a"), joined("c"), joined("a")], first);
    expect(codeOf(back, "a")).toBe(codeOf(first, "a"));
    expect(codeOf(back, "c")).not.toBe(codeOf(first, "a"));
  });

  it("issues the first 10000 codes without a repeat", () => {
    const all = Array.from({ length: 10_000 }, (_, n) => nthCode(n));
    expect(new Set(all).size).toBe(10_000);
  });
});

describe("entering a code", () => {
  const ab = run([joined("a"), joined("b"), joined("c")]);

  it("links the two, once, whichever of them enters it", () => {
    const room = run([enter("b", codeOf(ab, "a")), enter("a", codeOf(ab, "b"))], ab);
    expect(seatMap.views.front(room.state, room).links).toEqual([["a", "b"]]);
    expect(phone(room, "b").last).toEqual({ code: codeOf(ab, "a"), outcome: "linked", n: 1 });
    expect(phone(room, "a").last).toEqual({ code: codeOf(ab, "b"), outcome: "already", n: 1 });
    expect(phone(room, "a").links).toBe(1);
    expect(phone(room, "c").links).toBe(0);
  });

  it("says when the code is your own, or no one's, and links nothing", () => {
    const unused = ["0000", "1111", "2222"].find((code) => code !== codeOf(ab, "a"))!;
    const own = run([enter("a", codeOf(ab, "a"))], ab);
    expect(phone(own, "a").last?.outcome).toBe("self");
    const nobody = run([enter("a", unused)], ab);
    expect(phone(nobody, "a").last?.outcome).toBe("unknown");
    expect(nobody.state.links).toEqual([]);
  });

  it("counts each entry, so the same outcome twice reads as two", () => {
    const room = run([enter("a", codeOf(ab, "a")), enter("a", codeOf(ab, "a"))], ab);
    expect(phone(room, "a").last).toMatchObject({ outcome: "self", n: 2 });
  });

  it("keeps links in the order made, and shows absent people greyed, not gone", () => {
    const room = run([enter("c", codeOf(ab, "b")), enter("a", codeOf(ab, "c")), left("b")], ab);
    expect(seatMap.views.front(room.state, room)).toEqual({
      sounds: DEFAULT_SOUNDS,
      nodes: [
        { id: "a", present: true },
        { id: "b", present: false },
        { id: "c", present: true },
      ],
      links: [
        ["b", "c"],
        ["a", "c"],
      ],
    });
    expect(seatMap.views.emcee(room.state, room).nodes).toEqual([
      { id: "a", code: codeOf(ab, "a"), present: true, links: 1 },
      { id: "b", code: codeOf(ab, "b"), present: false, links: 1 },
      { id: "c", code: codeOf(ab, "c"), present: true, links: 2 },
    ]);
  });
});

describe("reset", () => {
  it("clears links and entries, drops the codes of the absent, and prunes", () => {
    const before = run([joined("a"), joined("b"), joined("c"), enter("a", nthCode(1)), left("c")]);
    const next = applyEvent(seatMap, before.state, reset, before);
    expect(next.prune).toBe(true);
    const after = { state: next.state, present: before.present, now: 0, latest: {} };
    expect(seatMap.views.front(after.state, after)).toEqual({
      sounds: DEFAULT_SOUNDS,
      nodes: [
        { id: "a", present: true },
        { id: "b", present: true },
      ],
      links: [],
    });
    expect(phone(after, "a")).toEqual({ code: codeOf(before, "a"), links: 0, last: undefined });
    const again = run([joined("c")], after);
    expect(codeOf(again, "c")).not.toBe(codeOf(before, "c"));
    expect(new Set(["a", "b", "c"].map((id) => codeOf(again, id))).size).toBe(3);
  });

  it("forgets one the prune drops, with any link made to it since", () => {
    const linked = run([joined("a"), joined("b"), reset, enter("a", nthCode(1))]);
    expect(linked.state.links).toHaveLength(1);
    const after = run([left("b"), pruned], linked);
    expect(seatMap.views.front(after.state, after)).toEqual({
      sounds: DEFAULT_SOUNDS,
      nodes: [{ id: "a", present: true }],
      links: [],
    });
  });
});

describe("spreading out", () => {
  const four = run(["a", "b", "c", "d"].map(joined));
  /** Four people linked in a ring. */
  const ring = run(
    [
      ["b", "a"],
      ["c", "b"],
      ["d", "c"],
      ["a", "d"],
    ].map(([from, to]) => enter(from, codeOf(four, to))),
    four,
  );
  const asked = run([spread], ring);
  const spreadRing = run([face(foundIn(asked)!)], asked);
  const [topLeft, topRight, bottomRight, bottomLeft] = cornersOf(spreadRing)!;

  it("puts four people in the corners, whether the emcee or the front asks", () => {
    expect(cornersOf(ring)).toBeUndefined();
    expect(new Set(foundIn(asked))).toEqual(new Set(["a", "b", "c", "d"]));
    const byFront = run([arrange({ type: "spread" }, "front")], ring);
    expect(foundIn(byFront)).toEqual(foundIn(asked));
  });

  it("spreads once a front says which way round, and only takes the first front's word", () => {
    expect(cornersOf(asked)).toBeUndefined();
    const way = flipped(foundIn(asked)!, "vertical");
    const faced = run([face(way)], asked);
    expect(cornersOf(faced)).toEqual(way);
    expect(foundIn(faced)).toBeUndefined();
    expect(cornersOf(run([face(flipped(way, "horizontal"))], faced))).toEqual(way);
  });

  it("refuses a front's corners that aren't those found, in order round the map", () => {
    const [a, b, c, d] = foundIn(asked)!;
    expect(cornersOf(run([face([a, c, b, d])], asked))).toBeUndefined();
    expect(cornersOf(run([face([a, b, c, "e"])], asked))).toBeUndefined();
  });

  it("does nothing with fewer than four linked, nor flips or turns before it's spread", () => {
    expect(foundIn(run([spread], four))).toBeUndefined();
    expect(cornersOf(run([flip("horizontal"), flip("vertical"), turn], ring))).toBeUndefined();
  });

  it("flips left and right, or top and bottom, and back again", () => {
    const across = run([flip("horizontal")], spreadRing);
    expect(cornersOf(across)).toEqual([topRight, topLeft, bottomLeft, bottomRight]);
    expect(cornersOf(run([flip("horizontal")], across))).toEqual(cornersOf(spreadRing));
    const over = run([flip("vertical")], spreadRing);
    expect(cornersOf(over)).toEqual([bottomLeft, bottomRight, topRight, topLeft]);
    expect(cornersOf(run([flip("vertical")], over))).toEqual(cornersOf(spreadRing));
  });

  it("turns a quarter clockwise, and back to the start after four", () => {
    const once = run([turn], spreadRing);
    expect(cornersOf(once)).toEqual([bottomLeft, topLeft, topRight, bottomRight]);
    expect(cornersOf(run([turn, turn, turn], once))).toEqual(cornersOf(spreadRing));
  });

  it("stays as it is when it's spread again, until a front answers", () => {
    const over = run([flip("vertical"), turn], spreadRing);
    expect(cornersOf(run([spread], over))).toEqual(cornersOf(over));
  });

  it("goes back to no corners on a reset, or once someone in one is forgotten", () => {
    expect(cornersOf(run([reset], spreadRing))).toBeUndefined();
    expect(foundIn(run([reset], asked))).toBeUndefined();
    expect(foundIn(run([left("a"), pruned], asked))).toBeUndefined();
    expect(cornersOf(run([left("a")], spreadRing))).toEqual(cornersOf(spreadRing));
    expect(cornersOf(run([left("a"), pruned], spreadRing))).toBeUndefined();
    expect(cornersOf(run([joined("e"), left("e"), pruned], spreadRing))).toEqual(
      cornersOf(spreadRing),
    );
  });

  it("works in a room stored before the map could be spread", () => {
    const { corners: _, found: __, ...stored } = ring.state;
    expect(foundIn(run([spread], { ...ring, state: stored }))).toBeDefined();
  });
});

/** Everyone joined, and each linked to the next. */
const chain = (...ids: ReadonlyArray<string>) => {
  const all = run(ids.map(joined));
  return run(
    ids.slice(1).map((id, i) => enter(id, codeOf(all, ids[i]))),
    all,
  );
};
const spreadOut = (room: Room) => {
  const asked = run([spread], room);
  return run([face(foundIn(asked)!)], asked);
};

const clear: Event = { type: "acted", role: "emcee", from: "emcee", action: { type: "clear" } };

describe("clearing inactive users", () => {
  const abc = run([joined("a"), joined("b"), joined("c")]);
  const linked = run([enter("b", codeOf(abc, "a")), enter("c", codeOf(abc, "b")), left("b")], abc);
  const cleared = run([clear], linked);

  it("takes those away off the front, with their links", () => {
    expect([shown(linked), inactive(linked)]).toEqual([["a", "b", "c"], 1]);
    expect([shown(cleared), inactive(cleared)]).toEqual([["a", "c"], 0]);
    expect(seatMap.views.front(linked.state, linked).links).toHaveLength(2);
    expect(seatMap.views.front(cleared.state, cleared).links).toEqual([]);
    expect(seatMap.views.emcee(cleared.state, cleared).links).toEqual([]);
  });

  it("shows them again when they're back, with their code and links, and greyed if they leave again", () => {
    const back = run([joined("b")], cleared);
    expect(shown(back)).toEqual(["a", "b", "c"]);
    expect(phone(back, "b")).toMatchObject({ code: codeOf(abc, "b"), links: 2 });
    expect(seatMap.views.front(back.state, back).links).toHaveLength(2);
    const away = run([left("b")], back);
    expect([shown(away), inactive(away)]).toEqual([["a", "b", "c"], 1]);
  });

  describe("and the spread", () => {
    it("finds corners only among those shown, whoever the cleared were linked to", () => {
      const six = chain("a", "b", "c", "d", "e", "f");
      const without = run([left("e"), left("f"), clear, spread], six);
      expect(new Set(foundIn(without))).toEqual(new Set(["a", "b", "c", "d"]));
      const tooFew = run([left("d"), left("e"), left("f"), clear, spread], six);
      expect(foundIn(tooFew)).toBeUndefined();
    });

    it("spreads out again among those left when a corner is cleared, or not if they're too few", () => {
      const five = spreadOut(chain("a", "b", "c", "d", "e"));
      expect(cornersOf(five)).toContain("a");
      const again = run([left("a"), clear], five);
      expect(cornersOf(again)).toBeUndefined();
      expect(new Set(foundIn(again))).toEqual(new Set(["b", "c", "d", "e"]));
      const tooFew = run([left("a"), left("b"), clear], five);
      expect([cornersOf(tooFew), foundIn(tooFew)]).toEqual([undefined, undefined]);
    });

    it("keeps its corners when they're all still shown and joined", () => {
      const five = spreadOut(chain("a", "b", "c", "d", "e"));
      const extra = run([joined("x"), left("x"), clear], five);
      expect(cornersOf(extra)).toEqual(cornersOf(five));
      expect(foundIn(extra)).toBeUndefined();
    });
  });

  it("still greys those who leave after", () => {
    const later = run([left("c")], cleared);
    expect([shown(later), inactive(later)]).toEqual([["a", "c"], 1]);
  });
});

const go = (step: Step): Event => ({
  type: "acted",
  role: "emcee",
  from: "emcee",
  action: { type: "step", step },
});
const settle = (scrub: Scrub): Event => ({
  type: "acted",
  role: "emcee",
  from: "emcee",
  action: { type: "scrub", scrub },
});
const emcee = (room: Room) => seatMap.views.emcee(room.state, room);
const front = (room: Room) => seatMap.views.front(room.state, room);
const shared = (room: Room) => seatMap.participantStreams!(room.state);
const accepts = (scrub: Partial<Scrub>) =>
  seatMap.actions.emcee.safeParse({ type: "scrub", scrub: { ...DEFAULT_SCRUB, ...scrub } }).success;

describe("scrubbing", () => {
  const linked = chain("a", "b", "c", "d", "e");
  const spreadFive = spreadOut(linked);
  const scrubbing = run([go("scrubbing")], spreadFive);

  it("needs a map that's spread out, and one a front has only been asked to face isn't yet", () => {
    expect(emcee(linked).step).toBe("mapping");
    expect(emcee(run([go("scrubbing")], linked)).step).toBe("mapping");
    expect(emcee(run([spread, go("scrubbing")], linked)).step).toBe("mapping");
    expect(emcee(scrubbing).step).toBe("scrubbing");
    expect(emcee(run([go("mapping")], scrubbing)).step).toBe("mapping");
  });

  it("tells phones and fronts what to do, and shares the pointer, only meanwhile", () => {
    expect(phone(spreadFive, "a").scrubbing).toBeUndefined();
    expect(front(spreadFive).scrub).toBeUndefined();
    expect(shared(spreadFive)).toEqual([]);
    expect(emcee(spreadFive).scrub).toEqual(DEFAULT_SCRUB);

    expect(phone(scrubbing, "a").scrubbing).toMatchObject(DEFAULT_SCRUB);
    expect(front(scrubbing).scrub).toEqual(DEFAULT_SCRUB);
    expect(shared(scrubbing)).toEqual(["pointer"]);
  });

  it("gives each phone its place on the map as it's turned now, and none to anyone off it", () => {
    const placeOf = (room: Room, id: string) => phone(room, id).scrubbing?.place;
    const flippedOver = run([flip("horizontal")], scrubbing);
    for (const id of ["a", "b", "c", "d", "e"]) {
      const { x, y } = placeOf(scrubbing, id)!;
      expect(placeOf(flippedOver, id)!.x).toBeCloseTo(1 - x);
      expect(placeOf(flippedOver, id)!.y).toBeCloseTo(y);
    }
    const more = run([joined("x")], scrubbing);
    expect(phone(more, "x").scrubbing).toMatchObject(DEFAULT_SCRUB);
    expect(placeOf(more, "x")).toBeUndefined();
  });

  it("goes back to mapping once the corners are gone for good, but not while others are found", () => {
    const again = run([left("a"), clear], scrubbing);
    expect([cornersOf(again), foundIn(again) !== undefined]).toEqual([undefined, true]);
    expect(emcee(again).step).toBe("scrubbing");
    expect(emcee(run([face(foundIn(again)!)], again)).step).toBe("scrubbing");
    expect(emcee(run([left("b"), clear], again)).step).toBe("mapping");
    expect(emcee(run([left("a"), left("b"), clear], scrubbing)).step).toBe("mapping");
    expect(emcee(run([left(cornersOf(scrubbing)![0]), pruned], scrubbing)).step).toBe("mapping");
  });

  it("keeps its settings through a reset, which ends it", () => {
    const scrub = {
      ...DEFAULT_SCRUB,
      radius: 0.4,
      sound: { on: true, kind: "pulse", hz: 880, maxVolume: 0.2 },
    } as const;
    const set = run([settle(scrub)], scrubbing);
    expect(front(set).scrub).toEqual(scrub);
    const after = run([reset], set);
    expect([emcee(after).step, emcee(after).scrub]).toEqual(["mapping", scrub]);
  });

  it("gives a room stored before a setting existed that setting's default", () => {
    const { fade, ...older } = { ...DEFAULT_SCRUB, radius: 0.4 };
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const scrub = older as typeof DEFAULT_SCRUB;
    const stored = { ...scrubbing, state: { ...scrubbing.state, scrub } };
    expect(front(stored).scrub).toEqual({ ...older, fade });
  });

  it("takes only settings within bounds", () => {
    expect(accepts({})).toBe(true);
    for (const wrong of [
      { radius: 0 },
      { radius: 2 },
      { glideMs: -1 },
      { fade: 1.1 },
      { colour: { on: true, hex: "red" } },
      { sound: { ...DEFAULT_SCRUB.sound, hz: 5 } },
      { sound: { ...DEFAULT_SCRUB.sound, maxVolume: 1.5 } },
    ]) {
      expect(accepts(wrong)).toBe(false);
    }
  });
});

describe("the room's sounds", () => {
  it("are the defaults until the emcee picks others, which a reset keeps", () => {
    expect(front(EMPTY).sounds).toEqual(DEFAULT_SOUNDS);
    const sounds = { ...DEFAULT_SOUNDS, arriving: "none", linking: "meet" } as const;
    const pick: Event = {
      type: "acted",
      role: "emcee",
      from: "emcee",
      action: { type: "sounds", sounds },
    };
    const room = run([pick, reset]);
    expect([front(room).sounds, emcee(room).sounds]).toEqual([sounds, sounds]);
  });
});
