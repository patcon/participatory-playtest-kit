import { describe, expect, it } from "vite-plus/test";
import { SimCrowd } from "../src/crowd.ts";
import { crowdsByKey } from "../src/crowdsByKey.ts";

describe("crowdsByKey", () => {
  it("gives the same running crowd back for a key, so a pane that mounts again sees its sims", () => {
    const crowdFor = crowdsByKey(() => new SimCrowd(() => ({ dispose: () => {} })));
    crowdFor("session-a").start(2);

    expect(crowdFor("session-a").getState()).toMatchObject({ running: true });
    expect(crowdFor("session-b").getState()).toMatchObject({ running: false });
  });
});
