import type { ChannelsOf } from "@workspace/room";
import type { StreamSnapshot } from "@workspace/room/client";
import { valenceAt } from "@workspace/valence-traces/traces";
import { describe, expect, it } from "vite-plus/test";
import type { Activity, Cluster, Valence, ValenceTypes } from "../feature.ts";
import { createFeed, feed, readingsOf, writeFeed } from "./traceFeed.ts";

const STEP = 50;

/** Writes the ring every 50 ms from `from` to `to`, inclusive. */
function writeFrom(f: ReturnType<typeof createFeed>, from: number, to: number) {
  for (let at = from; at <= to; at += STEP) {
    writeFeed(f, at);
  }
}

describe("readingsOf", () => {
  it("is each phone's valence, NaN for a null or a phone on its start screen", () => {
    const snapshot: StreamSnapshot<ChannelsOf<ValenceTypes>> = new Map<
      "valence" | "activity" | "cluster",
      ReadonlyMap<string, Valence | Activity | Cluster>
    >([
      [
        "valence",
        new Map([
          ["a", 0.5],
          ["b", null],
          ["c", 0.2],
        ]),
      ],
      [
        "activity",
        new Map<string, Activity>([
          ["c", "arrived"],
          ["d", "active"],
        ]),
      ],
    ]);
    const readings = readingsOf(snapshot);
    expect(readings.get("a")).toBe(0.5);
    expect(["b", "c", "d"].map((id) => readings.get(id))).toEqual([
      Number.NaN,
      Number.NaN,
      Number.NaN,
    ]);
  });
});

describe("the front's trace feed", () => {
  it("writes each phone a beat behind, gliding between the valences it received", () => {
    const f = createFeed(100);
    feed(f, new Map([["a", 0]]), 1000);
    feed(f, new Map([["a", 1]]), 1100);
    writeFrom(f, 1100, 1300);
    const written = Array.from({ length: f.traces.head }, (_, t) => valenceAt(f.traces, "a", t));
    // At 1100, 1150, ... the ring holds where the phone was 100 ms before.
    expect(written).toEqual([0, 0.5, 1, 1, 1]);
  });

  it("leaves a gap from a null's moment, and for a phone that's gone, then forgets it", () => {
    const f = createFeed(0);
    feed(f, new Map([["a", 0.5]]), 0);
    writeFrom(f, 0, 50);
    feed(f, new Map([["a", Number.NaN]]), 60);
    writeFrom(f, 100, 100);
    feed(f, new Map([["a", -0.5]]), 110);
    writeFrom(f, 150, 150);
    feed(f, new Map(), 160);
    writeFrom(f, 200, 250);
    const written = Array.from({ length: f.traces.head }, (_, t) => valenceAt(f.traces, "a", t));
    expect(written).toEqual([0.5, 0.5, Number.NaN, -0.5, Number.NaN, Number.NaN]);
    expect(f.samples.has("a")).toBe(false);
  });

  it("holds the longest trail the dialog allows", () => {
    expect(createFeed(100).traces.capacity).toBeGreaterThanOrEqual(300 * 20);
  });
});
