import { describe, expect, test } from "vite-plus/test";

import type { FileTree } from "../src/template.ts";
import { applyRenames, generatedTree, readTree, sourceDir } from "../src/template.ts";

/** The counter-demo app as renaming expects it. A fresh tree each call: applyRenames changes the one it's given. */
function renamed(): FileTree {
  return {
    "package.json": '"name": "counter-demo", "@workspace/counter": "workspace:*"',
    "cloudflare.config.ts": 'name: "counter-demo"',
    "README.md":
      "# counter-demo\n\nvp run counter-demo#dev `counter` `@workspace/counter/tools` `@workspace/demos/counter` ../../packages/features/counter/",
    src: {
      "index.css": '@import "@workspace/counter/styles.css";',
      "main.tsx": 'from "@workspace/demos/counter"',
    },
    worker: { "index.ts": 'from "@workspace/counter/feature"' },
    tests: { "server.test.ts": 'from "@workspace/counter/feature" // packages/features/counter' },
  };
}

function at(tree: FileTree, path: string): FileTree {
  let node: FileTree | string | undefined = tree;
  for (const segment of path.split("/")) {
    node = typeof node === "object" ? node[segment] : undefined;
  }
  if (typeof node !== "object") {
    throw new Error(`no folder at ${path}`);
  }
  return node;
}

describe("cf-agent-app template", () => {
  test("places the feature in packages/features and its apps in apps", () => {
    expect(Object.keys(at(generatedTree("my-app", ["counter", "counter-app"]), "apps"))).toEqual([
      "my-app-app",
    ]);
    const tree = generatedTree("my-app", ["counter", "counter-app", "counter-demo"]);
    expect(Object.keys(at(tree, "packages/features"))).toEqual(["my-app"]);
    expect(Object.keys(at(tree, "apps")).toSorted()).toEqual(["my-app-app", "my-app-demo"]);
  });

  test("renames the feature, keeping its Counter agent", () => {
    const files = at(generatedTree("my-app", ["counter"]), "packages/features/my-app");

    expect(files["package.json"]).toContain('"name": "@workspace/my-app"');
    expect(at(files, "tests/worker")["package.json"]).toContain('"name": "my-app-test-worker"');
    expect(at(files, "tests/worker")["cloudflare.config.ts"]).toContain('name: "my-app-test"');
    expect(files["README.md"]).toMatch(/^# my-app\n/);
    expect(files["README.md"]).toContain("vp run @workspace/my-app#test");
    expect(files["README.md"]).toContain("`@workspace/my-app/feature`");
    expect(files["README.md"]).toContain("apps/my-app-app/");
  });

  test("names the apps <name>-app and <name>-demo, importing from <name>", () => {
    const tree = generatedTree("my-app", ["counter", "counter-app", "counter-demo"]);
    for (const app of ["my-app-app", "my-app-demo"]) {
      const files = at(tree, `apps/${app}`);
      expect(files["package.json"]).toContain(`"name": "${app}"`);
      expect(files["package.json"]).toContain('"@workspace/my-app": "workspace:*"');
      expect(files["cloudflare.config.ts"]).toContain(`name: "${app}"`);
      expect(files["README.md"]).toMatch(new RegExp(`^# ${app}\\n`));
      expect(files["README.md"]).toContain(`vp run ${app}#dev`);
      expect(at(files, "src")["index.css"]).toContain('"@workspace/my-app/styles.css"');
      expect(JSON.stringify(files)).toContain(String.raw`from \"@workspace/my-app/feature\"`);
      expect(JSON.stringify(files)).not.toContain(String.raw`from \"@workspace/counter/`);
      expect(JSON.stringify(files)).not.toContain("features/counter");
    }
  });

  test("with --demo, adds the demo's manifest to packages/demos", () => {
    expect(at(generatedTree("my-app", ["counter", "counter-app"]), "packages")).not.toHaveProperty(
      "demos",
    );
    const tree = generatedTree("my-app", ["counter", "counter-app", "counter-demo"]);
    const demos = at(tree, "packages/demos");
    const pkg = JSON.parse(String(demos["package.json"]));
    expect(Object.keys(pkg)[0]).toBe("name");
    expect(pkg.exports["./my-app"]).toBe("./src/my-app.tsx");
    expect(pkg.exports["./counter"]).toBe("./src/counter.tsx");
    expect(pkg.dependencies["@workspace/my-app"]).toBe("workspace:*");
    const manifest = at(demos, "src")["my-app.tsx"];
    expect(manifest).toContain('from "@workspace/my-app/screens"');
    expect(manifest).not.toContain('from "@workspace/counter/');
    expect(manifest).toContain('name: "My App"');
    expect(manifest).not.toContain('"Counter"');
    expect(at(tree, "apps/my-app-demo/src")["main.tsx"]).toContain(
      'from "@workspace/demos/my-app"',
    );
  });

  test("skips installed and generated output", () => {
    const files = readTree(sourceDir("counter-app"));
    expect(Object.keys(files)).not.toContain("node_modules");
    expect(Object.keys(files)).not.toContain(".cloudflare");
  });

  test("fails loudly when a source drifts", () => {
    expect(() => applyRenames(renamed(), "counter-demo", "my-app")).not.toThrow();
    expect(() =>
      applyRenames(
        { ...renamed(), "index.html": "<title>counter-demo</title>" },
        "counter-demo",
        "my-app",
      ),
    ).toThrow(/Template drift: "counter-demo" left in apps\/counter-demo\/index.html/);
    for (const source of ["counter", "counter-app", "counter-demo"] as const) {
      expect(() => applyRenames({ "package.json": "{}" }, source, "my-app")).toThrow(
        /Template drift/,
      );
    }
  });
});
