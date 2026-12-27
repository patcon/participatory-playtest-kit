import { Box, Vec, clamp } from "tldraw";
import type { Editor, TLCameraOptions, TLEventInfo, TLShape } from "tldraw";
import { BOARD } from "./feature.ts";

const BOUNDS = new Box(0, 0, BOARD.width, BOARD.height);

/** How far past the edge counts as on it, in page units: a saved stroke's points are rounded. */
const SLACK = 1;

/**
 * How far past the edge the camera goes, in page units; at the bottom, so tldraw's toolbar isn't over
 * the board. Not the camera's `padding`: that uses up a canvas shorter than it, such as a preview
 * that's opening, and tldraw then divides by a zoom of 0.
 */
const MARGIN = { x: 16, y: 96 };

/** The camera stays on the board, starts at its middle at 100%, and zooms out no further than all of it. */
export const BOARD_CAMERA: Partial<TLCameraOptions> = {
  zoomSteps: [1, 1.5, 2, 3, 5, 8, 16, 32],
  constraints: {
    bounds: {
      x: -MARGIN.x,
      y: -MARGIN.y,
      w: BOARD.width + 2 * MARGIN.x,
      h: BOARD.height + 2 * MARGIN.y,
    },
    behavior: "contain",
    padding: { x: 0, y: 0 },
    origin: { x: 0.5, y: 0.5 },
    initialZoom: "default",
    baseZoom: "fit-max",
  },
};

/** `bounds` cut down to the part on the board; undefined when none of it is. */
export function onBoard(bounds: Box): Box | undefined {
  const minX = Math.max(bounds.minX, BOUNDS.minX);
  const minY = Math.max(bounds.minY, BOUNDS.minY);
  const width = Math.min(bounds.maxX, BOUNDS.maxX) - minX;
  const height = Math.min(bounds.maxY, BOUNDS.maxY) - minY;
  return width < 0 || height < 0 ? undefined : new Box(minX, minY, width, height);
}

/** How far to move the span `min` to `max` so it's within 0 and `size`, or starts at 0 if it can't fit. */
export function nudge(min: number, max: number, size: number): number {
  if (min >= -SLACK && max <= size + SLACK) {
    return 0;
  }
  return max - min > size ? -min : clamp(min, 0, size - (max - min)) - min;
}

/** Whether this pointer event marks the canvas or drags something on it, rather than hovering or moving the camera. */
function marks(
  editor: Editor,
  info: TLEventInfo,
): info is Extract<TLEventInfo, { type: "pointer" }> {
  if (info.type !== "pointer" || info.button === 1) {
    return false;
  }
  const { inputs } = editor;
  if (inputs.getIsPanning() || inputs.getIsPinching() || editor.isIn("hand")) {
    return false;
  }
  // Selecting may start past the edge, as the handles of a shape there stick out over it.
  return inputs.getIsPointing() || (info.name === "pointer_down" && !editor.isIn("select"));
}

/** The shape's corners in page space, as if `shape` were saved. */
function cornersOf(editor: Editor, shape: TLShape): Array<Vec> {
  // An arrow's geometry is worked out from the saved arrow, not this one.
  const corners =
    shape.type === "arrow"
      ? [Vec.From(shape.props.start), Vec.From(shape.props.end)]
      : editor.getShapeUtil(shape).getGeometry(shape).bounds.corners;
  const toParent = corners.map((corner) => corner.clone().rot(shape.rotation).add(shape));
  return editor.getShapeParentTransform(shape).applyToPoints(toParent);
}

/** `shape`, moved onto the board if it's over the edge. */
function movedOntoBoard(editor: Editor, shape: TLShape): TLShape {
  // A group being made or undone has nothing in it to measure.
  if (shape.type === "group" && editor.getSortedChildIdsForParent(shape.id).length === 0) {
    return shape;
  }
  const { minX, minY, maxX, maxY } = Box.FromPoints(cornersOf(editor, shape));
  const by = new Vec(nudge(minX, maxX, BOARD.width), nudge(minY, maxY, BOARD.height));
  if (by.x === 0 && by.y === 0) {
    return shape;
  }
  const { x, y } = by.rot(-editor.getShapeParentTransform(shape).rotation());
  return { ...shape, x: shape.x + x, y: shape.y + y };
}

/** Keeps what this editor draws on the board: its pointer stops at the edge, and shapes move back in. */
export function keepOnBoard(editor: Editor): () => void {
  const stopAtEdge = (info: TLEventInfo) => {
    if (marks(editor, info)) {
      const { x, y } = editor.screenToPage(info.point);
      const edge = editor.pageToScreen({
        x: clamp(x, 0, BOARD.width),
        y: clamp(y, 0, BOARD.height),
      });
      info.point = { x: edge.x, y: edge.y, z: info.point.z };
    }
  };
  editor.on("before-event", stopAtEdge);
  const { sideEffects } = editor;
  const stops = [
    () => editor.off("before-event", stopAtEdge),
    sideEffects.registerBeforeCreateHandler("shape", (shape, source) =>
      source === "remote" ? shape : movedOntoBoard(editor, shape),
    ),
    sideEffects.registerBeforeChangeHandler("shape", (_was, shape, source) =>
      source === "remote" ? shape : movedOntoBoard(editor, shape),
    ),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
}
