import type { ParticipantId } from "@workspace/room";
import type { Valence } from "@workspace/valence/feature";
import { z } from "zod";

/** Everyone's valence for one item: an entry per phone that was here, null for one that had none. */
export type Responses = Record<ParticipantId, Valence>;

/** One entry of the playlist, locked once it has everyone's responses. */
export interface Item {
  /** Made by the client that adds it. */
  id: string;
  text: string;
  /** Everyone's responses, and when the room took them (its clock); null until then. */
  saved: { at: number; responses: Responses } | null;
}

export type PlaylistEdit =
  /**
   * To just before another item, or to the end for null; first of those not saved when the other was
   * just saved or removed. Ignored for an id the playlist has.
   */
  | { type: "add"; id: string; text: string; before: string | null }
  | { type: "edit"; id: string; text: string }
  | { type: "remove"; id: string }
  /** To just before another item, or to the end for null. */
  | { type: "move"; id: string; before: string | null };

const id = z.string().min(1);
/** The longest an item's text can be, in characters: short enough to read from across a room. */
export const MAX_TEXT = 140;
const text = z.string().trim().min(1).max(MAX_TEXT);

export const PlaylistEditSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("add"), id, text, before: id.nullable() }),
  z.object({ type: z.literal("edit"), id, text }),
  z.object({ type: z.literal("remove"), id }),
  z.object({ type: z.literal("move"), id, before: id.nullable() }),
]) satisfies z.ZodType<PlaylistEdit>;

/** The item on the front, which the next capture saves: the first not saved yet. */
export function currentOf(items: ReadonlyArray<Item>): Item | undefined {
  return items.find((item) => item.saved === null);
}

/** The items not saved yet: the current one, then those to come. */
export function queueOf(items: ReadonlyArray<Item>): Array<Item> {
  return items.filter((item) => item.saved === null);
}

/** `queue` with item `id` just before `before`, or at the end for null; as it was if either isn't in it. */
export function moved(
  queue: ReadonlyArray<Item>,
  id: string,
  before: string | null,
): ReadonlyArray<Item> {
  const item = queue.find((other) => other.id === id);
  const rest = queue.filter((other) => other !== item);
  const at = before === null ? rest.length : rest.findIndex((other) => other.id === before);
  return item && at !== -1 ? rest.toSpliced(at, 0, item) : queue;
}

/** Where a new item goes: on the front now, right after the one there, or after them all. */
export const PLACES = ["front", "next", "end"] as const;
export type Place = (typeof PLACES)[number];

/**
 * The id a new item at `place` goes before; null for the end. Several added before the same one keep
 * their order.
 */
export function beforeAt(items: ReadonlyArray<Item>, place: Place): string | null {
  const queue = queueOf(items);
  const at = { front: 0, next: 1, end: queue.length }[place];
  return queue[at]?.id ?? null;
}

function added(
  queue: ReadonlyArray<Item>,
  { id, text, before }: Extract<PlaylistEdit, { type: "add" }>,
): ReadonlyArray<Item> {
  const at = before === null ? queue.length : queue.findIndex((item) => item.id === before);
  return queue.toSpliced(Math.max(0, at), 0, { id, text, saved: null });
}

function editQueue(queue: ReadonlyArray<Item>, edit: PlaylistEdit): ReadonlyArray<Item> {
  switch (edit.type) {
    case "add":
      return added(queue, edit);
    case "edit":
      return queue.map((item) => (item.id === edit.id ? { ...item, text: edit.text } : item));
    case "remove":
      return queue.filter((item) => item.id !== edit.id);
    case "move":
      return moved(queue, edit.id, edit.before);
  }
}

/**
 * The items after `edit`. Only those not saved yet change, and none goes ahead of a saved one, so
 * the saved ones are always the first.
 */
export function editPlaylist(items: ReadonlyArray<Item>, edit: PlaylistEdit): Array<Item> {
  if (edit.type === "add" && items.some((item) => item.id === edit.id)) {
    return [...items];
  }
  return [...items.filter((item) => item.saved !== null), ...editQueue(queueOf(items), edit)];
}
