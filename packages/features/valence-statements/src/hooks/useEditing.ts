import { useState } from "react";
import { queueOf } from "../playlist.ts";
import type { Item, PlaylistEdit } from "../playlist.ts";

/** Which item the emcee is editing, on this screen only: none once it's captured or removed, here or elsewhere. */
export function useEditing(
  items: ReadonlyArray<Item>,
  onEdit: (edit: PlaylistEdit) => Promise<void>,
) {
  const [picked, pick] = useState<string | null>(null);
  const editing = queueOf(items).find((item) => item.id === picked);
  /** Ends the edit, with the item's new text or null for no change. */
  const done = (text: string | null) => {
    if (editing && text !== null) {
      void onEdit({ type: "edit", id: editing.id, text });
    }
    pick(null);
  };
  return { editing, pick, done };
}
