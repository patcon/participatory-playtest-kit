import type { AmbientOptions, AudioSignal } from "../settings.ts";
import type { Sound } from "../voice.ts";
import { AMBIENT_PRESETS, ambientScore } from "./score.ts";
import type { AmbientScore } from "./score.ts";

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const pick = <T>(items: ReadonlyArray<T>) => items[Math.floor(Math.random() * items.length)];

/** A reverb's impulse: `seconds` of stereo noise, decaying. */
function impulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6;
    }
  }
  return buffer;
}

/**
 * Holds `param` at its value at `t`, dropping what's scheduled after. Firefox has no
 * cancelAndHoldAtTime, so there it holds the value it has now.
 */
function holdAt(param: AudioParam, t: number) {
  const maybe: Partial<AudioParam> = param;
  if (maybe.cancelAndHoldAtTime) {
    param.cancelAndHoldAtTime(t);
  } else {
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
  }
}

function gainNode(ctx: AudioContext, value = 1): GainNode {
  const gain = ctx.createGain();
  gain.gain.value = value;
  return gain;
}

/** The mixer: a master into a compressor into `out`, a reverb send, and a bus for each part. */
function mixer(ctx: AudioContext, out: AudioNode, reverbSeconds: number) {
  const master = gainNode(ctx, 0);
  master.connect(ctx.createDynamicsCompressor()).connect(out);
  const verb = ctx.createConvolver();
  verb.buffer = impulse(ctx, reverbSeconds);
  const wet = gainNode(ctx);
  verb.connect(wet).connect(master);
  const dry = gainNode(ctx, 0.45);
  dry.connect(master);
  const send = (node: AudioNode) => {
    node.connect(dry);
    node.connect(verb);
  };
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = "lowpass";
  padFilter.Q.value = 0.6;
  const padBus = gainNode(ctx);
  const pump = gainNode(ctx);
  padFilter.connect(padBus).connect(pump);
  send(pump);
  const melBus = gainNode(ctx);
  send(melBus);
  const droneBus = gainNode(ctx);
  send(droneBus);
  const beatBus = gainNode(ctx);
  beatBus.connect(dry);
  beatBus.connect(gainNode(ctx, 0.15)).connect(verb);
  const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.2), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return { master, verb, wet, padFilter, padBus, pump, melBus, droneBus, beatBus, noise };
}

type Mixer = ReturnType<typeof mixer>;

/** Sets each bus to `score`, gliding over about a second. */
function mix(ctx: AudioContext, m: Mixer, score: AmbientScore) {
  const set = (param: AudioParam, value: number) =>
    param.setTargetAtTime(value, ctx.currentTime, 0.5);
  set(m.padFilter.frequency, score.padFilterHz);
  set(m.master.gain, score.loudness);
  set(m.padBus.gain, score.levels.pad);
  set(m.melBus.gain, score.levels.melody);
  set(m.droneBus.gain, score.levels.drone);
  set(m.wet.gain, score.levels.reverb);
  set(m.beatBus.gain, score.pulse ? 1 : 0);
}

interface Held {
  oscs: Array<OscillatorNode>;
  gain: GainNode;
}

/** A pad voice: two detuned oscillators on one gain, and the scale degree it plays. */
interface Pad extends Held {
  degree: number;
}

/** A drone voice and its LFO, and its interval over the tonic. */
interface Drone extends Held {
  interval: number;
}

/**
 * Valence Ambient: a drone, a pad of chords from the preset's progression, bells (a drift or an
 * arpeggio) and, in some presets, a soft pulse, all in the mode the score picks, scheduled a quarter
 * second ahead. Held pad and drone notes glide to a new pitch when the mode flips. A null valence
 * holds the last one.
 */
