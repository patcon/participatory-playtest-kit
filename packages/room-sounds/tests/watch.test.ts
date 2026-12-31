import { describe, expect, it } from "vite-plus/test";
import { AWAY_MS, roomWatcher } from "../src/watch.ts";
import type { Seen } from "../src/watch.ts";

const room = (people: string, links: ReadonlyArray<string> = []): Seen => ({
  people: people.split(""),
  links: links.map((pair) => ({ key: pair, who: pair.split("") })),
});

describe("what happens in a room", () => {
  it("is nothing for who and what is there at first", () => {
    expect(roomWatcher().look(room("ab", ["ab"]), 0)).toEqual([]);
  });

  it("is an arrival for each new person, and a link for each new one", () => {
    const watcher = roomWatcher();
    watcher.look(room("a"), 0);
    expect(watcher.look(room("abc", ["ab"]), 10)).toEqual([
      { what: "arriving", who: ["b"] },
      { what: "arriving", who: ["c"] },
      { what: "linking", who: ["a", "b"] },
    ]);
    expect(watcher.look(room("abc", ["ab"]), 20)).toEqual([]);
  });

  it("is the first arrival and link of an empty room, and a link made again after a reset", () => {
    const watcher = roomWatcher();
    watcher.look(room(""), 0);
    expect(watcher.look(room("ab", ["ab"]), 10)).toHaveLength(3);
    expect(watcher.look(room("ab"), 20)).toEqual([]);
    expect(watcher.look(room("ab", ["ab"]), 30)).toEqual([{ what: "linking", who: ["a", "b"] }]);
  });

  it("is leaving only once someone has been away a while", () => {
    const watcher = roomWatcher();
    watcher.look(room("ab"), 0);
    expect(watcher.look(room("a"), 100)).toEqual([]);
    expect(watcher.nextLook()).toBe(100 + AWAY_MS);
    expect(watcher.look(room("a"), 99 + AWAY_MS)).toEqual([]);
    expect(watcher.look(room("a"), 100 + AWAY_MS)).toEqual([{ what: "leaving", who: ["b"] }]);
    expect(watcher.nextLook()).toBeUndefined();
    expect(watcher.look(room("ab"), 9999)).toEqual([{ what: "arriving", who: ["b"] }]);
  });

  it("is nothing for someone who comes straight back", () => {
    const watcher = roomWatcher();
    watcher.look(room("ab"), 0);
    watcher.look(room("a"), 100);
    expect(watcher.look(room("ab"), 2000)).toEqual([]);
    expect(watcher.nextLook()).toBeUndefined();
    expect(watcher.look(room("ab"), 100 + AWAY_MS)).toEqual([]);
  });

  it("is nothing for a link that goes and comes back with someone, unless they had left", () => {
    const watcher = roomWatcher();
    watcher.look(room("ab", ["ab"]), 0);
    watcher.look(room("a"), 100);
    expect(watcher.look(room("ab", ["ab"]), 2000)).toEqual([]);
    watcher.look(room("a"), 3000);
    watcher.look(room("a"), 3000 + AWAY_MS);
    expect(watcher.look(room("ab", ["ab"]), 9000)).toEqual([
      { what: "arriving", who: ["b"] },
      { what: "linking", who: ["a", "b"] },
    ]);
  });
});
