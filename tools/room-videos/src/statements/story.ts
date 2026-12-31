import {
  createQuantizer,
  DEFAULT_LEVELS,
} from "../../../../packages/features/valence/src/remote/lib/levels.ts";
import { followStep } from "../../../../packages/features/valence/src/remote/lib/follow.ts";
import { detected } from "../../../../packages/features/valence/src/remote/lib/valence.ts";
import { phoneRow } from "../../../../packages/features/valence/src/front/phoneSummary.ts";
import type { PhoneRow } from "../../../../packages/features/valence/src/front/phoneSummary.ts";
import { ME, PEOPLE, seeded } from "../audience.ts";
import { eased } from "../eased.ts";
import { fading } from "../fading.ts";
import { joining, starting } from "../joining.ts";
import { poseOf, swayAt, upIn } from "../poses.ts";
import type { Flip, Stance } from "../poses.ts";
import { ASKED } from "./answers.ts";
import { runRoll } from "./tilts.ts";

const EVERYONE_IN = 6.2;
export const JOINING = joining("valence-statements", 1.8, EVERYONE_IN);
const STARTING = starting(JOINING.joinedAt, seeded(52));

/** From the tap to the phone being held flat, to answer with. */
const TAKES_HOLD = { after: 0.25, seconds: 1 };

/** The emcee's countdown to each capture, as the app's shortest is. */
const COUNTDOWN = 3;
/** From everyone being in to the first capture, and from each to the next: long enough to read one, answer, and see where all stand. */
const FIRST_SECONDS = 7;
const EACH_SECONDS = 7.4;
/** Everyone's of a mind this long before a capture. */
const SETTLED = 0.7;

/** A statement on the front, from when it comes up until its answers are captured. */
interface Statement {
  text: string;
  from: number;
  captured: number;
}

/** The first is up from the start, as the app has it, and each next one from the last's capture. */
export const STATEMENTS: ReadonlyArray<Statement> = ASKED.map(({ text }, i) => {
  const captured = EVERYONE_IN + FIRST_SECONDS + i * EACH_SECONDS;
  return { text, from: i === 0 ? 0 : captured - EACH_SECONDS, captured };
});
const [{ captured: LAST }] = STATEMENTS.slice(-1);

export const { seconds: SECONDS, darkAt } = fading(LAST + 2.8);

export const TICKS_PER_SECOND = 60;
export const TICKS = Math.ceil(SECONDS * TICKS_PER_SECOND) + 1;
export const tickAt = (now: number) => Math.min(TICKS - 1, Math.round(now * TICKS_PER_SECOND));

/** The viewer's phone comes down out of the way as they start to answer with it. */
const loweredAt = (now: number) => eased(STARTING.tappedAt(ME) + TAKES_HOLD.after, 1.4, now);
const stanceAt = (now: number): Stance => ({ sway: swayAt(now), lowered: loweredAt(now) });

/** A phone at a moment: how it's held, the valence it sends, none before its tap, and the one its screen has got to. */
interface Phone {
  flip: Flip;
  valence: number | null;
  drawn: number | null;
}

/** Someone's phone at each tick. Its valence is read from the way it's drawn being held, as the app reads its tilt. */
function runPhone(id: string, i: number): ReadonlyArray<Phone> {
  const tapped = STARTING.tappedAt(id);
  const holding = tapped + TAKES_HOLD.after + TAKES_HOLD.seconds;
  const asked = STATEMENTS.map(({ from, captured }, at) => ({
    // They've all had time to read the first.
    opens: at === 0 ? holding : from + 1.1,
    settled: captured - SETTLED,
    answer: ASKED[at].answers.get(id)!,
  }));
  const rolls = runRoll(700 + 37 * i, id, asked, SECONDS);
  const quantize = createQuantizer(DEFAULT_LEVELS);
  let drawn: number | null = null;
  return rolls.map((roll, tick) => {
    const now = tick / TICKS_PER_SECOND;
    const flip = { roll, held: eased(tapped + TAKES_HOLD.after, TAKES_HOLD.seconds, now) };
    if (!STARTING.startedBy(id, now)) {
      return { flip, valence: null, drawn: null };
    }
    const valence = quantize(detected("flip", upIn(poseOf(id, { ...stanceAt(now), flip }))));
    drawn =
      valence === null || drawn === null
        ? valence
        : followStep(drawn, valence, 1000 / TICKS_PER_SECOND);
    return { flip, valence, drawn };
  });
}

const PHONES = new Map(PEOPLE.map(({ id }, i) => [id, runPhone(id, i)]));

/** In the order they join, as the front hears from them. */
const ORDER = PEOPLE.map(({ id }) => id).toSorted(
  (a, b) => JOINING.joinedAt(a) - JOINING.joinedAt(b),
);

/** Everyone's phone as the front has it at a tick. */
export function rowsAt(tick: number): ReadonlyArray<PhoneRow> {
  const now = tick / TICKS_PER_SECOND;
  return ORDER.filter((id) => JOINING.joinedAt(id) <= now).map((id) =>
    phoneRow(id, PHONES.get(id)![tick].valence, STARTING.startedBy(id, now) ? "active" : "arrived"),
  );
}

/** The statement on the front: none once every one's captured. */
export const statementAt = (now: number) => STATEMENTS.find(({ captured }) => now < captured);

/** Everything on screen at `now`, in seconds, worked out from that alone. */
export function storyAt(now: number) {
  const tick = tickAt(now);
  const statement = statementAt(now);
  const left = statement ? statement.captured - now : Number.POSITIVE_INFINITY;
  return {
    ...stanceAt(now),
    tick,
    phones: rowsAt(tick),
    statement,
    /** The seconds left on the countdown, as the app rounds them, or null while there's none. */
    countdown: left <= COUNTDOWN ? Math.max(1, Math.ceil(left)) : null,
    /** When the last capture was taken, if any has been. */
    captured: STATEMENTS.findLast(({ captured }) => captured <= now)?.captured,
    code: JOINING.codeAt(now),
    dark: darkAt(now),
    cameraOf: (id: string) => JOINING.cameraOf(id, now),
    pressedOf: (id: string) => STARTING.pressedBy(id, now),
    phoneOf: (id: string) => PHONES.get(id)![tick],
  };
}
export type Moment = ReturnType<typeof storyAt>;
