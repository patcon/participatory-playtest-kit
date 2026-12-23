import { applyEvent } from "@workspace/room";
import type { ParticipantId, RoomEvent } from "@workspace/room";
import { describe, expect, it } from "vite-plus/test";
import { arrivals } from "../src/feature.ts";
import type { ArrivalsState, ArrivalsTypes, EmceeAction } from "../src/feature.ts";

type Event = RoomEvent<ArrivalsTypes>;

interface Room {
  state: ArrivalsState;
  present: ReadonlySet<ParticipantId>;
  now: number;
  latest: Record<never, never>;
}

const EMPTY: Room = { state: arrivals.initial, present: new Set(), now: 0, latest: {} };

function run(events: ReadonlyArray<Event>, from: Room = EMPTY): Room {
  return events.reduce<Room>(({ state, present }, event) => {
    const here = new Set(present);
    if (event.type === "joined") {
      here.add(event.id);
    } else if (event.type === "left") {
      here.delete(event.id);
    }
    return {
      state: applyEvent(arrivals, state, event, { present: here, now: 0, latest: {} }).state,
      present: here,
      now: 0,
      latest: {},
    };
  }, from);
}

const countIn = ({ state, present }: Room): number =>
  arrivals.views.front(state, { present, now: 0 }).count;

const joined = (id: string): Event => ({ type: "joined", id });
const left = (id: string): Event => ({ type: "left", id });
const pruned: Event = { type: "pruned" };
const ready = (id: string): Event => ({
  type: "acted",
  role: "participant",
  from: id,
  action: { type: "ready" },
});
const arrive = (id: string): Array<Event> => [joined(id), ready(id)];
const emcee = (action: EmceeAction): Event => ({
  type: "acted",
  role: "emcee",
  from: "emcee",
  action,
});

