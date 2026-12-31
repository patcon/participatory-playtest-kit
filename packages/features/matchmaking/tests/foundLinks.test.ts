import { describe, expect, it } from "vite-plus/test";
import type { ParticipantStatus, ParticipantSummary } from "../src/feature.ts";
import { foundLinks, joinings } from "../src/front/foundLinks.ts";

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

const keys = (...people: Array<ParticipantSummary>) => joinings(people).map(({ key }) => key);

describe("joinings", () => {
  it("has none for the first in a group to be found, and one for each who joins them", () => {
    const ids = ["a", "b", "c", "d"];
    const counts = [0, 1, 2, 3, 4].map(
      (found) =>
        joinings(ids.map((id, i) => person(id, i < found ? "found" : "matched", 0))).length,
    );
    expect(counts).toEqual([0, 0, 1, 2, 3]);
  });

  it("keeps those there as another joins, whatever order they're listed in", () => {
    const before = keys(
      person("a", "matched", 0),
      person("b", "found", 0),
      person("c", "found", 0),
    );
    const after = keys(person("a", "found", 0), person("b", "found", 0), person("c", "found", 0));
    expect(after).toHaveLength(2);
    expect(after).toEqual(expect.arrayContaining(before));
  });

  it("keeps groups apart", () => {
    const people = [0, 1].flatMap((g) => [
      person(`a${g}`, "found", g),
      person(`b${g}`, "found", g),
    ]);
    expect(joinings(people).map(({ who }) => who)).toEqual([
      ["a0", "b0"],
      ["a1", "b1"],
    ]);
  });
});
