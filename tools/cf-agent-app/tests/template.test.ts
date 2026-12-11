import { describe, expect, test } from "vite-plus/test";

import { applyRenames, readTree, sourceDir } from "../src/template.ts";

describe("cf-agent-app template", () => {
  test.each(["counter", "counter-demo"] as const)(
    "renames every occurrence of the %s app's name",
    (app) => {
      const files = readTree(sourceDir(app));
      applyRenames(files, app, "my-app");

      expect(files["package.json"]).toContain('"name": "my-app"');
      expect(files["cloudflare.config.ts"]).toContain('name: "my-app"');
      expect(files["README.md"]).toMatch(/^# my-app\n/);
      expect(files["README.md"]).toContain("vp run my-app#dev");
    },
  );

  test("skips installed and generated output", () => {
    const files = readTree(sourceDir("counter"));
    expect(Object.keys(files)).not.toContain("node_modules");
    expect(Object.keys(files)).not.toContain(".cloudflare");
  });

  test("fails loudly when a source app drifts", () => {
    const renamed = {
      "package.json": '"name": "counter-demo"',
      "cloudflare.config.ts": 'name: "counter-demo"',
      "README.md": "# counter-demo\n\nvp run counter-demo#dev",
    };
    expect(() => applyRenames({ ...renamed }, "counter-demo", "my-app")).not.toThrow();
    expect(() =>
      applyRenames(
        { ...renamed, "index.html": "<title>counter-demo</title>" },
        "counter-demo",
        "my-app",
      ),
    ).toThrow(/Template drift: "counter-demo" left in apps\/counter-demo\/index.html/);
    expect(() => applyRenames({ "package.json": "{}" }, "counter", "my-app")).toThrow(
      /Template drift/,
    );
    expect(() => applyRenames({ "package.json": "{}" }, "counter-demo", "my-app")).toThrow(
      /Template drift/,
    );
  });
});
