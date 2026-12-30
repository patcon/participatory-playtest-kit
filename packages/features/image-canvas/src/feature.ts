import type { Feature, Next, RoomContext } from "@workspace/room";
import { CursorSettingsSchema, DEFAULT_CURSORS, TouchSchema } from "@workspace/touch-canvas";
import type { CursorSettings } from "@workspace/touch-canvas";
import { z } from "zod";
import { AddedPictureSchema, defaultPicture, NAME, PictureIdSchema } from "./pictures.ts";
import type { PictureId } from "./pictures.ts";
import type { TouchStreams } from "./report.ts";

/** What sims need to touch the picture as a phone does. */
export { createReporter } from "./report.ts";
export type { Point, Touch } from "@workspace/touch-canvas";

/** What the front and phones show. */
export interface ScreenView {
  picture: PictureId;
  cursors: CursorSettings;
}

/** `added` are the emcee's own pictures, oldest first, after the defaults in the grid. */
export interface EmceeView extends ScreenView {
  added: Array<PictureId>;
  /** How many people are here. */
  here: number;
}

export type EmceeAction =
  /** Shows a picture that's in the grid. */
  | { type: "pick"; picture: PictureId }
  /** Puts a picture the Worker has kept in the grid, without showing it. */
  | { type: "add"; picture: PictureId }
  | { type: "cursors"; cursors: CursorSettings };

type State = ScreenView & Pick<EmceeView, "added">;

export interface ImageCanvasTypes {
  state: State;
  actions: { participant: never; emcee: EmceeAction };
  views: { participant: ScreenView; emcee: EmceeView; front: ScreenView };
  streams: TouchStreams;
}

function onEmcee(state: State, action: EmceeAction): State {
  switch (action.type) {
    case "pick": {
      const { picture } = action;
      const inGrid = defaultPicture(picture) !== undefined || state.added.includes(picture);
      return inGrid ? { ...state, picture } : state;
    }
    case "add":
      return state.added.includes(action.picture)
        ? state
        : { ...state, added: [...state.added, action.picture] };
    case "cursors":
      return { ...state, cursors: action.cursors };
  }
}

/** A room saved before cursors had one of their settings gets the default. */
const screenView = ({ picture, cursors }: State): ScreenView => ({
  picture,
  cursors: { ...DEFAULT_CURSORS, ...cursors },
});

/**
 * Everyone's finger on one picture: live on the front and, unless the emcee says otherwise, on every
 * phone. The emcee picks the picture from a grid, and adds to it. This state says what's in the
 * grid; the pictures' bytes are the Worker's (`routePictures`).
 */
export const imageCanvas: Feature<ImageCanvasTypes> = {
  name: NAME,
  initial: { picture: "feelings", added: [], cursors: DEFAULT_CURSORS },
  actions: {
    participant: z.never(),
    emcee: z.discriminatedUnion("type", [
      z.object({ type: z.literal("pick"), picture: PictureIdSchema }),
      z.object({ type: z.literal("add"), picture: AddedPictureSchema }),
      z.object({ type: z.literal("cursors"), cursors: CursorSettingsSchema }),
    ]),
  },
  reduce: (state, event): Next<State> => ({
    state: event.type === "acted" && event.role === "emcee" ? onEmcee(state, event.action) : state,
  }),
  views: {
    participant: screenView,
    front: screenView,
    emcee: (state, { present }: RoomContext) => ({
      ...screenView(state),
      added: state.added,
      here: present.size,
    }),
  },
  streams: { touch: TouchSchema },
  participantStreams: ({ cursors }) => (cursors.cursorsOnPhones ? ["touch"] : []),
};
