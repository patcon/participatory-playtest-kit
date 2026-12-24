/**
 * Statements to ask a room about, in order. Unlike a `Dataset`, it's about no one: it's what an
 * activity asks, and the answers are the per-person data.
 */
export interface StatementSet {
  name: string;
  statements: ReadonlyArray<string>;
}

export const PROTESTS: StatementSet = {
  name: "Protests",
  statements: [
    "If there hadn't been vandalism during the protests, the people would never have been heard.",
    "Peaceful marches: let's not demand an end to violence with more violence. PEACE AND JUSTICE",
    "The rich have too much money and the poor have nothing.",
    "I think the focus of the protests has been lost.",
  ],
};
