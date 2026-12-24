import type { ActedEvent, EventContext, Feature, Next, RoomEvent } from "@workspace/room";
import { DEFAULT_NEIGHBOURHOODS } from "@workspace/valence/display";
import { valence, ValenceSettingsSchema } from "@workspace/valence/feature";
import type {
  EmceeAction as ValenceEmceeAction,
  EmceeView as ValenceEmceeView,
  FrontView as ValenceFrontView,
  ValenceTypes,
} from "@workspace/valence/feature";
import { phoneRows } from "@workspace/valence/phones";
import { z } from "zod";
import { currentOf, editPlaylist, PlaylistEditSchema } from "./playlist.ts";
import type { Item, PlaylistEdit, Responses } from "./playlist.ts";
import { withResponses } from "./responses.ts";

export type { Item, Responses };

/** How late the room may take a capture: past this, as after it was down, the countdown is off. */
export const LATE_MS = 2000;

export type CaptureAction =
  /** Saves everyone's valence for the current item, now or in `delayS` seconds. */
  | { type: "capture"; delayS: number }
  /** Calls the countdown off. */
  | { type: "cancel" };

export type PlaylistAction = PlaylistEdit | CaptureAction;

/** What the emcee can do: run the playlist, and all valence's emcee can. */
export type EmceeAction = PlaylistAction | ValenceEmceeAction;

/** Valence's settings, and which item is being asked: not shown on a phone, but sims answer it. */
export type ParticipantView = ValenceTypes["views"]["participant"] & {
  /** The current item's id; null once every item is saved. */
  item: string | null;
};

export const ParticipantViewSchema = ValenceSettingsSchema.extend({
  item: z.string().nullable(),
}) satisfies z.ZodType<ParticipantView>;

export interface EmceeView {
  valence: ValenceEmceeView;
  items: Array<Item>;
  /** How long the countdown has left, in ms; null when there's none. */
  captureMs: number | null;
}

export interface FrontView {
  valence: ValenceFrontView;
  /** The current item's text; null once every item is saved. */
  text: string | null;
  captureMs: number | null;
  /** How many items are saved, for the front to flash as one more is. */
  captures: number;
}

/** Valence's own state, streams, groups and phone screen, with a playlist beside them. */
export interface ValenceStatementsTypes {
  state: {
    valence: ValenceTypes["state"];
    items: Array<Item>;
    /** When the countdown ends, on the room's clock. */
    captureAt: number | null;
  };
  actions: {
    participant: never;
    emcee: EmceeAction;
    front: ValenceTypes["actions"]["front"];
  };
  views: {
    participant: ParticipantView;
    emcee: EmceeView;
    front: FrontView;
  };
  streams: ValenceTypes["streams"];
  derived: ValenceTypes["derived"];
}

type State = ValenceStatementsTypes["state"];
type Context = EventContext<ValenceStatementsTypes>;

const PlaylistActionSchema = z.discriminatedUnion("type", [
  ...PlaylistEditSchema.options,
  z.object({ type: z.literal("capture"), delayS: z.number().min(0).max(60) }),
  z.object({ type: z.literal("cancel") }),
]) satisfies z.ZodType<PlaylistAction>;

const PLAYLIST_ACTIONS = new Set<string>(
  PlaylistActionSchema.options.map((option) => option.shape.type.value),
);

function isPlaylistAction(action: EmceeAction): action is PlaylistAction {
  return PLAYLIST_ACTIONS.has(action.type);
}

/**
 * The current item saved with every phone's valence now, as valence's screens show it. Not while no
 * phone has one: that would lock the item with no answers.
 */
function captured(state: State, { now, latest }: Context): State {
  const current = currentOf(state.items);
  const phones = phoneRows(latest.valence ?? new Map(), latest.activity ?? new Map());
  if (phones.every(({ v }) => v === null)) {
    return { ...state, captureAt: null };
  }
  const saved = { at: now, responses: Object.fromEntries(phones.map(({ id, v }) => [id, v])) };
  return {
    ...state,
    items: state.items.map((item) => (item === current ? { ...item, saved } : item)),
  };
}

function onPlaylistAction(state: State, action: PlaylistAction, room: Context): State {
  switch (action.type) {
    case "capture":
      if (state.captureAt !== null || !currentOf(state.items)) {
        return state;
      }
      return action.delayS === 0
        ? captured(state, room)
        : { ...state, captureAt: room.now + action.delayS * 1000 };
    case "cancel":
      return { ...state, captureAt: null };
    default:
      return { ...state, items: editPlaylist(state.items, action) };
  }
}

/** The countdown's end: captures, unless the room was down and is far too late. */
function onTimer(state: State, room: Context): State {
  if (state.captureAt === null || room.now - state.captureAt > LATE_MS) {
    return { ...state, captureAt: null };
  }
  return captured(state, room);
}

/** Valence's own reducer, on its part of the state. */
function reduceValence(state: State, event: RoomEvent<ValenceTypes>, room: Context): Next<State> {
  const next = valence.reduce(state.valence, event, room);
  return { ...next, state: { ...state, valence: next.state } };
}

function onEmcee(
  state: State,
  { action, ...event }: ActedEvent<ValenceStatementsTypes, "emcee">,
  room: Context,
): Next<State> {
  return isPlaylistAction(action)
    ? { state: onPlaylistAction(state, action, room) }
    : reduceValence(state, { ...event, action }, room);
}

function step(state: State, event: RoomEvent<ValenceStatementsTypes>, room: Context): Next<State> {
  if (event.type === "timer") {
    return { state: onTimer(state, room) };
  }
  return event.type === "acted" && event.role === "emcee"
    ? onEmcee(state, event, room)
    : reduceValence(state, event, room);
}

const captureMs = ({ captureAt }: State, now: number) =>
  captureAt === null ? null : Math.max(0, captureAt - now);

/**
 * Valence with a playlist of items prepared ahead of time: the front shows the first one not
 * saved, and the emcee has the room save everyone's valence for it, at once or after a countdown.
 */
export const valenceStatements: Feature<ValenceStatementsTypes> = {
  name: "valence-statements",
  initial: { valence: { front: DEFAULT_NEIGHBOURHOODS }, items: [], captureAt: null },
  actions: {
    participant: z.never(),
    emcee: z.union([PlaylistActionSchema, valence.actions.emcee]),
    front: valence.actions.front,
  },
  reduce(state, event, room) {
    const next = step(state, event, room);
    const before = currentOf(state.items);
    const after = currentOf(next.state.items);
    // A countdown is for the item people are answering: another, or other words, calls it off.
    return before?.id === after?.id && before?.text === after?.text
      ? next
      : { ...next, state: { ...next.state, captureAt: null } };
  },
  timerAt: ({ captureAt }) => captureAt ?? undefined,
  views: {
    participant: (state, me, room) => ({
      ...valence.views.participant(state.valence, me, room),
      item: currentOf(state.items)?.id ?? null,
    }),
    emcee: (state, room) => ({
      valence: valence.views.emcee(state.valence, room),
      items: state.items,
      captureMs: captureMs(state, room.now),
    }),
    front: (state, room) => ({
      valence: valence.views.front(
        { ...state.valence, inputs: withResponses(state.valence.inputs ?? [], state.items) },
        room,
      ),
      text: currentOf(state.items)?.text ?? null,
      captureMs: captureMs(state, room.now),
      captures: state.items.filter((item) => item.saved !== null).length,
    }),
  },
  streams: valence.streams,
  derive: valence.derive,
};
