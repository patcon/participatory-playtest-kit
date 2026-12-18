import { TICK_MS, isSimId } from "@workspace/simulator";
import type { ConnectSim, SimClock } from "@workspace/simulator";
import { describe, expect, it } from "vite-plus/test";
import { ParticipantActionSchema, nthCode } from "../src/feature.ts";
import { DEFAULT_PLAN, seatMapCrowd, seating } from "../src/simulation/index.ts";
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
  crowd.start(plan.rows * plan.cols - 1);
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
  it("fills every other seat, each sim entering two beside it, in front and right first", () => {
    const { ids, sent, seats, crowd } = run(DEFAULT_PLAN, codeFor);
    expect(ids).toHaveLength(29);
    expect(ids.every(isSimId)).toBe(true);
    expect(sent).toHaveLength(29 * 2);
    expect(crowd.getState().actions).toBe(29 * 2);
    for (const id of ids) {
      const seat = seats.seatOf(id)!;
      const entered = sent.filter(({ from }) => from === id).map(({ code }) => pidOf(code));
      const beside = new Set(
        (["front", "behind", "left", "right"] as const).flatMap((way) => {
          const next = seats.toward(seat, way);
          return next ? [seats.pidAt(next)] : [];
        }),
      );
      expect(entered.every((pid) => beside.has(pid))).toBe(true);
      const front = seats.toward(seat, "front");
      const right = seats.toward(seat, "right");
      if (front && right) {
        expect(entered).toHaveLength(2);
        expect(new Set(entered)).toEqual(new Set([seats.pidAt(front), seats.pidAt(right)]));
      }
    }
  });

  it("enters the person's code too, from behind them and from their left", () => {
    const { sent, seats } = run(DEFAULT_PLAN, codeFor);
    const toPerson = sent.filter(({ code }) => pidOf(code) === "person").map(({ from }) => from);
    expect(toPerson).toHaveLength(2);
    expect(new Set(toPerson)).toEqual(
      new Set([
        seats.pidAt(seats.toward(seats.person, "behind")!),
        seats.pidAt(seats.toward(seats.person, "left")!),
      ]),
    );
  });
});
