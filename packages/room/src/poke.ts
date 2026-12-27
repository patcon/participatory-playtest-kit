import { z } from "zod";

/**
 * "This is me": whether a participant is poking now, so screens showing everyone can light up their
 * point. A stream rather than an action, since it's held: only the latest counts, it goes when they
 * leave, and it's sent again when a socket reopens. A feature opts in with `PokeStream` in its types'
 * `streams` and `pokeStream` in its own, besides any others.
 */
export interface PokeStream {
  poke: boolean;
}

export const pokeStream = { poke: z.boolean() };
