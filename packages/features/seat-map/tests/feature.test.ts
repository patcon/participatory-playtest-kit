import { applyEvent } from "@workspace/room";
import type { ParticipantId, RoomEvent } from "@workspace/room";
import { describe, expect, it } from "vite-plus/test";
import { nthCode, seatMap } from "../src/feature.ts";
import type { ArrangeAction, SeatMapState, SeatMapTypes } from "../src/feature.ts";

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

const codeOf = (room: Room, id: string) => seatMap.views.participant(room.state, id, room).code!;
const phone = (room: Room, id: string) => seatMap.views.participant(room.state, id, room);

/** Who's in the corners, as the front and the emcee both see it. */
const cornersOf = (room: Room) => {
  const { corners } = seatMap.views.front(room.state, room);
  expect(seatMap.views.emcee(room.state, room).corners).toEqual(corners);
  return corners;
};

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
  const spreadRing = run([spread], ring);
  const [topLeft, topRight, bottomRight, bottomLeft] = cornersOf(spreadRing)!;

  it("puts four people in the corners, whether the emcee or the front asks", () => {
    expect(cornersOf(ring)).toBeUndefined();
    expect(new Set(cornersOf(spreadRing))).toEqual(new Set(["a", "b", "c", "d"]));
    const byFront = run([arrange({ type: "spread" }, "front")], ring);
    expect(cornersOf(byFront)).toEqual(cornersOf(spreadRing));
  });

  it("does nothing with fewer than four linked, nor flips or turns before it's spread", () => {
    expect(cornersOf(run([spread], four))).toBeUndefined();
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

  it("keeps the flips when it's spread again", () => {
    const over = run([flip("vertical"), turn], spreadRing);
    expect(cornersOf(run([spread], over))).toEqual(cornersOf(over));
  });

  it("goes back to no corners on a reset, or once someone in one is forgotten", () => {
    expect(cornersOf(run([reset], spreadRing))).toBeUndefined();
    expect(cornersOf(run([left("a")], spreadRing))).toEqual(cornersOf(spreadRing));
    expect(cornersOf(run([left("a"), pruned], spreadRing))).toBeUndefined();
    expect(cornersOf(run([joined("e"), left("e"), pruned], spreadRing))).toEqual(
      cornersOf(spreadRing),
    );
  });

  it("works in a room stored before the map could be spread", () => {
    const { corners: _, ...stored } = ring.state;
    expect(cornersOf(run([spread], { ...ring, state: stored }))).toBeDefined();
  });
});
