import { describe, expect, it } from "vite-plus/test";
import { applyEvent } from "@workspace/room";
import type { EventContext, RoomEvent } from "@workspace/room";
import { DEFAULT_NEIGHBOURHOODS, DEFAULT_TRACES } from "@workspace/valence/display";
import { DEFAULT_SETTINGS } from "@workspace/valence/feature";
import type { Activity, Valence } from "@workspace/valence/feature";
import { LATE_MS, valenceStatements } from "../src/feature.ts";
import type { EmceeAction, ValenceStatementsTypes } from "../src/feature.ts";
import { beforeAt } from "../src/playlist.ts";
import { RESPONSES_INPUT } from "../src/responses.ts";

type State = ValenceStatementsTypes["state"];
type Event = RoomEvent<ValenceStatementsTypes>;

/** What the room hands `reduce` at `now`, with each phone's latest valence and activity: one phone's 0 by default. */
function room(
  now = 0,
  valences: Record<string, Valence> = { p: 0 },
  activities: Record<string, Activity> = {},
): EventContext<ValenceStatementsTypes> {
  return {
    now,
    present: new Set([...Object.keys(valences), ...Object.keys(activities)]),
    latest: {
      valence: new Map(Object.entries(valences)),
      activity: new Map(Object.entries(activities)),
    },
  };
}

const apply = (state: State, event: Event, at = room()) =>
  applyEvent(valenceStatements, state, event, at).state;

const act = (state: State, action: EmceeAction, at = room()) =>
  apply(state, { type: "acted", role: "emcee", from: "emcee", action }, at);

/** A room whose playlist holds an item per id, each with its id in capitals for text. */
function playlist(...ids: Array<string>): State {
  return ids.reduce(
    (state, id) => act(state, { type: "add", id, text: id.toUpperCase(), before: null }),
    valenceStatements.initial,
  );
}

const parse = (action: unknown) => valenceStatements.actions.emcee.safeParse(action);
/** Whether a new item, and an edit, may have `text`. */
const takes = (text: string) =>
  [{ type: "add", before: null }, { type: "edit" }].map(
    (edit) => parse({ ...edit, id: "a", text }).success,
  );
const ids = (state: State) => state.items.map((item) => item.id);
const front = (state: State, now = 0) => valenceStatements.views.front(state, room(now));
const emcee = (state: State, now = 0) => valenceStatements.views.emcee(state, room(now));
const captureNow: EmceeAction = { type: "capture", delayS: 0 };

describe("the playlist", () => {
  it("shows its first item, and the next once that's saved, then none", () => {
    const state = playlist("a", "b");
    expect(front(valenceStatements.initial).text).toBeNull();
    expect(front(state)).toMatchObject({ text: "A", captures: 0 });
    const one = act(state, captureNow);
    expect(front(one)).toMatchObject({ text: "B", captures: 1 });
    expect(front(act(one, captureNow))).toMatchObject({ text: null, captures: 2 });
  });

  it("ignores an id it has", () => {
    const state = act(playlist("a"), { type: "add", id: "a", text: "again", before: null });
    expect(state.items.map((item) => item.text)).toEqual(["A"]);
  });

  it("adds before another item, so a list added before the current one keeps its order", () => {
    const add = (state: State, id: string, before: string) =>
      act(state, { type: "add", id, text: id, before });
    const state = act(playlist("a", "b"), captureNow);
    expect(ids(add(add(state, "x", "b"), "y", "b"))).toEqual(["a", "x", "y", "b"]);
    // "a" is saved by now: first of the rest, not ahead of it.
    expect(ids(add(state, "x", "a"))).toEqual(["a", "x", "b"]);
  });

  it("places a new item on the front, next, or at the end, whatever's saved", () => {
    const { items } = act(playlist("a", "b", "c"), captureNow);
    expect(beforeAt(items, "front")).toBe("b");
    expect(beforeAt(items, "next")).toBe("c");
    expect(beforeAt(items, "end")).toBeNull();
    expect(beforeAt(playlist("a").items, "next")).toBeNull();
    expect(beforeAt([], "front")).toBeNull();
  });

  it("trims text, and refuses it empty", () => {
    expect(parse({ type: "add", id: "a", text: "  Hi \n", before: null }).data).toMatchObject({
      text: "Hi",
    });
    expect(parse({ type: "add", id: "a", text: "  ", before: null }).success).toBe(false);
    expect(parse({ type: "edit", id: "a", text: "" }).success).toBe(false);
    expect(parse({ type: "capture", delayS: -1 }).success).toBe(false);
  });

  it("takes text up to 140 characters, not counting the space around it", () => {
    expect(takes(` ${"x".repeat(140)} `)).toEqual([true, true]);
    expect(takes("x".repeat(141))).toEqual([false, false]);
  });

  it("moves an item before another, or to the end", () => {
    const state = playlist("a", "b", "c");
    expect(ids(act(state, { type: "move", id: "c", before: "a" }))).toEqual(["c", "a", "b"]);
    expect(ids(act(state, { type: "move", id: "a", before: "c" }))).toEqual(["b", "a", "c"]);
    expect(ids(act(state, { type: "move", id: "a", before: null }))).toEqual(["b", "c", "a"]);
    for (const before of ["a", "gone"]) {
      expect(ids(act(state, { type: "move", id: "a", before }))).toEqual(["a", "b", "c"]);
    }
  });

  it("locks what's saved: it can't change, go or move, and nothing goes ahead of it", () => {
    const state = act(playlist("a", "b", "c"), captureNow);
    for (const action of [
      { type: "edit", id: "a", text: "other" },
      { type: "remove", id: "a" },
      { type: "move", id: "a", before: null },
      { type: "move", id: "c", before: "a" },
    ] satisfies Array<EmceeAction>) {
      expect(act(state, action).items).toEqual(state.items);
    }
    expect(ids(act(state, { type: "move", id: "c", before: "b" }))).toEqual(["a", "c", "b"]);
  });
});

