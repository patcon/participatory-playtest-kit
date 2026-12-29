import { describe, expect, test } from "vite-plus/test";

import type { FileTree } from "../src/template.ts";
import { applyRenames, generatedTree, readTree, sourceDir } from "../src/template.ts";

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

/** A fresh copy each call: applyRenames changes the one it's given. */
const counterApp = () => readTree(sourceDir("counter-app"));

describe("cf-agent-app template", () => {
  test("places the feature in packages/features and its app in apps", () => {
    const tree = generatedTree("my-app", false);
    expect(Object.keys(at(tree, "packages"))).toEqual(["features"]);
    expect(Object.keys(at(tree, "packages/features"))).toEqual(["my-app"]);
    expect(Object.keys(at(tree, "apps"))).toEqual(["my-app-app"]);
  });

  test("renames the feature, keeping its Counter agent", () => {
    const files = at(generatedTree("my-app", false), "packages/features/my-app");

    expect(files["package.json"]).toContain('"name": "@workspace/my-app"');
    expect(at(files, "tests/worker")["package.json"]).toContain('"name": "my-app-test-worker"');
    expect(at(files, "tests/worker")["cloudflare.config.ts"]).toContain('name: "my-app-test"');
    expect(files["README.md"]).toMatch(/^# my-app\n/);
    expect(files["README.md"]).toContain("vp run @workspace/my-app#test");
    expect(files["README.md"]).toContain("`@workspace/my-app/feature`");
    expect(files["README.md"]).toContain("apps/my-app-app/");
    expect(at(files, "src")["feature.ts"]).toContain('name: "my-app"');
  });

  test("names the app <name>-app, importing from <name>", () => {
    const files = at(generatedTree("my-app", false), "apps/my-app-app");
    expect(files["package.json"]).toContain('"name": "my-app-app"');
    expect(files["package.json"]).toContain('"@workspace/my-app": "workspace:*"');
    expect(files["cloudflare.config.ts"]).toContain('name: "my-app-app"');
    expect(files["README.md"]).toMatch(/^# my-app-app\n/);
    expect(files["README.md"]).toContain("vp run my-app-app#dev");
    expect(files["README.md"]).toContain("/agents/my-app/:uuid");
    expect(at(files, "src")["index.css"]).toContain('"@workspace/my-app/styles.css"');
    expect(JSON.stringify(files)).toContain(String.raw`from \"@workspace/my-app/feature\"`);
    expect(JSON.stringify(files)).not.toContain(String.raw`from \"@workspace/counter/`);
    expect(JSON.stringify(files)).not.toContain("features/counter");
  });

  test("with a demo, adds its manifest to packages/demos", () => {
    const demos = at(generatedTree("my-app", true), "packages/demos");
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
  });

  test("with a demo, shows it in the kitchen sink beside the counter", () => {
    const app = at(generatedTree("my-app", true), "apps/kitchen-sink-demo");
    expect(JSON.parse(String(app["package.json"])).dependencies).toMatchObject({
      "@workspace/counter": "workspace:*",
      "@workspace/my-app": "workspace:*",
    });
    const worker = at(app, "worker")["index.ts"];
    expect(worker).toContain('import { counter as myApp } from "@workspace/my-app/feature";');
    expect(worker).toContain("export class Counter extends featureRoom(counter) {}");
    expect(worker).toContain("export class MyApp extends featureRoom(myApp) {}");
    expect(worker).toContain("routeRoom(request, myApp, ctx.exports.MyApp)");
    expect(app["cloudflare.config.ts"]).toContain("MyApp: exports.durableObject(");
    expect(at(app, "src")["index.css"]).toContain('"@workspace/my-app/styles.css"');
    const main = at(app, "src")["main.tsx"];
    expect(main).toContain("manifest: counterDemo,");
    expect(main).toContain("manifest: myAppDemo,");
  });

  test("skips installed and generated output", () => {
    const files = readTree(sourceDir("counter-app"));
    expect(Object.keys(files)).not.toContain("node_modules");
    expect(Object.keys(files)).not.toContain(".cloudflare");
  });

  test("fails loudly when a source drifts", () => {
    expect(() => applyRenames(counterApp(), "counter-app", "my-app")).not.toThrow();
    expect(() =>
      applyRenames(
        { ...counterApp(), "index.html": "<title>counter-app</title>" },
        "counter-app",
        "my-app",
      ),
    ).toThrow(/Template drift: "counter-app" left in apps\/counter-app\/index.html/);
    for (const source of ["counter", "counter-app"] as const) {
      expect(() => applyRenames({ "package.json": "{}" }, source, "my-app")).toThrow(
        /Template drift/,
      );
    }
  });
});
