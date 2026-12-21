import type { AudioSignal, BladeRunnerOptions } from "../settings.ts";
import type { Sound } from "../voice.ts";
import { gainNode, holdAt, hz, impulse } from "../web-audio.ts";
import {
  CHORD_SECONDS,
  chordAt,
  layerAt,
  motionStep,
  STILL,
  thirdAt,
  TONIC,
  topAt,
} from "./score.ts";

interface Voice {
  gain: GainNode;
  oscs: Array<OscillatorNode>;
}

/** One chord's swell: its voices and the lowpass they open through. */
interface Swell {
  voices: Array<Voice>;
  filter: BiquadFilterNode;
}

function osc(ctx: AudioContext, type: OscillatorType, freq: number, t: number, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  o.start(t);
  return o;
}

function lowpass(ctx: AudioContext, freq: number, q: number) {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = freq;
  filter.Q.value = q;
  return filter;
}

/** Fades a swell out from `t` over about `tau` seconds, closing its filter as it goes. */
function soften({ voices, filter }: Swell, t: number, tau: number) {
  for (const { gain, oscs } of voices) {
    holdAt(gain.gain, t);
    gain.gain.setTargetAtTime(0, t, tau);
    oscs.forEach((o) => o.stop(t + tau * 6));
  }
  holdAt(filter.frequency, t);
  filter.frequency.setTargetAtTime(260, t, tau * 1.4);
}

/**
 * Blade Runner: string chords that swell and fade every 8 seconds, their progression darker or
 * brighter with valence, and a held tremolo layer of the tonic, third and top that stirs only while
 * valence moves, panned toward the side it moves to. Scheduled a third of a second ahead. A null
 * valence holds the last for the harmony, and stills the layer.
 */
export function startBladeRunner(
  ctx: AudioContext,
  out: AudioNode,
  _options: BladeRunnerOptions,
): Sound<BladeRunnerOptions> {
  const compressor = ctx.createDynamicsCompressor();
  compressor.connect(out);
  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, 6, 2.4);
  verb.connect(gainNode(ctx, 0.9)).connect(compressor);
  const bus = gainNode(ctx);
  bus.connect(compressor);
  bus.connect(gainNode(ctx, 0.65)).connect(verb);

  /** The last valence, for the harmony. */
  let valence = 0;
  /** The signal's valence, for the motion: null while no one has one. */
  let live: number | null = null;
  let motion = STILL;
  let swells: Array<Swell> = [];
  let index = 0;
  const t0 = ctx.currentTime + 0.05;
  let nextChord = t0;

  // The held layer: three detuned saws on each of the tonic, third and top, through a tremolo.
  const pan = ctx.createStereoPanner();
  pan.connect(bus);
  const layerFilter = lowpass(ctx, 1800, 0.6);
  layerFilter.connect(pan);
  const trem = gainNode(ctx);
  trem.connect(layerFilter);
  const layer = gainNode(ctx, 0);
  layer.connect(trem);
  const tremLfo = osc(ctx, "sine", 9, t0);
  tremLfo.connect(gainNode(ctx, 0.85)).connect(trem.gain);
  const held = (midi: number, level: number) => {
    const gain = gainNode(ctx, level);
    gain.connect(layer);
    return [-9, 0, 9].map((cents) => {
      const o = osc(ctx, "sawtooth", hz(midi), t0, cents);
      o.connect(gain);
      return o;
    });
  };
  const root = held(TONIC + 24, 0.33);
  const third = held(TONIC + 24 + thirdAt(valence), 0.3);
  const top = held(TONIC + 24 + topAt(valence), 0.18);

  const chord = (t: number) => {
    swells.forEach((s) => soften(s, t + 0.8, 1.9));
    const c = chordAt(valence, index++);
    const filter = lowpass(ctx, 300, 0.5);
    filter.connect(bus);
    filter.frequency.setValueAtTime(300, t);
    filter.frequency.linearRampToValueAtTime(c.peakHz, t + CHORD_SECONDS * 0.45);
    filter.frequency.setTargetAtTime(
      c.peakHz * 0.55,
      t + CHORD_SECONDS * 0.45,
      CHORD_SECONDS * 0.35,
    );
    const voices = c.notes.map((note, i): Voice => {
      const level = i ? 0.04 : 0.055;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + 2.6);
      gain.gain.setTargetAtTime(level * 0.75, t + CHORD_SECONDS * 0.5, CHORD_SECONDS * 0.4);
      gain.connect(filter);
      const oscs = [-14, -6, 0, 6, 14].map((cents) => {
        const o = osc(ctx, "sawtooth", hz(note), t, cents + Math.random() * 4 - 2);
        o.connect(gain);
        return o;
      });
      return { gain, oscs };
    });
    if (c.lead) {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(c.lead.level, t + 3);
      gain.connect(filter);
      const vibrato = gainNode(ctx, 12);
      const lfo = osc(ctx, "sine", 5.2, t);
      lfo.connect(vibrato);
      const saws = [-5, 5].map((cents) => {
        const o = osc(ctx, "sawtooth", hz(c.lead!.note), t, cents);
        o.connect(gain);
        vibrato.connect(o.detune);
        return o;
      });
      voices.push({ gain, oscs: [...saws, lfo] });
    }
    swells = [{ voices, filter }];
  };

  const tick = () => {
    const now = ctx.currentTime;
    const step = motionStep(motion, live, now);
    motion = step.motion;
    const l = layerAt(step.k, step.dir, valence);
    layer.gain.setTargetAtTime(l.gain, now, l.gainGlide);
    tremLfo.frequency.setTargetAtTime(l.tremHz, now, 0.15);
    layerFilter.frequency.setTargetAtTime(l.filterHz, now, 0.2);
    pan.pan.setTargetAtTime(l.pan, now, 0.25);
    while (nextChord < now + 0.35) {
      chord(nextChord);
      nextChord += CHORD_SECONDS;
    }
  };

  tick();
  const interval = setInterval(tick, 50);

  return {
    update(signal: AudioSignal) {
      live = signal.valence;
      if (signal.valence === null) {
        return;
      }
      valence = signal.valence;
      const now = ctx.currentTime;
      third.forEach((o) =>
        o.frequency.setTargetAtTime(hz(TONIC + 24 + thirdAt(valence)), now, 0.25),
      );
      top.forEach((o) => o.frequency.setTargetAtTime(hz(TONIC + 24 + topAt(valence)), now, 0.25));
    },
    configure() {},
    stop() {
      clearInterval(interval);
      const t = ctx.currentTime + 0.1;
      [
        ...swells.flatMap((s) => s.voices.flatMap((v) => v.oscs)),
        tremLfo,
        ...root,
        ...third,
        ...top,
      ].forEach((o) => o.stop(t));
    },
  };
}
