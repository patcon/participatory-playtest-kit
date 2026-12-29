import { TICK_MS, isSimId } from "@workspace/simulator";
import type { ConnectSim, SimClock } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { ParticipantActionSchema, nthCode } from "../src/feature.ts";
import { DEFAULT_PLAN, seatMapCrowd, seating, simsIn } from "../src/simulation/index.ts";
import type { SimPlan } from "../src/simulation/index.ts";

function noop() {}

/** A whole run on fake sockets: who entered which code, with every pid's code `code(pid)`. */
function run(plan: SimPlan, code: (pid: string) => string | undefined) {
  const sent: Array<{ from: string; code: string }> = [];
  let now = 0;
  const connect: ConnectSim = (id, { onOpen }) => {
    queueMicrotask(onOpen);
    return {
      open: true,
      call: async (_method, args = []) => {
        const action = ParticipantActionSchema.parse(args[0]);
        sent.push({ from: id, code: action.code });
      },
      send: noop,
      close: noop,
    };
  };
  let tick: () => void = noop;
  const clock: SimClock = {
    now: () => now,
    every: (_ms, fn) => {
      tick = fn;
      return noop;
    },
  };
  const crowd = seatMapCrowd(connect, () => ({ plan, person: "person" }), code, {
    seed: 1,
    clock,
  });
  crowd.start(simsIn(plan));
  const ids = crowd.getState().ids;
  for (now = TICK_MS; now <= plan.durationMs + 2 * TICK_MS; now += TICK_MS) {
    tick();
  }
  return { crowd, ids, sent, seats: seating(plan, "person", ids) };
}

const codes = new Map<string, string>();
const codeFor = (pid: string) => {
  if (!codes.has(pid)) {
    codes.set(pid, nthCode(codes.size));
  }
  return codes.get(pid)!;
};
const pidOf = (code: string) => [...codes].find(([, c]) => c === code)![0];

describe("seatMapCrowd", () => {
  it("fills the room, each sim entering the one in front and the one on the right", () => {
    const { ids, sent, seats, crowd } = run(DEFAULT_PLAN, codeFor);
    expect(ids).toHaveLength(47);
    expect(ids.every(isSimId)).toBe(true);
    expect(sent).toHaveLength(47 * 2);
    expect(crowd.getState().actions).toBe(47 * 2);
    for (const id of ids) {
      const entered = sent.filter(({ from }) => from === id).map(({ code }) => pidOf(code));
      const wanted = [...seats.toward(id, "front"), ...seats.toward(id, "right")];
      expect(new Set(entered)).toEqual(new Set(wanted.length === 2 ? wanted : entered));
    }
  });

  it("enters the person's code too, from behind them and from their left", () => {
    const { sent, seats } = run(DEFAULT_PLAN, codeFor);
    const toPerson = sent.filter(({ code }) => pidOf(code) === "person").map(({ from }) => from);
    expect(new Set(toPerson)).toEqual(
      new Set([...seats.toward("person", "behind"), ...seats.toward("person", "left")]),
    );
  });

  it("seats fewer sims in a room with empty chairs", () => {
    const { ids, sent } = run({ ...DEFAULT_PLAN, layout: "loose", empty: 0.3 }, codeFor);
    expect(ids.length).toBeLessThan(40);
    expect(sent.length).toBeGreaterThan(ids.length);
  });
});
