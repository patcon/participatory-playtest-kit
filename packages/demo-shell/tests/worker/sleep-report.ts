import { z } from "zod";

export const Stored = z.object({ assignment: z.string(), phoneSeen: z.boolean() }).nullable();
export type Stored = z.infer<typeof Stored>;

/** What the sleep probe reports after each message: one entry per storage option. */
export const Report = z.object({
  boot: z.string(),
  "instance field": Stored,
  "Agent setState": Stored,
  "ctx.storage.kv": Stored,
  "ctx.storage.sql": Stored,
  "connection.setState": z.array(z.string().nullable()),
});
export type Report = z.infer<typeof Report>;
