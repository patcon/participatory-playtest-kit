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

/** The joinings in a group of three with these found. */
const found = (...ids: Array<string>) =>
  joinings(["a", "b", "c"].map((id) => person(id, ids.includes(id) ? "found" : "matched", 0)));

describe("joinings", () => {
  it("has none for one found alone, then one for each of those found, first the one it's for", () => {
    expect(found("b")).toEqual([]);
    expect(found("b", "c").map(({ who }) => who)).toEqual([
      ["b", "c"],
      ["c", "b"],
    ]);
  });

  it("has only the one who joins as new, whatever order they're listed in", () => {
    const before = new Set(found("b", "c").map(({ key }) => key));
    const fresh = found("a", "b", "c").filter(({ key }) => !before.has(key));
    expect(fresh.map(({ who }) => who[0])).toEqual(["a"]);
  });

  it("keeps groups apart", () => {
    const people = [0, 1].flatMap((g) => [
      person(`a${g}`, "found", g),
      person(`b${g}`, "found", g),
    ]);
    expect(joinings(people).map(({ who }) => who.join(""))).toEqual([
      "a0b0",
      "b0a0",
      "a1b1",
      "b1a1",
    ]);
  });
});
