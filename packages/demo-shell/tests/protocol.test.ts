import { expect, test, vi } from "vite-plus/test";
import { ClientMessage, ConnectQuery, ServerMessage, decode, encode } from "../src/protocol.ts";

test("round-trips every server message", () => {
  const messages: Array<ServerMessage> = [
    {
      type: "demo.roster",
      self: "a",
      assignment: "swapped",
      theme: "dark",
      peers: [{ id: "b", formFactor: "phone" }],
    },
    { type: "demo.assigned", assignment: "normal" },
    { type: "demo.themed", theme: "light" },
    { type: "demo.joined", peer: { id: "b", formFactor: "desktop" } },
    { type: "demo.left", peer: { id: "b", formFactor: "phone" } },
  ];
  for (const m of messages) {
    expect(decode(ServerMessage, encode(ServerMessage, m))).toEqual(m);
  }
});

test("drops junk with console.error instead of throwing", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(decode(ClientMessage, "not json")).toBeNull();
  expect(
    decode(ClientMessage, JSON.stringify({ type: "demo.assign", assignment: "toggle" })),
  ).toBeNull();
  expect(
    decode(ClientMessage, JSON.stringify({ type: "p.swap", assignment: "normal" })),
  ).toBeNull();
  expect(decode(ClientMessage, new ArrayBuffer(1))).toBeNull();
  expect(error).toHaveBeenCalledTimes(4);
  error.mockRestore();
});

test("refuses to encode an invalid outgoing message", () => {
  // @ts-expect-error: assignments are absolute values
  expect(() => encode(ClientMessage, { type: "demo.assign", assignment: "toggle" })).toThrow();
});

test("connect query needs a form factor; inv is optional", () => {
  expect(ConnectQuery.safeParse({ ff: "phone", _pk: "x" }).data).toEqual({ ff: "phone" });
  expect(ConnectQuery.safeParse({ inv: "x" }).success).toBe(false);
});
