import type { ConnectSim } from "@workspace/simulator";
import { describe, expect, test } from "vite-plus/test";
import { PONG, parseSample } from "../src/protocol.ts";
import { streamCrowd } from "../src/sims.ts";

/** A sim's socket that never opens, so the room's frames can be played to it by hand. */
function fakeConnect() {
  const handlers: Array<Parameters<ConnectSim>[1]> = [];
  const connect: ConnectSim = (_id, events) => {
    handlers.push(events);
    return { open: false, call: async () => {}, send: () => {}, close: () => {} };
  };
  /** Plays `frame` to the first sim, returning what it answers. */
  const deliver = (frame: unknown) => {
    const replies: Array<string> = [];
    handlers[0].onMessage?.(JSON.stringify(frame), (message) => replies.push(message));
    return replies;
  };
  return { connect, deliver };
}

function noop() {}

const VIEW = { type: "room.view", view: { levels: 3 } };

describe("streamCrowd", () => {
  test("hands the room's frames to its own onMessage, and still answers pings", () => {
    const { connect, deliver } = fakeConnect();
    const seen: Array<unknown> = [];
    const crowd = streamCrowd({
      connect,
      policy: () => ({ act: () => [] }),
      onMessage: (data) => seen.push(JSON.parse(String(data))),
    });
    crowd.start(1);
    expect(deliver({ type: "room.ping" })).toEqual([PONG]);
    expect(deliver(VIEW)).toEqual([]);
    expect(seen).toEqual([{ type: "room.ping" }, VIEW]);
    crowd.stop();
  });

  test("answers pings without an onMessage of its own", () => {
    const { connect, deliver } = fakeConnect();
    const crowd = streamCrowd({ connect, policy: () => ({ act: () => [] }) });
    crowd.start(1);
    expect(deliver({ type: "room.ping" })).toEqual([PONG]);
    crowd.stop();
  });

  test("sends all a sim's samples in one tick as one frame", () => {
    const sent: Array<string> = [];
    let tick: () => void = noop;
    let now = 0;
    const crowd = streamCrowd({
      connect: () => ({
        open: true,
        call: async () => {},
        send: (message) => sent.push(message),
        close: () => {},
      }),
      policy: () => ({
        act: (tMs) =>
          tMs === 0
            ? []
            : [
                { channel: "touch", value: tMs },
                { channel: "valence", value: 0.5 },
              ],
      }),
      clock: {
        now: () => now,
        every: (_ms, fn) => {
          tick = fn;
          return () => {};
        },
      },
    });
    crowd.start(1);
    tick();
    expect(sent).toEqual([]);
    now = 100;
    tick();
    expect(sent.map((frame) => parseSample(frame)?.samples)).toEqual([
      { touch: 100, valence: 0.5 },
    ]);
    crowd.stop();
  });
});
