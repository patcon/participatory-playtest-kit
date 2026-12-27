import { TLDOCUMENT_ID } from "tldraw";
import type { Editor, TLStore } from "tldraw";

/** The emcee's settings for the canvas, as they are until the emcee changes them. */
const DEFAULTS = { minimalTools: true, zoomLimited: false };

export type Setting = keyof typeof DEFAULTS;

/** Whether `setting` is on. Kept in the drawing itself, so it's the same for everyone, whenever they join. */
export function isOn(store: TLStore | undefined, setting: Setting): boolean {
  const value = store?.get(TLDOCUMENT_ID)?.meta[setting];
  return typeof value === "boolean" ? value : DEFAULTS[setting];
}

export function turn(editor: Editor, setting: Setting, on: boolean): void {
  const { meta } = editor.getDocumentSettings();
  editor.updateDocumentSettings({ meta: { ...meta, [setting]: on } });
}
