import type { Occasion } from "./settings.ts";

/** Something that happened in a room: what, and to whom. It says nothing of any screen, so any can play it. */
export interface Happening {
  what: Occasion;
  who: ReadonlyArray<string>;
}

export interface SeenLink {
  /** The same for as long as the link lasts. */
  key: string;
  /** The first is the one it's for, if any: someone who joins the rest. */
  who: ReadonlyArray<string>;
}

/** Who's in a room now, and what links there are between them. */
export interface Seen {
  people: ReadonlyArray<string>;
  links: ReadonlyArray<SeenLink>;
}

/** How long someone is away before they've left, so a reload or a lost connection isn't leaving. */
export const AWAY_MS = 5000;

/**
 * Works out what happened in a room from what's seen of it, a look at a time. What's there at the
 * first look didn't just happen.
 */
export function roomWatcher() {
  /** The links seen, by key, and any that went with someone who's away for a moment. */
  let known: ReadonlyMap<string, SeenLink> | undefined;
  /** Everyone who has arrived and not left, those away for a moment included. */
  const here = new Set<string>();
  /** Since when each of those has been away. */
  const away = new Map<string, number>();

  function left(now: number): Array<Happening> {
    const gone = [...away].flatMap(([id, since]) => (now - since >= AWAY_MS ? [id] : []));
    for (const id of gone) {
      away.delete(id);
      here.delete(id);
    }
    return gone.map((id) => ({ what: "leaving", who: [id] }));
  }

  function arrived(people: ReadonlyArray<string>): Array<Happening> {
    const fresh = people.filter((id) => !here.has(id));
    for (const id of people) {
      here.add(id);
      away.delete(id);
    }
    return fresh.map((id) => ({ what: "arriving", who: [id] }));
  }

  return {
    /** What happened since the last look, at `now` in milliseconds. */
    look({ people, links }: Seen, now: number): Array<Happening> {
      const before = known;
      const happened = [...left(now), ...arrived(people)];
      const present = new Set(people);
      for (const id of here) {
        if (!present.has(id) && !away.has(id)) {
          away.set(id, now);
        }
      }
      const waiting = [...(before?.values() ?? [])].filter(({ who }) =>
        who.some((id) => away.has(id)),
      );
      known = new Map([...waiting, ...links].map((link) => [link.key, link]));
      return before
        ? [
            ...happened,
            ...links
              .filter(({ key }) => !before.has(key))
              .map(({ who }): Happening => ({ what: "linking", who })),
          ]
        : [];
    },
    /** When to look again though nothing changes: when the next one away will have left. */
    nextLook: (): number | undefined =>
      away.size > 0 ? Math.min(...away.values()) + AWAY_MS : undefined,
  };
}
