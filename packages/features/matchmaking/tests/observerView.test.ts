import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { DEFAULT_SOUNDS } from "@workspace/room-sounds/settings";
import type { RoomSnapshot } from "../src/feature.ts";
import { observerView } from "../src/participant/observerView.ts";

const red = { type: "colour", name: "Red", hex: "#e6194b" } as const;

const snapshot = (over: Partial<RoomSnapshot>): RoomSnapshot => ({
  phase: "lobby",
  round: 0,
  config: DEFAULT_CONFIG,
  sounds: DEFAULT_SOUNDS,
  inputs: [],
  roundConfig: null,
  participants: [],
  groups: [],
  ...over,
});

describe("observerView", () => {
  it("waits in the lobby, with the next round's cue and found-count setting", () => {
    const view = observerView(
      snapshot({ config: { ...DEFAULT_CONFIG, cue: "birdsong", showFoundCount: true } }),
    );
    expect(view).toEqual({ me: { status: "waiting" }, nextCue: "birdsong", showFoundCount: true });
  });

  it("shows the first group's cue in a round, and its activity after", () => {
    const groups = [
      { cue: red, size: 3, found: 1 },
      { cue: { type: "colour", name: "Blue", hex: "#4363d8" } as const, size: 2, found: 0 },
    ];
    expect(observerView(snapshot({ phase: "round", round: 1, groups })).me).toEqual({
      status: "matched",
      cue: red,
      group: { size: 3, found: 1 },
    });
    expect(observerView(snapshot({ phase: "activity", round: 1, groups })).me.status).toBe(
      "activity",
    );
  });

  it("waits when a round has no groups", () => {
    expect(observerView(snapshot({ phase: "round", round: 1 })).me).toEqual({ status: "waiting" });
  });
});
