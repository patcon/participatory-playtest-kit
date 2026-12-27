import { atom, react, unsafe__withoutCapture } from "tldraw";
import type { Atom, Editor, TLEventInfo } from "tldraw";

export interface WholeView {
  /** Whether the view keeps to the whole drawing. Off once someone zooms or moves it; set it to go back. */
  following: Atom<boolean>;
  /** Fits `editor`'s view to the drawing as it grows, while following. Returns how to stop. */
  watch: (editor: Editor) => () => void;
}

/** The view of a canvas that's only watched: all of the drawing, until someone zooms or moves it. */
export function createWholeView(): WholeView {
  const following = atom("following the drawing", true);
  return {
    following,
    watch: (editor) => {
      const letGo = ({ type }: TLEventInfo) => {
        const dragged = type === "pointer" && editor.inputs.getIsDragging();
        if (type === "wheel" || type === "pinch" || type === "click" || dragged) {
          following.set(false);
        }
      };
      editor.on("event", letGo);
      const stop = react("follow the drawing", () => {
        const bounds = editor.getCurrentPageBounds();
        // Read so a resize fits it again.
        editor.getViewportScreenBounds();
        if (following.get() && bounds) {
          // Moving the camera reads it, which would run this again.
          unsafe__withoutCapture(() =>
            editor.zoomToBounds(bounds, { targetZoom: 1, animation: { duration: 200 } }),
          );
        }
      });
      return () => {
        editor.off("event", letGo);
        stop();
      };
    },
  };
}