export function startAmbient(
  ctx: AudioContext,
  out: AudioNode,
  options: AmbientOptions,
): Sound<AmbientOptions> {
  let opts = options;
  let valence = 0;
  let score = ambientScore(opts.preset, valence, opts);
  const preset = () => AMBIENT_PRESETS[opts.preset];
  const m = mixer(ctx, out, preset().reverb.seconds);

  let drones: Array<Drone> = [];
  let pads: Array<Pad> = [];
  let chordDegrees = [0, 2, 4, 7];
  let driftDegree = 4;
  let lastRoot = -1;
  let arpStep = 0;
  let nextChord = 0;
  let nextBeat = 0;
  let nextNote = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  /** Runs `fn` when the audio clock reaches `t`. */
  const later = (t: number, fn: () => void) => {
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        fn();
      },
      Math.max(0, (t - ctx.currentTime) * 1000),
    );
    timers.add(timer);
  };

  /** The MIDI note of scale degree `degree` (any integer) in `octave`, in the current mode. */
  const midi = (degree: number, octave: number) => {
    const d = ((degree % 7) + 7) % 7;
    return 12 * (octave + 1) + opts.tonic + score.intervals[d] + 12 * Math.floor(degree / 7);
  };
  const droneHz = (interval: number) => hz(36 + opts.tonic + interval);

  const startDrone = () => {
    const t = ctx.currentTime;
    for (const d of drones) {
      d.gain.gain.setTargetAtTime(0, t, 0.5);
      d.oscs.forEach((o) => o.stop(t + 3));
    }
    drones = preset().drone.intervals.map((interval, i) => {
      const level = [0.5, 0.25, 0.3, 0.2][i] ?? 0.2;
      const o = ctx.createOscillator();
      o.type = i % 2 ? "triangle" : "sine";
      o.detune.value = [0, 4, -5, 3][i] ?? 0;
      o.frequency.value = droneHz(interval);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.setTargetAtTime(level, t, 1.5);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.04 + i * 0.027;
      lfo.connect(gainNode(ctx, level * 0.4)).connect(gain.gain);
      o.connect(gain).connect(m.droneBus);
      o.start(t);
      lfo.start(t);
      return { oscs: [o, lfo], gain, interval };
    });
  };

  /** Glides held notes to the current mode and tonic. */
  const retune = () => {
    const t = ctx.currentTime;
    for (const p of pads) {
      p.oscs.forEach((o) =>
        o.frequency.setTargetAtTime(hz(midi(p.degree, preset().pad.octave)), t, 0.25),
      );
    }
    for (const d of drones) {
      d.oscs[0].frequency.setTargetAtTime(droneHz(d.interval), t, 0.4);
    }
  };

  /** A root from the progression's weights, trying not to repeat the last. */
  const nextRoot = () => {
    const { progression } = preset().pad;
    const total = progression.reduce((sum, p) => sum + p.weight, 0);
    let root = 0;
    for (let k = 0; k < 4 && (k === 0 || root === lastRoot); k++) {
      let x = Math.random() * total;
      root = progression.find((p) => (x -= p.weight) <= 0)?.degree ?? 0;
    }
    lastRoot = root;
    return root;
  };

  const releasePads = (t: number) => {
    const release = preset().pad.releaseSec;
    for (const p of pads) {
      const g = p.gain.gain;
      holdAt(g, t);
      g.linearRampToValueAtTime(0, t + release);
      p.oscs.forEach((o) => o.stop(t + release + 0.2));
    }
  };

  const chord = (t: number) => {
    const { pad } = preset();
    const r = nextRoot();
    const degrees = [r, r + 2, r + 4, Math.random() < pad.seventhChance ? r + 6 : r + 7];
    later(t, () => {
      chordDegrees = degrees;
    });
    releasePads(t);
    pads = degrees.map((degree) => {
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.25, t + score.padAttackSec);
      gain.connect(m.padFilter);
      const oscs = [-pad.detuneCents, pad.detuneCents].map((cents) => {
        const o = ctx.createOscillator();
        o.type = pad.wave;
        o.detune.value = cents;
        o.frequency.value = hz(midi(degree, pad.octave));
        o.connect(gain);
        o.start(t);
        return o;
      });
      return { oscs, gain, degree };
    });
  };

  const bell = (note: number, t: number, vel: number) => {
    const decay = score.bellDecaySec;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vel, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    gain.connect(m.melBus);
    const partials: Array<[number, number, OscillatorType]> = [
      [1, 1, "sine"],
      [2.005, score.brightness, "sine"],
      [3.01, score.brightness * 0.35, "triangle"],
    ];
    for (const [mul, level, type] of partials) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = hz(note) * mul;
      o.connect(gainNode(ctx, level)).connect(gain);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  };

  const note = (degree: number, t: number, vel: number) => {
    const { octave } = preset().melody;
    bell(midi(degree, octave), t, vel);
    if (Math.random() < score.echoChance) {
      bell(midi(degree + 7, octave), t + 0.75 * score.secondsPerBeat, vel * 0.4);
    }
  };

  /** Plays the melody's next step at `t`, and returns when the one after falls. */
  const melodyStep = (t: number): number => {
    const { melody } = preset();
    const { style } = melody;
    const spb = score.secondsPerBeat;
    if (style.kind === "arp") {
      const idx = style.pattern[arpStep % style.pattern.length];
      const swing = arpStep % 2 ? style.swing * style.stepBeats * spb : 0;
      arpStep++;
      if (idx >= 0 && Math.random() < score.noteChance) {
        const n = chordDegrees.length;
        const degree = chordDegrees[idx % n] + 7 * Math.floor(idx / n) + score.registerShift;
        note(degree, t + swing, 0.45 + Math.random() * 0.25);
      }
      return t + style.stepBeats * spb;
    }
    if (Math.random() < score.noteChance) {
      const lo = score.registerShift;
      driftDegree = Math.max(
        lo,
        Math.min(lo + melody.rangeDegrees, driftDegree + pick(style.steps)),
      );
      note(driftDegree, t, 0.5 + Math.random() * 0.4);
    }
    const pause = Math.random() < 0.1 ? 3 * spb : 0;
    return t + score.driftGapBeats * spb * (0.35 + Math.random() * 1.5) + pause;
  };

  const beat = (t: number) => {
    const { pulse } = score;
    const spb = score.secondsPerBeat;
    if (pulse && pulse.kick > 0.001) {
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(pulse.kick, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      o.connect(gain).connect(m.beatBus);
      o.start(t);
      o.stop(t + 0.45);
    }
    if (pulse && pulse.hat > 0.001) {
      const hat = t + spb / 2;
      const source = ctx.createBufferSource();
      source.buffer = m.noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 7000;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(pulse.hat, hat);
      gain.gain.exponentialRampToValueAtTime(0.001, hat + 0.06);
      source.connect(filter).connect(gain).connect(m.beatBus);
      source.start(hat);
      source.stop(hat + 0.1);
    }
    if (score.pump > 0) {
      m.pump.gain.setValueAtTime(1 - score.pump, t);
      m.pump.gain.linearRampToValueAtTime(1, t + spb * 0.55);
    }
  };

  const schedule = () => {
    const horizon = ctx.currentTime + 0.25;
    while (nextChord < horizon) {
      chord(nextChord);
      nextChord += score.chordSeconds;
    }
    while (score.pulse && nextBeat < horizon) {
      beat(nextBeat);
      nextBeat += score.secondsPerBeat;
    }
    while (nextNote < horizon) {
      nextNote = melodyStep(nextNote);
    }
  };

  /** Starts each part afresh a tenth of a second from now, the bells a beat and a half later in a drift. */
  const restart = () => {
    const t = ctx.currentTime + 0.1;
    nextChord = t;
    nextBeat = t;
    nextNote = t + (preset().melody.style.kind === "arp" ? 0 : 1.5);
    lastRoot = -1;
    arpStep = 0;
  };

  /** Rescores, gliding held notes if the mode moved, and remixes. */
  const rescore = (retuneAnyway: boolean) => {
    const before = score.stop;
    score = ambientScore(opts.preset, valence, opts);
    if (retuneAnyway || score.stop !== before) {
      retune();
    }
    mix(ctx, m, score);
  };

  startDrone();
  mix(ctx, m, score);
  restart();
  const interval = setInterval(schedule, 40);

  return {
    update(signal: AudioSignal) {
      if (signal.valence !== null && signal.valence !== valence) {
        valence = signal.valence;
        rescore(false);
      }
    },
    configure(next) {
      const before = opts;
      opts = next;
      if (next.preset !== before.preset) {
        m.verb.buffer = impulse(ctx, preset().reverb.seconds);
        startDrone();
        restart();
      }
      rescore(next.tonic !== before.tonic);
    },
    stop() {
      clearInterval(interval);
      timers.forEach(clearTimeout);
      const t = ctx.currentTime;
      [...pads, ...drones].forEach((held) => held.oscs.forEach((o) => o.stop(t + 0.1)));
    },
  };
}
