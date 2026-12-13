import { describe, expect, test } from "vite-plus/test";

import { applyRenames, demoTree, readTree, sourceDir } from "../src/template.ts";

/** The counter-demo app as renaming expects it. A fresh tree each call: applyRenames changes the one it's given. */
function renamed() {
  return {
    "package.json": '"name": "counter-demo", "counter": "workspace:*"',
    "cloudflare.config.ts": 'name: "counter-demo"',
    "README.md": "# counter-demo\n\nvp run counter-demo#dev `counter` ../counter/ apps/counter`",
    src: {
      "index.css": '@source "../../counter/src";',
      "main.tsx": 'from "counter/screens"',
      "tools.tsx": 'from "counter/simulation"',
    },
    worker: { "index.ts": 'from "counter/feature"' },
    tests: { "server.test.ts": 'from "counter/feature"' },
  };
}

describe("cf-agent-app template", () => {
  test("renames every occurrence of the counter app's name", () => {
    const files = readTree(sourceDir("counter"));
    applyRenames(files, "counter", "my-app");

    expect(files["package.json"]).toContain('"name": "my-app"');
    expect(files["cloudflare.config.ts"]).toContain('name: "my-app"');
    expect(files["README.md"]).toMatch(/^# my-app\n/);
    expect(files["README.md"]).toContain("vp run my-app#dev");
    expect(files["README.md"]).toContain("`my-app/feature`");
  });

  test("names the demo app <name>-demo, importing from <name>", () => {
    const files = demoTree("my-app");

    expect(files["package.json"]).toContain('"name": "my-app-demo"');
    expect(files["package.json"]).toContain('"my-app": "workspace:*"');
    expect(files["cloudflare.config.ts"]).toContain('name: "my-app-demo"');
    expect(files["README.md"]).toMatch(/^# my-app-demo\n/);
    expect(files["README.md"]).toContain("vp run my-app-demo#dev");
    expect(JSON.stringify(files)).toContain(String.raw`from \"my-app/screens\"`);
    expect(JSON.stringify(files)).not.toContain(String.raw`from \"counter/`);
  });

  test("skips installed and generated output", () => {
    const files = readTree(sourceDir("counter"));
    expect(Object.keys(files)).not.toContain("node_modules");
    expect(Object.keys(files)).not.toContain(".cloudflare");
  });

  test("fails loudly when a source app drifts", () => {
    expect(() => applyRenames(renamed(), "counter-demo", "my-app")).not.toThrow();
    expect(() =>
      applyRenames(
        { ...renamed(), "index.html": "<title>counter-demo</title>" },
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
