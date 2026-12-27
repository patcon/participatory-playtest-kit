import { UserRecordType, atom, computed, createUserId } from "tldraw";
import type { TLCurrentUser, TLUserPreferences, TLUserStore } from "tldraw";

const COLORS = ["#ec5e41", "#f04f88", "#bd54c6", "#7b66dc", "#02b1cc", "#39b178", "#ff802b"];

/** The same colour for `pid` on every screen. */
export function colorOf(pid: string): string {
  let sum = 0;
  for (let i = 0; i < pid.length; i += 1) {
    sum += pid.charCodeAt(i);
  }
  return COLORS[sum % COLORS.length];
}

export interface Identity {
  /** Who the editor takes the person to be. */
  user: TLCurrentUser;
  /** Who everyone else sees. */
  users: TLUserStore;
}

/**
 * `pid` as a tldraw user. tldraw's own is one per browser, and it hides the cursors of anyone who is
 * the same user, so two people on one page would never see each other. They can change their name and
 * colour in tldraw's people menu, until the page reloads.
 */
export function createIdentity(pid: string): Identity {
  const preferences = atom<TLUserPreferences>("tldraw preferences", {
    id: pid,
    color: colorOf(pid),
  });
  return {
    user: { userPreferences: preferences, setUserPreferences: (next) => preferences.set(next) },
    users: {
      currentUser: computed("tldraw user", () => {
        const { id, name, color } = preferences.get();
        return UserRecordType.create({
          id: createUserId(id),
          name: name ?? "",
          color: color ?? colorOf(id),
        });
      }),
    },
  };
}
