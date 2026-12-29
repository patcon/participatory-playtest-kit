import { CHIME_NOTES, between, pick, strikeGain } from "./score.ts";
import { struck } from "./struck.ts";
import type { MakeVoice } from "./voice.ts";

interface Ping {
  hz: number;
  /** The pitch it bends to as it starts; its own by default. */
  toHz?: number;
  gain: number;
  /** Seconds until it can't be heard. */
  decayS: number;
  /** Seconds until it starts: at once by default. */
  afterS?: number;
  attackS?: number;
}

const ATTACK_S = 0.004;
const BEND_S = 0.06;

/** One sine that starts quickly and dies away. */
export function ping(
  context: BaseAudioContext,
  out: AudioNode,
  { hz, toHz = hz, gain, decayS, afterS = 0, attackS = ATTACK_S }: Ping,
): void {
  const now = context.currentTime + afterS;
  const oscillator = new OscillatorNode(context, { frequency: hz });
  oscillator.frequency.setValueAtTime(hz, now);
  oscillator.frequency.exponentialRampToValueAtTime(toHz, now + BEND_S);
  const envelope = new GainNode(context, { gain: 0 });
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(gain, now + attackS);
  envelope.gain.setTargetAtTime(0, now + attackS, decayS / 6);
  oscillator.connect(envelope).connect(out);
  oscillator.addEventListener("ended", () => envelope.disconnect());
  oscillator.start(now);
  oscillator.stop(now + attackS + decayS * 1.3);
}

/** A metal tube's overtones, which fade before its note does. */
const OVERTONES = [
  { times: 1, gain: 0.4, decayS: 2.4 },
  { times: 2.76, gain: 0.2, decayS: 1.1 },
  { times: 5.4, gain: 0.1, decayS: 0.4 },
];

/** Wind chimes: each phone is a few of the tubes. */
export const chimes: MakeVoice = (context, out) => {
  const tubes = [pick(CHIME_NOTES), pick(CHIME_NOTES), pick(CHIME_NOTES)];
  return struck({ edge: 1.4, centre: 0.45 }, (level) => {
    const hz = pick(tubes);
    for (const { times, gain, decayS } of OVERTONES) {
      ping(context, out, { hz: hz * times, gain: gain * strikeGain(level), decayS });
    }
    return 0;
  });
};

/** Water dripping: each drop's pitch leaps up as it lands. */
export const drops: MakeVoice = (context, out) =>
  struck({ edge: 0.8, centre: 0.16 }, (level) => {
    const hz = between(550, 1500);
    const gain = 0.9 * strikeGain(level) * between(0.5, 1);
    ping(context, out, { hz, toHz: hz * between(1.4, 2), gain, decayS: between(0.12, 0.3) });
    return 0;
  });
