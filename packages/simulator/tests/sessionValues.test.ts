import { describe, expect, it, vi } from "vite-plus/test";
import { SessionValues } from "../src/sessionValues.ts";

describe("SessionValues", () => {
  it("gives the initial value until a key is set, then that key's own value", () => {
    const planned = new SessionValues(7);
    planned.set("session-a", 12);

    expect(planned.get("session-a")).toBe(12);
    expect(planned.get("session-b")).toBe(7);
  });

  it("tells subscribers when a value is set, until they unsubscribe", () => {
    const planned = new SessionValues(7);
    const listener = vi.fn();
    const unsubscribe = planned.subscribe(listener);
    planned.set("session-a", 3);
    unsubscribe();
    planned.set("session-a", 4);

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