describe("a capture", () => {
  it("saves every phone's valence, none for one on its start screen or that can't tell", () => {
    const at = room(
      5,
      { a: 0.5, lifted: null, back: 1 },
      { a: "active", back: "arrived", new: "arrived" },
    );
    expect(act(playlist("x"), captureNow, at).items[0].saved).toEqual({
      at: 5,
      responses: { a: 0.5, lifted: null, back: null, new: null },
    });
  });

  it("saves nothing while no phone has a valence, at once or at a countdown's end", () => {
    const state = playlist("a");
    const nobody = room(0, {});
    const noneYet = room(0, { lifted: null, back: 1 }, { back: "arrived" });
    for (const at of [nobody, noneYet]) {
      expect(act(state, captureNow, at)).toEqual(state);
      const counting = act(state, { type: "capture", delayS: 3 }, at);
      expect(apply(counting, { type: "timer" }, { ...at, now: 3000 })).toEqual(state);
    }
  });

  it("does nothing with no item to save", () => {
    expect(act(valenceStatements.initial, { type: "capture", delayS: 3 })).toEqual(
      valenceStatements.initial,
    );
  });

  it("after a countdown takes the valences as they are when it ends", () => {
    const state = act(playlist("a", "b"), { type: "capture", delayS: 3 }, room(1000, { p: -1 }));
    expect(valenceStatements.timerAt?.(state)).toBe(4000);
    expect(front(state, 1500)).toMatchObject({ text: "A", captureMs: 2500, captures: 0 });
    expect(emcee(state, 1500).captureMs).toBe(2500);
    const after = apply(state, { type: "timer" }, room(4001, { p: 1 }));
    expect(after.items[0].saved).toEqual({ at: 4001, responses: { p: 1 } });
    expect(after.captureAt).toBeNull();
    expect(front(after)).toMatchObject({ text: "B", captureMs: null });
  });

  it("can't start while a countdown runs", () => {
    const state = act(playlist("a"), { type: "capture", delayS: 3 });
    expect(act(state, captureNow, room(10))).toEqual(state);
    expect(act(state, { type: "capture", delayS: 10 }, room(10))).toEqual(state);
  });

  it("is called off by the emcee, or when the timer comes far too late", () => {
    const state = act(playlist("a"), { type: "capture", delayS: 3 });
    const cancelled = act(state, { type: "cancel" });
    expect(valenceStatements.timerAt?.(cancelled)).toBeUndefined();
    const late = apply(state, { type: "timer" }, room(3000 + LATE_MS + 1, { p: 1 }));
    expect(late).toEqual(cancelled);
    expect(apply(state, { type: "timer" }, room(3000 + LATE_MS)).items[0].saved).not.toBeNull();
  });

  it("is called off when the item people are answering changes, and by nothing else", () => {
    const state = act(playlist("a", "b", "c"), { type: "capture", delayS: 3 });
    const counting = (action: EmceeAction) => act(state, action).captureAt !== null;
    expect(counting({ type: "edit", id: "a", text: "other" })).toBe(false);
    expect(counting({ type: "remove", id: "a" })).toBe(false);
    expect(counting({ type: "move", id: "b", before: "a" })).toBe(false);
    expect(counting({ type: "move", id: "a", before: null })).toBe(false);
    expect(counting({ type: "edit", id: "a", text: "A" })).toBe(true);
    expect(counting({ type: "edit", id: "b", text: "other" })).toBe(true);
    expect(counting({ type: "remove", id: "b" })).toBe(true);
    expect(counting({ type: "move", id: "c", before: "b" })).toBe(true);
    expect(counting({ type: "add", id: "d", text: "D", before: null })).toBe(true);
    expect(counting({ type: "add", id: "d", text: "D", before: "a" })).toBe(false);
    expect(counting({ type: "show", front: { kind: "bars" } })).toBe(true);
  });
});

describe("valence's part", () => {
  it("starts on neighbourhoods, and goes as in valence", () => {
    const state = playlist("a");
    expect(front(state).valence.display).toEqual(DEFAULT_NEIGHBOURHOODS);
    const settings = { ...DEFAULT_SETTINGS, levels: 3 };
    const configured = act(state, { type: "configure", settings });
    expect(valenceStatements.views.participant(configured, "p", room())).toEqual({
      ...settings,
      item: "a",
    });
    const playing = apply(configured, {
      type: "acted",
      role: "front",
      from: "f",
      action: { type: "playing", playing: true },
    });
    expect(emcee(playing).valence.audio.playing).toBe(true);
    expect(ids(playing)).toEqual(["a"]);
  });

  it("gives the front the responses its display reads, never among the inputs the emcee keeps", () => {
    const saved = act(playlist("a"), captureNow, room(0, { p: 1 }));
    const state = act(saved, {
      type: "show",
      front: {
        ...DEFAULT_TRACES,
        colorBy: { by: "column", column: { dataset: RESPONSES_INPUT, column: "A" } },
      },
    });
    expect(front(state).valence.inputs.map((input) => input.id)).toEqual([RESPONSES_INPUT]);
    expect(emcee(state).valence.inputs).toEqual([]);
    expect(state.valence.inputs).toBeUndefined();
  });
});
