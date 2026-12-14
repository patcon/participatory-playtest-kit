import { describe, expect, it } from "vite-plus/test";
import CREDITS from "../../scripts/jungle/CREDITS.md?raw";
import SOURCES from "../../scripts/jungle/sources.py?raw";
import { parseCredits, parseInline } from "./credits.ts";

describe("the jungle's credits", () => {
  const { paragraphs, rows } = parseCredits(CREDITS);

  it("credits every recording with a link to it and to its license", () => {
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      expect(row.files).not.toBe("");
      expect(parseInline(row.recording)).toContainEqual(expect.objectContaining({ kind: "link" }));
      expect(parseInline(row.license)).toContainEqual(expect.objectContaining({ kind: "link" }));
    }
  });

  it("credits exactly the recordings that scripts/jungle/sources.py fetches", () => {
    const recordings = SOURCES.slice(0, SOURCES.indexOf("class Calls"));
    const fetched = [...recordings.matchAll(/^ {4}"([^"]+)": "/gm)].map(([, name]) => name);
    const credited = rows.map((row) => row.sourceName.replace(/^calls /, "").replaceAll("`", ""));
    expect(fetched.length).toBeGreaterThan(10);
    expect(credited.toSorted()).toEqual(fetched.toSorted());
  });

  it("keeps each paragraph on one line, without the heading", () => {
    expect(paragraphs.length).toBeGreaterThan(0);
    for (const paragraph of paragraphs) {
      expect(paragraph).not.toContain("\n");
      expect(paragraph.startsWith("#")).toBe(false);
    }
  });
});

describe("inline markdown", () => {
  it("splits links, bold and code from the text around them", () => {
    expect(parseInline("by [Ann](https://a.example) under **CC0**, as `x`.")).toEqual([
      { kind: "text", text: "by " },
      { kind: "link", text: "Ann", href: "https://a.example" },
      { kind: "text", text: " under " },
      { kind: "bold", text: "CC0" },
      { kind: "text", text: ", as " },
      { kind: "code", text: "x" },
      { kind: "text", text: "." },
    ]);
  });
});
