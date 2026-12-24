import { useState } from "react";
import type { Item } from "../playlist.ts";

/** The new item's key, which no item's id is. */
const NEW = "";

/**
 * The text in the emcee's box, on this screen only until it's approved: a new item's, or while one is
 * being edited, that one's. Each keeps its own, so going from one to another loses nothing.
 */
export function useDrafts(editing: Item | undefined) {
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const key = editing?.id ?? NEW;
  return {
    key,
    text: drafts[key] ?? editing?.text ?? "",
    write: (text: string) => setDrafts((all) => ({ ...all, [key]: text })),
    /** Adds words at the end of `to`'s draft, which may not be the one shown now; not to an edit dropped since. */
    append: (to: string, words: string) =>
      setDrafts((all) =>
        to === NEW || to in all ? { ...all, [to]: `${all[to] ?? ""} ${words}`.trim() } : all,
      ),
    /** Forgets the shown one's: it's approved, or not wanted. */
    drop: () =>
      setDrafts((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== key))),
  };
}
