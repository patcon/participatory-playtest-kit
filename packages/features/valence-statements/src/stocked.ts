import { PROTESTS } from "@workspace/datasets";
import type { Feature } from "@workspace/room";
import { valenceStatements } from "./feature.ts";
import type { Item, ValenceStatementsTypes } from "./feature.ts";

/** The stock statements as items, none captured. Their ids are fixed, so adding one that's there does nothing. */
export const STOCK: ReadonlyArray<Item> = PROTESTS.statements.map((text, i) => ({
  id: `stock-${i + 1}`,
  text,
  saved: null,
}));

/**
 * The feature for a demo's room: a new session's playlist starts with stock statements, there to
 * capture, edit or remove like any other. A session keeps its own playlist from then on.
 */
export const stockedValenceStatements: Feature<ValenceStatementsTypes> = {
  ...valenceStatements,
  initial: {
    ...valenceStatements.initial,
    items: [...STOCK],
  },
};
