import { describe, expect, it } from "vite-plus/test";
import { SimCrowd } from "../src/crowd.ts";
import { crowdsByKey } from "../src/crowdsByKey.ts";

const idle = () => new SimCrowd(() => ({ dispose: () => {} }));
const stop = (crowd: SimCrowd) => crowd.stop();

describe("crowdsByKey", () => {
  it("gives the same running crowd back for a key, so a pane that mounts again sees its sims", () => {
    const crowdFor = crowdsByKey("same", idle, stop);
    crowdFor("session-a").start(2);

    expect(crowdFor("session-a").getState()).toMatchObject({ running: true });
    expect(crowdFor("session-b").getState()).toMatchObject({ running: false });
  });

  it("stops the last run's crowds when its module runs again, as on a hot reload", () => {
    const first = crowdsByKey("reloaded", idle, stop);
    const old = first("session-a");
    old.start(2);
    const other = crowdsByKey("elsewhere", idle, stop)("session-a");
    other.start(1);

    const again = crowdsByKey("reloaded", idle, stop);

    expect(old.getState()).toMatchObject({ running: false });
    expect(again("session-a")).not.toBe(old);
    expect(other.getState()).toMatchObject({ running: true });
  });
});
