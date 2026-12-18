import type { ConnectSim } from "@workspace/simulator";
import { describe, expect, test } from "vite-plus/test";
import { PONG } from "../src/protocol.ts";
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
});
