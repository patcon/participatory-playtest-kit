import { expect, test } from "vite-plus/test";
import { demoPath, route } from "../src/routes.ts";

test("at the site's root, the app's pages are its first segments", () => {
  expect(route("/")).toEqual({ kind: "root" });
  expect(route("/u1/demo")).toEqual({ kind: "demo", uuid: "u1" });
  expect(route("/u1/participate")).toEqual({ kind: "view", uuid: "u1", role: "participate" });
  expect(route("/u1")).toEqual({ kind: "notFound" });
  expect(route("/u1/demo/extra")).toEqual({ kind: "notFound" });
  expect(route("/u1/lobby")).toEqual({ kind: "notFound" });
});

test("under a base, the app's pages follow it and nothing else is the app's", () => {
  expect(route("/counter", "/counter")).toEqual({ kind: "root" });
  expect(route("/counter/", "/counter")).toEqual({ kind: "root" });
  expect(route("/counter/u1/demo", "/counter")).toEqual({ kind: "demo", uuid: "u1" });
  expect(route("/counter/u1/emcee", "/counter")).toEqual({
    kind: "view",
    uuid: "u1",
    role: "emcee",
  });
  expect(route("/", "/counter")).toEqual({ kind: "notFound" });
  expect(route("/u1/demo", "/counter")).toEqual({ kind: "notFound" });
  expect(route("/counters/u1/demo", "/counter")).toEqual({ kind: "notFound" });
  expect(route("/seat-map/u1/demo", "/counter")).toEqual({ kind: "notFound" });
});

test("the demo path is the one route reads back as the demo", () => {
  expect(demoPath("", "u1")).toBe("/u1/demo");
  expect(demoPath("/counter", "u1")).toBe("/counter/u1/demo");
  for (const base of ["", "/counter", "/a/b"]) {
    expect(route(demoPath(base, "u1"), base)).toEqual({ kind: "demo", uuid: "u1" });
  }
});
