import { describe, expect, it, vi } from "vite-plus/test";
import { SimCrowd } from "../src/crowd.ts";
import type { SimEvents } from "../src/crowd.ts";

function fakeSims() {
  const sims: Array<{ id: string; events: SimEvents; disposed: boolean }> = [];
  let next = 0;
  const crowd = new SimCrowd(
    (id, events) => {
      const sim = { id, events, disposed: false };
      sims.push(sim);
      return { dispose: () => (sim.disposed = true) };
    },
    () => `sim-${++next}`,
  );
  return { crowd, sims };
}

describe("SimCrowd", () => {
  it("builds as many sims as asked, each with its own id", () => {
    const { crowd, sims } = fakeSims();
    crowd.start(3);
    expect(sims.map((s) => s.id)).toEqual(["sim-1", "sim-2", "sim-3"]);
    expect(crowd.getState()).toEqual({
      running: true,
      ids: ["sim-1", "sim-2", "sim-3"],
      open: 0,
      actions: 0,
    });
  });

  it("counts open sockets and actions", () => {
    const { crowd, sims } = fakeSims();
    crowd.start(2);
    sims[0].events.opened();
    sims[1].events.opened();
    sims[1].events.closed();
    sims[0].events.acted();
    sims[0].events.acted();
    expect(crowd.getState()).toMatchObject({ open: 1, actions: 2 });
  });

  it("disposes every sim on stop, keeping the action total", () => {
    const { crowd, sims } = fakeSims();
    crowd.start(2);
    sims[0].events.acted();
    crowd.stop();
    expect(sims.every((s) => s.disposed)).toBe(true);
    expect(crowd.getState()).toEqual({ running: false, ids: [], open: 0, actions: 1 });
  });

  it("replaces the running sims when started again, ignoring the old ones' events", () => {
    const { crowd, sims } = fakeSims();
    crowd.start(2);
    crowd.start(1);
    expect(sims.map((s) => s.disposed)).toEqual([true, true, false]);
    sims[0].events.acted();
    sims[0].events.closed();
    expect(crowd.getState()).toEqual({ running: true, ids: ["sim-3"], open: 0, actions: 0 });
  });

  it("tells listeners about each change, until unsubscribed", () => {
    const { crowd } = fakeSims();
    const listener = vi.fn();
    const unsubscribe = crowd.subscribe(listener);
    crowd.start(1);
    expect(listener).toHaveBeenCalledOnce();
    unsubscribe();
    crowd.stop();
    expect(listener).toHaveBeenCalledOnce();
  });

  it("stops everything when disposed", () => {
    const { crowd, sims } = fakeSims();
    crowd.start(4);
    crowd.dispose();
    expect(sims.every((s) => s.disposed)).toBe(true);
    expect(crowd.getState().running).toBe(false);
  });

  it("resizes a running crowd, keeping the sims already in and their counts", () => {
    const { crowd, sims } = fakeSims();
    crowd.start(2);
    sims[0].events.opened();
    sims[0].events.acted();
    crowd.resize(4);
    expect(crowd.getState()).toEqual({
      running: true,
      ids: ["sim-1", "sim-2", "sim-3", "sim-4"],
      open: 1,
      actions: 1,
    });
    sims[3].events.opened();
    crowd.resize(1);
    expect(sims.map((s) => s.disposed)).toEqual([false, true, true, true]);
    expect(crowd.getState()).toMatchObject({ ids: ["sim-1"], open: 2 });
    sims[3].events.closed();
    expect(crowd.getState().open).toBe(1);
  });

  it("starts a crowd that isn't running when resized", () => {
    const { crowd } = fakeSims();
    crowd.resize(2);
    expect(crowd.getState()).toMatchObject({ running: true, ids: ["sim-1", "sim-2"] });
  });
});
