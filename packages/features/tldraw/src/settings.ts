import { TLDOCUMENT_ID } from "tldraw";
import type { Editor, TLStore } from "tldraw";

/** The emcee's settings for the canvas, each off until turned on. */
export type Setting = "minimalTools" | "zoomUnlimited";

/** Whether `setting` is on. Kept in the drawing itself, so it's the same for everyone, whenever they join. */
export function isOn(store: TLStore, setting: Setting): boolean {
  return store.get(TLDOCUMENT_ID)?.meta[setting] === true;
}

export function turn(editor: Editor, setting: Setting, on: boolean): void {
  const { meta } = editor.getDocumentSettings();
  editor.updateDocumentSettings({ meta: { ...meta, [setting]: on } });
}
