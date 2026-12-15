import { describe, expect, it } from "vite-plus/test";
import type { ParticipantStatus, ParticipantSummary } from "../src/feature.ts";
import { foundLinks } from "../src/front/foundLinks.ts";

const person = (id: string, status: ParticipantStatus, group: number | null = null) =>
  ({ id, status, group }) satisfies ParticipantSummary;

describe("foundLinks", () => {
  it("links no one while nobody has found anyone", () => {
    expect(
      foundLinks([person("a", "waiting"), person("b", "matched", 0), person("c", "matched", 0)]),
    ).toEqual([]);
  });

  it("links one who has found their group to no one until another has too", () => {
    expect(foundLinks([person("a", "found", 0), person("b", "matched", 0)])).toEqual([]);
  });

  it("links every pair who have found each other, in their group only", () => {
    expect(
      foundLinks([
        person("a", "found", 0),
        person("b", "found", 1),
        person("c", "found", 0),
        person("d", "matched", 0),
        person("e", "found", 0),
        person("f", "found", 1),
      ]),
    ).toEqual([
      ["a", "c"],
      ["a", "e"],
      ["c", "e"],
      ["b", "f"],
    ]);
  });

  it("links a whole group once it has moved on to the activity", () => {
    expect(foundLinks([person("a", "activity", 0), person("b", "activity", 0)])).toEqual([
      ["a", "b"],
    ]);
  });
});
