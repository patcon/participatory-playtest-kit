import { describe, expect, it } from "vite-plus/test";
import { phoneRow } from "./phoneSummary.ts";
import { dropLeft, firstShown, nextShown } from "./shownRows.ts";

const a = phoneRow("a", 0.5, "active");
const b = phoneRow("b", -0.5, "active");
const c = phoneRow("c", 0, "active");

const statuses = (shown: ReturnType<typeof nextShown>) =>
  shown.map(({ row, status }) => `${row.id}:${status}`);

describe("shown rows", () => {
  it("shows the phones already there when the screen opens without growing them in", () => {
    expect(statuses(firstShown([a, b]))).toEqual(["a:here", "b:here"]);
  });

  it("grows a new phone in at the end", () => {
    expect(statuses(nextShown(firstShown([a]), [a, b]))).toEqual(["a:here", "b:arriving"]);
  });

  it("keeps a phone that's gone in its place, leaving, at its last row", () => {
    const shown = nextShown(firstShown([a, b, c]), [a, c]);
    expect(statuses(shown)).toEqual(["a:here", "b:leaving", "c:here"]);
    expect(shown[1].row).toBe(b);
  });

  it("brings back a phone that returns while it's leaving, in its place", () => {
    const leaving = nextShown(firstShown([a, b]), [b]);
    const back = phoneRow("a", -1, "active");
    const shown = nextShown(leaving, [b, back]);
    expect(statuses(shown)).toEqual(["a:here", "b:here"]);
    expect(shown[0].row).toBe(back);
  });

  it("drops a leaving bar once it's gone, but not one that came back", () => {
    const leaving = nextShown(firstShown([a, b]), [b]);
    expect(statuses(dropLeft(leaving, "a"))).toEqual(["b:here"]);
    expect(statuses(dropLeft(nextShown(leaving, [a, b]), "a"))).toEqual(["a:here", "b:here"]);
  });
});
