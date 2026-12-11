import { describe, expect, test } from "vite-plus/test";

import { applyRenames, readTree, SOURCE_APP } from "../src/template.ts";

describe("cf-agent-app template", () => {
  test("renames every occurrence of the source app's name", () => {
    const files = readTree(SOURCE_APP);
    applyRenames(files, "my-app");

    expect(files["package.json"]).toContain('"name": "my-app"');
    expect(files["cloudflare.config.ts"]).toContain('name: "my-app"');
    expect(files["README.md"]).toMatch(/^# my-app\n/);
    expect(files["README.md"]).not.toContain("vp run counter#");
  });

  test("skips installed and generated output", () => {
    const files = readTree(SOURCE_APP);
    expect(Object.keys(files)).not.toContain("node_modules");
    expect(Object.keys(files)).not.toContain(".cloudflare");
  });

  test("fails loudly when the source app drifts", () => {
    expect(() => applyRenames({ "package.json": "{}" }, "my-app")).toThrow(/Template drift/);
  });
});
