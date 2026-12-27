import { atom, getDefaultUserPresence } from "tldraw";
import type { Editor, TLPresenceStateInfo, TLStore, TLUser } from "tldraw";

export interface OwnPointer {
  /** Follows whether the pointer is on `editor`'s canvas. Returns how to stop. */
  watch: (editor: Editor) => () => void;
  /** What the others see of this person: no cursor while the pointer is elsewhere. */
  presence: (store: TLStore, user: TLUser) => TLPresenceStateInfo | null;
}

/**
 * Whether the pointer is on this canvas. tldraw follows it over the whole page, so with two canvases
 * on one, such as the front behind the emcee's phone or a preview over the emcee's canvas, each would
 * show the others a cursor that's really on the other.
 */
export function createOwnPointer(): OwnPointer {
  const here = atom("pointer on this canvas", false);
  return {
    watch: (editor) => {
      const container = editor.getContainer();
      const page = container.ownerDocument;
      const follow = (event: PointerEvent) => {
        here.set(event.composedPath().includes(container));
      };
      page.addEventListener("pointermove", follow, { capture: true });
      page.addEventListener("pointerdown", follow, { capture: true });
      return () => {
        page.removeEventListener("pointermove", follow, { capture: true });
        page.removeEventListener("pointerdown", follow, { capture: true });
      };
    },
    presence: (store, user) => {
      const presence = getDefaultUserPresence(store, user);
      return presence && !here.get() ? { ...presence, cursor: null } : presence;
    },
  };
}
