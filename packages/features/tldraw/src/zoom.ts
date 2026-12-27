import { react, unsafe__withoutCapture } from "tldraw";
import type { Editor } from "tldraw";

/** How far people drawing zoom out and in. A stroke is at most a screen long, so the least zoom limits its size. */
const LIMITED = [0.5, 1, 2, 4];
/** With no limit: tldraw's own steps. */
const UNLIMITED = [0.05, 0.1, 0.25, 0.5, 1, 2, 4, 8];

/** Whether people drawing have their zoom limited. Kept in the drawing itself, so it's the same for everyone, whenever they join. */
export function isZoomLimited(editor: Editor): boolean {
  return editor.getDocumentSettings().meta.zoomUnlimited !== true;
}

export function setZoomLimited(editor: Editor, limited: boolean): void {
  const { meta } = editor.getDocumentSettings();
  editor.updateDocumentSettings({ meta: { ...meta, zoomUnlimited: !limited } });
}

/** Holds `editor` to the zoom limit whenever it's on. Returns how to stop. */
export function keepZoomLimit(editor: Editor): () => void {
  return react("keep the zoom limit", () => {
    const zoomSteps = isZoomLimited(editor) ? LIMITED : UNLIMITED;
    // This reads the camera, which would run it on every move.
    unsafe__withoutCapture(() => {
      const { center } = editor.getViewportPageBounds();
      editor.setCameraOptions({ zoomSteps });
      // Brought into range, tldraw's camera ends up far from what it was on.
      editor.centerOnPoint(center);
    });
  });
}
