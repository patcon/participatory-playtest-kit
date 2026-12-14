import { describe, expect, it } from "vite-plus/test";
import { diffItems } from "./particleEvents.ts";
import type { ParticleItem } from "./particleEvents.ts";

function present(id: string, pulses = 0): ParticleItem {
  return { id, present: true, pulses };
}

function absent(id: string, pulses = 1): ParticleItem {
  return { id, present: false, pulses };
}

describe("diffItems", () => {
  it("shows everything already present in place on the first list, rather than flying it in", () => {
    expect(diffItems(null, [present("a"), present("b", 3), absent("c")])).toEqual([
      { id: "a", type: "appear" },
      { id: "b", type: "appear" },
    ]);
  });

  it("brings in an item that appears in the list", () => {
    expect(diffItems([present("a")], [present("a"), present("b")])).toEqual([
      { id: "b", type: "arrive" },
    ]);
  });

  it("brings back an item that was absent and is present again", () => {
    expect(diffItems([absent("a")], [present("a")])).toEqual([{ id: "a", type: "arrive" }]);
  });

  it("pulses once for a pulse, and once for several between lists", () => {
    expect(diffItems([present("a", 1)], [present("a", 2)])).toEqual([{ id: "a", type: "pulse" }]);
    expect(diffItems([present("a", 1)], [present("a", 4)])).toEqual([{ id: "a", type: "pulse" }]);
  });

  it("doesn’t pulse when the count goes back to zero", () => {
    expect(diffItems([present("a", 5)], [present("a", 0)])).toEqual([]);
  });

  it("sends off an item that becomes absent, and one dropped from the list", () => {
    expect(diffItems([present("a", 2), present("b")], [absent("a", 2)])).toEqual([
      { id: "a", type: "depart" },
      { id: "b", type: "depart" },
    ]);
  });

  it("only brings in an item that arrives having pulsed meanwhile", () => {
    expect(diffItems([absent("a", 1)], [present("a", 2)])).toEqual([{ id: "a", type: "arrive" }]);
  });

  it("does nothing when nothing changed", () => {
    expect(diffItems([present("a", 1), absent("b")], [present("a", 1), absent("b")])).toEqual([]);
  });
});
