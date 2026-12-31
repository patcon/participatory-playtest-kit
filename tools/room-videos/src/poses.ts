import { Euler, Quaternion, Vector3 } from "three";
import type { Vec } from "../../../packages/features/valence/src/remote/lib/valence.ts";
import { COLS, ME, PLACES, seeded } from "./audience.ts";

const SEAT_GAP = 0.44;
const ROW_GAP = 0.9;
/** How far away the viewer's own row is. */
const NEAR = 1.05;
const TAU = 2 * Math.PI;

const SWAY_SECONDS = 6.4;
/** How far through a sway everyone is at `now`, in seconds, from 0 to 1. */
export const swayAt = (now: number) => (now / SWAY_SECONDS) % 1;

/** How a phone's held to answer by flipping it. */
export interface Flip {
  /** How far over the wrist has rolled it: 0 is face up, half of pi on its edge, and pi face down. */
  roll: number;
  /** From 0, held up as to scan a code, to 1, held flat in a wrist that can roll. */
  held: number;
}

/** What moves a phone about its seat. */
export interface Stance {
  /** How far through a sway everyone is, from 0 to 1. */
  sway: number;
  /** How far down the viewer's phone is, from being held up to be looked at, 0, to out of the way, 1. */
  lowered: number;
  flip?: Flip;
}

/** Where a phone's middle is, and which way it's turned, in the room. */
export interface Pose {
  position: Vector3;
  turn: Quaternion;
}

/** The corner a flipping phone turns about, in its own axes: the bottom left of its back, where it sits in the hand. */
const CORNER = new Vector3(-0.0375, -0.0775, -0.012);

/** How someone holds their phone, which stays the same all film. */
interface Hold {
  rest: Vector3;
  tilt: { x: number; y: number; z: number };
  phase: number;
  /** Whole cycles, so a clip ends as it starts. */
  cycles: number;
  drift: number;
  /** For flipping: where that corner is from `rest`, how far their wrist points the phone across them, and how far it leans to them. */
  corner: Vector3;
  wrist: number;
  lean: number;
}

const random = seeded(11);
const either = (most: number) => (random() * 2 - 1) * most;
/**
 * Its own chance, so that no film's phones rest anywhere else for it. By this seed, none of the crowd's pass
 * through each other as they turn, which `statements/story.test.ts` checks.
 */
const flipping = seeded(53);
const between = (least: number, most: number) => least + flipping() * (most - least);
const degrees = (angle: number) => (angle * Math.PI) / 180;

/** How large a phone is in the room. The others' are larger than life, to be seen from the back. */
export const scaleOf = (id: string) => (id === ME ? 1 : 1.45);

function holdOf(id: string): Hold {
  const own = id === ME;
  const { x, y } = PLACES.get(id)!;
  const back = 1 - y;
  const tilt = { x: -0.9 + either(0.16), y: either(0.28), z: either(0.13) };
  if (own) {
    Object.assign(tilt, { x: -0.92, y: -0.08, z: -0.12 });
  }
  const rest = own
    ? new Vector3(0.05, -0.168, -0.43)
    : new Vector3(
        (x - PLACES.get(ME)!.x) * (COLS - 1) * SEAT_GAP + either(0.045),
        (back === 0 ? -0.5 : -0.78) + either(0.035),
        -(NEAR + back * 4 * ROW_GAP) + either(0.07),
      );
  return {
    rest,
    tilt,
    phase: random() * TAU,
    cycles: 1 + Math.floor(random() * 2),
    drift: own ? 0.003 : 0.009,
    corner: own ? new Vector3(0.005, -0.05, 0) : new Vector3(0, -0.04, 0.06),
    wrist: degrees(own ? 50 : between(30, 70)),
    lean: own ? 0.2 : 0.22 + between(-0.12, 0.12),
  };
}

const HOLDS = new Map([...PLACES.keys()].map((id) => [id, holdOf(id)]));

/** Where `id`'s phone is and which way it's turned, worked out from its seat and `stance` alone. */
export function poseOf(id: string, { sway, lowered, flip }: Stance): Pose {
  const { rest, tilt, phase, cycles, drift, corner, wrist, lean } = HOLDS.get(id)!;
  const slow = Math.sin(TAU * sway * cycles + phase);
  const other = Math.cos(TAU * sway + phase * 1.7);
  // Held up to be read while mapping, then out of the crowd's way.
  const raised = id === ME ? 1 - lowered : 0;
  const position = new Vector3(
    rest.x + slow * drift + raised * 0.03,
    rest.y + other * drift + raised * 0.04,
    rest.z + raised * 0.03,
  );
  const turn = new Quaternion().setFromEuler(
    new Euler(
      tilt.x + other * 0.03 + raised * 0.34,
      tilt.y + slow * 0.045,
      tilt.z + other * 0.03 + raised * 0.04,
    ),
  );
  if (flip) {
    // Flat and pointing across them, then rolled about the way they face, then leant to them.
    const rolled = new Quaternion()
      .setFromEuler(new Euler(lean + other * 0.03, slow * 0.045, flip.roll))
      .multiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, -wrist, 0, "YXZ")));
    const middle = CORNER.clone().multiplyScalar(-scaleOf(id)).applyQuaternion(rolled);
    position.lerp(middle.add(position).add(corner), flip.held);
    turn.slerp(rolled, flip.held);
  }
  return { position, turn };
}

/** Which way is up in the phone's own axes, as its tilt sensor has it. */
export function upIn({ turn }: Pose): Vec {
  const { x, y, z } = new Vector3(0, 1, 0).applyQuaternion(turn.clone().invert());
  return [x, y, z];
}
