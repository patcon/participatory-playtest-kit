import { z } from "zod";
import type {
  Assignment as MachineAssignment,
  FormFactor as MachineFormFactor,
  Theme as MachineTheme,
} from "./machine.ts";

/**
 * Wire shapes between a `/demo` device and its session room. Both sides parse
 * every incoming message with these schemas and drop what doesn't parse.
 */

export const FormFactor = z.enum(["desktop", "phone"]) satisfies z.ZodType<MachineFormFactor>;
export const Assignment = z.enum(["normal", "swapped"]) satisfies z.ZodType<MachineAssignment>;
export const Theme = z.enum(["light", "dark"]) satisfies z.ZodType<MachineTheme>;

/** A live connection in the room. `id` is the agents client's connection id (`_pk`). */
export const Peer = z.object({ id: z.string().min(1), formFactor: FormFactor });
export type Peer = z.infer<typeof Peer>;

/** Room to device. */
export const ServerMessage = z.discriminatedUnion("type", [
  /** Sent to a connection when it connects. `peers` excludes the connection itself. */
  z.object({
    type: z.literal("demo.roster"),
    self: z.string().min(1),
    assignment: Assignment,
    theme: Theme,
    peers: z.array(Peer),
  }),
  z.object({ type: z.literal("demo.assigned"), assignment: Assignment }),
  z.object({ type: z.literal("demo.themed"), theme: Theme }),
  z.object({ type: z.literal("demo.joined"), peer: Peer }),
  z.object({ type: z.literal("demo.left"), peer: Peer }),
]);
export type ServerMessage = z.infer<typeof ServerMessage>;

/** Device to room. Assignments and themes are absolute values, never toggles. */
export const ClientMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("demo.assign"), assignment: Assignment }),
  z.object({ type: z.literal("demo.theme"), theme: Theme }),
]);
export type ClientMessage = z.infer<typeof ClientMessage>;

/**
 * Socket query parameters. `inv` is the inviting connection's id, carried by
 * the QR / share link; the room ignores it.
 */
export const ConnectQuery = z.object({ ff: FormFactor, inv: z.string().optional() });
export type ConnectQuery = z.infer<typeof ConnectQuery>;

/** The path segment `AgentClient({ agent })` and the room route share. */
export const DEMO_ROOM_AGENT = "demo-room";

/** Parse one socket frame; log and return null when it isn't a valid message. */
export function decode<T>(schema: z.ZodType<T>, raw: unknown): T | null {
  if (typeof raw !== "string") {
    console.error("demo-shell: dropped non-text frame");
    return null;
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    console.error("demo-shell: dropped non-JSON frame", raw);
    return null;
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    console.error("demo-shell: dropped invalid message", raw, z.prettifyError(parsed.error));
    return null;
  }
  return parsed.data;
}

/** Serialize an outgoing message, checking it against its schema first. */
export function encode<T>(schema: z.ZodType<T>, message: NoInfer<T>): string {
  return JSON.stringify(schema.parse(message));
}
