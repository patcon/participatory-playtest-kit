import { describe, expect, test } from "vite-plus/test";

import {
  ConnectQuery,
  PONG,
  answerPing,
  parseSample,
  parseServerMessage,
  sampleFrame,
} from "../src/protocol.ts";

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

  test("reads a stream batch: who left, and the latest samples by channel and pid", () => {
    const batch = { type: "room.stream", samples: { valence: { a: 0.5, b: null } }, left: ["c"] };
    expect(parseServerMessage(JSON.stringify(batch))).toEqual(batch);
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

describe("samples", () => {
  test("a sample frame reads back as its channel and value, null included", () => {
    expect(parseSample(sampleFrame("valence", 0.25))).toEqual({
      type: "room.sample",
      channel: "valence",
      value: 0.25,
    });
    expect(parseSample(sampleFrame("valence", null))?.value).toBeNull();
  });

  test("anything else isn't a sample, rather than throwing", () => {
    expect(parseSample("not json")).toBeUndefined();
    expect(parseSample(JSON.stringify({ type: "room.sample", value: 1 }))).toBeUndefined();
    expect(parseSample(PONG)).toBeUndefined();
    expect(parseSample(new ArrayBuffer(4))).toBeUndefined();
  });
});
