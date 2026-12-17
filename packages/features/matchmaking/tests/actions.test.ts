import { describe, expect, it } from "vite-plus/test";
import { DEFAULT_CONFIG } from "../src/config.ts";
import { EmceeActionSchema, ParticipantActionSchema } from "../src/feature.ts";

/**
 * Ported from the playtest kit's `src/room/protocol.test.ts`. The room's one `act` callable now reads
 * the socket and hands each action to the feature's schema for the sender's role, so these check the
 * schemas. The old view parsers (`parseToParticipant`, `parseToHost`) have no counterpart: a screen
 * takes the view its own feature built without parsing it again.
 */
const participant = (value: unknown) => ParticipantActionSchema.safeParse(value).data ?? null;
const emcee = (value: unknown) => EmceeActionSchema.safeParse(value).data ?? null;

describe("participant actions", () => {
  it("reads ready, and found ticked or unticked", () => {
    expect(participant({ type: "ready" })).toEqual({ type: "ready" });
    expect(participant({ extra: 1, found: true, type: "found" })).toEqual({
      found: true,
      type: "found",
    });
    expect(participant({ found: false, type: "found" })).toEqual({ found: false, type: "found" });
  });

  it("rejects anything else, including found without a yes or no", () => {
    for (const raw of [
      null,
      [],
      { type: "start" },
      {},
      { type: "found" },
      { found: "yes", type: "found" },
    ]) {
      expect(participant(raw)).toBeNull();
    }
  });
});

describe("emcee actions", () => {
  it("reads the round controls and a valid config", () => {
    for (const type of ["moveOn", "back", "reset"]) {
      expect(emcee({ type })).toEqual({ type });
    }
    expect(emcee({ type: "start", seed: 7 })).toEqual({ type: "start", seed: 7 });
    expect(emcee({ config: DEFAULT_CONFIG, type: "config" })).toEqual({
      config: DEFAULT_CONFIG,
      type: "config",
    });
    const diverse = {
      ...DEFAULT_CONFIG,
      algorithm: { by: "diversity", aim: "max", fields: [{ dataset: "s", column: "c" }] },
    };
    expect(emcee({ config: diverse, type: "config" })).toEqual({ config: diverse, type: "config" });
    const coloured = { ...DEFAULT_CONFIG, frontColour: { dataset: "s", column: "c" } };
    expect(emcee({ config: coloured, type: "config" })).toEqual({
      config: coloured,
      type: "config",
    });
  });

  it("reads a config from before the front's colours as having none", () => {
    const { frontColour: _, ...older } = DEFAULT_CONFIG;
    expect(emcee({ config: older, type: "config" })).toEqual({
      config: { ...older, frontColour: null },
      type: "config",
    });
  });

  it("rejects a start without a whole, unsigned 32-bit seed", () => {
    for (const seed of [undefined, -1, 1.5, 2 ** 32, "7"]) {
      expect(emcee({ type: "start", seed })).toBeNull();
    }
  });

  it("rejects a config with a bad grouping, algorithm, cue, found-count switch or front colour", () => {
    const bad = [
      { ...DEFAULT_CONFIG, grouping: { by: "groupSize", fit: "smart", groupSize: 1 } },
      { ...DEFAULT_CONFIG, grouping: { by: "groupCount", groupCount: 2.5 } },
      { ...DEFAULT_CONFIG, grouping: { by: "groupSize", fit: "smart", groupSize: 1000 } },
      { ...DEFAULT_CONFIG, grouping: { by: "bogus" } },
      { ...DEFAULT_CONFIG, grouping: { by: "groupSize", groupSize: 3 } },
      { ...DEFAULT_CONFIG, grouping: { by: "groupSize", fit: "nearest", groupSize: 3 } },
      { ...DEFAULT_CONFIG, grouping: { by: "size", fit: "smart", size: 3 } },
      { ...DEFAULT_CONFIG, algorithm: "random" },
      { ...DEFAULT_CONFIG, algorithm: { by: "diversity", aim: "most", fields: [] } },
      { ...DEFAULT_CONFIG, algorithm: { by: "diversity", aim: "max", fields: [{ dataset: "a" }] } },
      { ...DEFAULT_CONFIG, cue: "smell" },
      { ...DEFAULT_CONFIG, cue: "toString" },
      { ...DEFAULT_CONFIG, showFoundCount: "yes" },
      { ...DEFAULT_CONFIG, frontColour: { dataset: "a" } },
      { ...DEFAULT_CONFIG, frontColour: "a.c" },
    ];
    for (const config of bad) {
      expect(emcee({ config, type: "config" })).toBeNull();
    }
  });
});

describe("inputs", () => {
  const sample = { kind: "sample", sample: "upbringing", seed: 3 };
  const table = {
    kind: "table",
    dataset: {
      producedBy: "Check-in",
      ids: ["a"],
      columns: { age: { kind: "number", values: [30] } },
    },
  };

  it("reads a list of samples and tables, each with its own id", () => {
    const inputs = [
      { id: "upbringing", source: sample },
      { id: "check-in", source: table },
    ];
    expect(emcee({ inputs, type: "inputs" })).toEqual({ inputs, type: "inputs" });
  });

  it("rejects two inputs with one id, an unknown sample, or a table whose columns don't fit its ids", () => {
    const bad = [
      [
        { id: "x", source: sample },
        { id: "x", source: table },
      ],
      [{ id: "x", source: { ...sample, sample: "weather" } }],
      [{ id: "x", source: { ...table, dataset: { ...table.dataset, ids: ["a", "b"] } } }],
      [{ id: "", source: sample }],
    ];
    for (const inputs of bad) {
      expect(emcee({ inputs, type: "inputs" })).toBeNull();
    }
  });
});
