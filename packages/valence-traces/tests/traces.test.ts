import { describe, expect, it } from "vite-plus/test";
import { createTraces, valenceAt, writeTraces } from "../src/traces.ts";

const write = (traces: ReturnType<typeof createTraces>, readings: Record<string, number>) =>
  writeTraces(traces, new Map(Object.entries(readings)));

describe("the valence ring", () => {
  it("holds `seconds` at `rate`, and one sample more", () => {
    const traces = createTraces({ rate: 10, seconds: 2 });
    expect(traces.rate).toBe(10);
    expect(traces.capacity).toBe(21);
  });

  it("reads back each participant's samples by when they were written", () => {
    const traces = createTraces({ rate: 4, seconds: 1 });
    write(traces, { a: 0.5, b: -1 });
    write(traces, { a: 0.25, b: -0.5 });
    expect(traces.head).toBe(2);
    expect([valenceAt(traces, "a", 0), valenceAt(traces, "a", 1)]).toEqual([0.5, 0.25]);
    expect([valenceAt(traces, "b", 0), valenceAt(traces, "b", 1)]).toEqual([-1, -0.5]);
  });

  it("reads between two samples along the line between them", () => {
    const traces = createTraces({ rate: 4, seconds: 1 });
    write(traces, { a: 0 });
    write(traces, { a: 1 });
    expect(valenceAt(traces, "a", 0.25)).toBeCloseTo(0.25);
  });

  it("forgets samples older than its capacity as it wraps round", () => {
    const traces = createTraces({ rate: 2, seconds: 1 });
    for (let t = 0; t < 7; t++) {
      write(traces, { a: t / 10 });
    }
    expect(traces.capacity).toBe(3);
    expect(valenceAt(traces, "a", 3)).toBeNaN();
    expect([4, 5, 6].map((t) => valenceAt(traces, "a", t))).toEqual(
      [0.4, 0.5, 0.6].map(Math.fround),
    );
    expect(valenceAt(traces, "a", 7)).toBeNaN();
  });

  it("is NaN for a participant missing from a write, or sending NaN, and between that and a reading", () => {
    const traces = createTraces({ rate: 10, seconds: 1 });
    write(traces, { a: 0.5, b: 0.5 });
    write(traces, { b: 0.5 });
    write(traces, { a: Number.NaN, b: 0.5 });
    write(traces, { a: 1, b: 0.5 });
    expect(valenceAt(traces, "a", 1)).toBeNaN();
    expect(valenceAt(traces, "a", 2)).toBeNaN();
    expect(valenceAt(traces, "a", 2.5)).toBeNaN();
    expect(valenceAt(traces, "a", 3)).toBe(1);
  });

  it("is NaN for someone it has never had a reading from", () => {
    const traces = createTraces({ rate: 10, seconds: 1 });
    write(traces, { a: 0.5, b: Number.NaN });
    expect(valenceAt(traces, "b", 0)).toBeNaN();
    expect(valenceAt(traces, "c", 0)).toBeNaN();
  });

  it("keeps a participant who has gone until their samples age out, then has nothing for them", () => {
    const traces = createTraces({ rate: 2, seconds: 1 });
    write(traces, { a: 0.5 });
    write(traces, {});
    write(traces, {});
    expect(valenceAt(traces, "a", 0)).toBe(0.5);
    write(traces, {});
    write(traces, { a: -0.5 });
    expect(valenceAt(traces, "a", 0)).toBeNaN();
    expect(valenceAt(traces, "a", 4)).toBe(-0.5);
  });

  it("makes room for more participants than it started with", () => {
    const traces = createTraces({ rate: 2, seconds: 1, rows: 1 });
    const ids = ["a", "b", "c", "d", "e"];
    write(traces, Object.fromEntries(ids.map((id, i) => [id, i / 10])));
    write(traces, Object.fromEntries(ids.map((id, i) => [id, -(i + 1) / 10])));
    expect(ids.map((id) => valenceAt(traces, id, 0))).toEqual(
      [0, 0.1, 0.2, 0.3, 0.4].map(Math.fround),
    );
    expect(ids.map((id) => valenceAt(traces, id, 1))).toEqual(
      [-0.1, -0.2, -0.3, -0.4, -0.5].map(Math.fround),
    );
  });

  it("gives a newcomer none of an earlier participant's samples", () => {
    const traces = createTraces({ rate: 2, seconds: 1, rows: 1 });
    write(traces, { a: 0.9 });
    write(traces, {});
    write(traces, {});
    write(traces, {});
    write(traces, { b: 0.1 });
    expect([1, 2, 3].map((t) => valenceAt(traces, "b", t))).toEqual([
      Number.NaN,
      Number.NaN,
      Number.NaN,
    ]);
    expect(valenceAt(traces, "b", 4)).toBe(Math.fround(0.1));
  });
});
