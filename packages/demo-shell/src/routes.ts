/** A page of a demo app, mounted at `base`: "" for the site's root, or a path such as "/counter". */
export type Route =
  | { kind: "root" }
  | { kind: "demo"; uuid: string }
  | { kind: "view"; uuid: string; role: "front" | "participate" | "emcee" }
  | { kind: "notFound" };

function segments(path: string): Array<string> {
  return path.split("/").filter(Boolean);
}

/** `${base}/:uuid/demo`, the demo shell for a session. */
export function demoPath(base: string, uuid: string): string {
  return ["", ...segments(base), uuid, "demo"].join("/");
}

/**
 * Which page `pathname` is, for an app mounted at `base`: its root, `/:uuid/demo`, or
 * `/:uuid/{front,participate,emcee}`. Anything outside `base` is not found.
 */
export function route(pathname: string, base = ""): Route {
  const path = segments(pathname);
  const prefix = segments(base);
  if (prefix.some((segment, i) => path[i] !== segment)) {
    return { kind: "notFound" };
  }
  const [uuid, page, ...rest] = path.slice(prefix.length);
  if (uuid === undefined) {
    return { kind: "root" };
  }
  if (rest.length > 0) {
    return { kind: "notFound" };
  }
  if (page === "demo") {
    return { kind: "demo", uuid };
  }
  if (page === "front" || page === "participate" || page === "emcee") {
    return { kind: "view", uuid, role: page };
  }
  return { kind: "notFound" };
}