describe("reduce", () => {
  it("counts each phone once, until it leaves", () => {
    const room = run([...arrive("a"), ready("a"), ...arrive("b"), left("a")]);
    expect(countIn(room)).toBe(1);
    expect(arrivals.views.emcee(room.state, room)).toMatchObject({ connected: 1, ready: 1 });
  });

  it("keeps a phone's Ready when it leaves, so it counts again when it's back", () => {
    const away = run([...arrive("a"), left("a")]);
    expect(countIn(away)).toBe(0);
    expect(countIn(run([joined("a")], away))).toBe(1);
  });

  it("goes to any phase the emcee picks", () => {
    expect(run([emcee({ type: "phase", phase: "activity" })]).state.phase).toBe("activity");
    const back = run([
      emcee({ type: "phase", phase: "activity" }),
      emcee({ type: "phase", phase: "arriving" }),
    ]);
    expect(back.state.phase).toBe("arriving");
  });

  it("changes nothing when the emcee picks the phase the room is on", () => {
    expect(run([emcee({ type: "phase", phase: "arriving" })]).state).toEqual(arrivals.initial);
    const twice = run([
      emcee({ type: "phase", phase: "activity" }),
      emcee({ type: "phase", phase: "activity" }),
    ]);
    expect(twice.state.finales).toBe(1);
  });

  it("goes back to arriving on reset, with phones here still counted, and prunes who's here", () => {
    const { state, present } = run([...arrive("a"), emcee({ type: "phase", phase: "activity" })]);
    const next = applyEvent(arrivals, state, emcee({ type: "reset" }), {
      present,
      now: 0,
      latest: {},
    });
    expect(next.state.phase).toBe("arriving");
    expect(countIn({ state: next.state, present, now: 0, latest: {} })).toBe(1);
    expect(next.prune).toBe(true);
  });

  it("forgets on reset the phones that left, and those the prune drops", () => {
    const reset = run([...arrive("a"), ...arrive("b"), left("b"), emcee({ type: "reset" })]);
    expect(reset.state.ready).toEqual(["a"]);
    expect(countIn(run([left("a"), pruned, joined("a")], reset))).toBe(0);
  });

  it("has sound before the first join on, until the emcee turns it off", () => {
    expect(arrivals.initial.soundBeforeJoin).toBe(true);
    const off = run([emcee({ type: "soundBeforeJoin", soundBeforeJoin: false })]);
    expect(off.state.soundBeforeJoin).toBe(false);
  });

  it("plays the deep note until the emcee picks another sound", () => {
    expect(arrivals.initial.sound).toBe("deepNote");
    expect(run([emcee({ type: "sound", sound: "jungle" })]).state.sound).toBe("jungle");
  });

  it("shows the numbers until the emcee hides them", () => {
    expect(arrivals.initial.showNumbers).toBe(true);
    const hidden = run([emcee({ type: "showNumbers", showNumbers: false })]);
    expect(hidden.state.showNumbers).toBe(false);
  });

  it("goes dark to light until the emcee picks another visual", () => {
    expect(arrivals.initial.visual).toBe("darkToLight");
    const sundown = run([emcee({ type: "visual", visual: "sundownLightning" })]);
    expect(sundown.state.visual).toBe("sundownLightning");
  });

  it("counts connected phones or only ready ones, by the data source", () => {
    const joinedTwo = run([joined("a"), joined("b"), ready("b")]);
    expect(countIn(joinedTwo)).toBe(1);
    expect(countIn(run([emcee({ type: "source", source: "connected" })], joinedTwo))).toBe(2);
  });

  it("moves on to the activity, with a finale, when arrivals reach the threshold", () => {
    const { state } = run([
      emcee({ type: "threshold", threshold: 2 }),
      ...arrive("a"),
      ...arrive("b"),
    ]);
    expect(state.phase).toBe("activity");
    expect(state.finales).toBe(1);
  });

  it("moves on to the activity when the threshold drops to the count", () => {
    const { state } = run([
      ...arrive("a"),
      ...arrive("b"),
      emcee({ type: "threshold", threshold: 2 }),
    ]);
    expect(state.phase).toBe("activity");
  });

  it("counts a finale when the emcee moves on early, too", () => {
    expect(run([emcee({ type: "phase", phase: "activity" })]).state.finales).toBe(1);
  });

  it("plays the finale again, rather than staying, after back onto a full room", () => {
    const full = run([emcee({ type: "threshold", threshold: 1 }), ...arrive("a")]);
    const { state } = run([emcee({ type: "phase", phase: "arriving" })], full);
    expect(state.phase).toBe("activity");
    expect(state.finales).toBe(full.state.finales + 1);
  });

  it("counts no finale while the room stays on the activity", () => {
    const { state } = run([
      emcee({ type: "phase", phase: "activity" }),
      emcee({ type: "threshold", threshold: 1 }),
      ...arrive("a"),
    ]);
    expect(state.phase).toBe("activity");
    expect(state.finales).toBe(1);
  });
});

describe("views", () => {
  const { state, present } = run([
    emcee({ type: "threshold", threshold: 10 }),
    joined("a"),
    ...arrive("b"),
    ...arrive("c"),
    emcee({ type: "sound", sound: "jungle" }),
  ]);

  it("shows phones and the front the count, the phase and the look, and nothing else", () => {
    const view = {
      phase: "arriving",
      count: 2,
      threshold: 10,
      finales: 0,
      sound: "jungle",
      soundBeforeJoin: true,
      visual: "darkToLight",
      showNumbers: true,
    };
    expect(arrivals.views.participant(state, "a", { present, now: 0 })).toEqual(view);
    expect(arrivals.views.front(state, { present, now: 0 })).toEqual(view);
  });

  it("shows the emcee the settings, the count, and how many phones are here and ready", () => {
    expect(arrivals.views.emcee(state, { present, now: 0 })).toEqual({
      phase: "arriving",
      threshold: 10,
      source: "ready",
      sound: "jungle",
      soundBeforeJoin: true,
      visual: "darkToLight",
      showNumbers: true,
      count: 2,
      connected: 3,
      ready: 2,
    });
  });
});
