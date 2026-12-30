import { seededRng } from "@workspace/simulator";
import { sharedScene } from "@workspace/valence/simulation";
import { expect, test } from "vite-plus/test";
import { toucher } from "./simulation/index.ts";

/** Every touch 10 sims send over five minutes. */
function touches(alwaysTouching?: () => boolean): Array<unknown> {
  const policy = toucher(sharedScene(seededRng(1)), () => null, alwaysTouching);
  return Array.from({ length: 10 }, (_, i) => policy(seededRng(i), `sim-${i}`)).flatMap((sim) =>
    Array.from({ length: 3000 }, (__, step) => sim.act(step * 100, step * 100))
      .flat()
      .flatMap(({ channel, value }) => (channel === "touch" ? [value] : [])),
  );
}

test("sims lift their fingers now and then", () => {
  expect(touches()).toContain(null);
});

test("sims told to always touch keep moving, and never lift", () => {
  const sent = touches(() => true);
  expect(sent).not.toContain(null);
  expect(sent.length).toBeGreaterThan(1000);
});
