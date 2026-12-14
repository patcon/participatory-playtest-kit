import { describe, expect, test } from "vite-plus/test";

import { ConnectQuery, PONG, answerPing, parseServerMessage } from "../src/protocol.ts";

describe("parseServerMessage", () => {
  test("reads a view and a ping", () => {
    expect(parseServerMessage(JSON.stringify({ type: "room.view", view: { count: 3 } }))).toEqual({
      type: "room.view",
      view: { count: 3 },
    });
    expect(parseServerMessage(JSON.stringify({ type: "room.ping" }))).toEqual({
      type: "room.ping",
    });
  });

  test("ignores any other frame, rather than throwing", () => {
    expect(parseServerMessage("not json")).toBeUndefined();
    expect(parseServerMessage(JSON.stringify({ type: "cf_agent_state" }))).toBeUndefined();
    expect(parseServerMessage(new ArrayBuffer(4))).toBeUndefined();
  });
});

describe("answerPing", () => {
  test("answers a ping with exactly PONG, which the room compares as a string", () => {
    const replies: Array<string> = [];
    answerPing(JSON.stringify({ type: "room.ping" }), (message) => replies.push(message));
    expect(replies).toEqual([PONG]);
    expect(JSON.parse(replies[0])).toEqual({ type: "room.pong" });
  });

  test("stays quiet for anything else", () => {
    const replies: Array<string> = [];
    answerPing(JSON.stringify({ type: "room.view", view: null }), (message) =>
      replies.push(message),
    );
    answerPing("garbage", (message) => replies.push(message));
    expect(replies).toEqual([]);
  });
});

describe("ConnectQuery", () => {
  test("takes a role, and optionally a pid and views: none", () => {
    expect(ConnectQuery.parse({ role: "front" })).toEqual({ role: "front" });
    expect(ConnectQuery.parse({ role: "participant", pid: "person", views: "none" })).toEqual({
      role: "participant",
      pid: "person",
      views: "none",
    });
  });

  test("refuses an unknown role, an empty pid and any other views", () => {
    expect(ConnectQuery.safeParse({ role: "admin" }).success).toBe(false);
    expect(ConnectQuery.safeParse({ role: "participant", pid: "" }).success).toBe(false);
    expect(ConnectQuery.safeParse({ role: "emcee", views: "all" }).success).toBe(false);
  });
});
