import type { ArrivalSound } from "../arrivalSound.ts";
import { FADE_OUT_S, SUSTAIN_MS } from "../finale.ts";
import { CallScatter } from "./CallScatter.ts";
import { AFTER_RESTART_S, fadeOut, glide, jump, RESTART_FADE_S } from "./automation.ts";
import { loadSounds } from "./loadSounds.ts";
import { playOneShot } from "./oneShot.ts";
import { crossedCues, curveDb, dbToGain } from "./soundProgram.ts";
import type { SoundProgram } from "./soundProgram.ts";

export class Soundscape implements ArrivalSound {
  #ctx: AudioContext;
  #program: SoundProgram;
  #master: GainNode;
  #bus: GainNode;
  #animals: GainNode;
  #lingering: GainNode;
  #layerGains: Array<GainNode> = [];
  #tail: Array<AudioBufferSourceNode> = [];
  #playing = new Set<AudioBufferSourceNode>();
  #sounds: Map<string, AudioBuffer> | null = null;
  #calls: CallScatter | null = null;
  #following: { fill: number; soundBeforeJoin: boolean; move: typeof glide } | null = null;
  #cueFill: number | null = null;
  #quietUntil = 0;
  #disposed = false;

  /** `sounds` are the program's files, for whoever plays it many times over and loads them once. */
  constructor(ctx: AudioContext, program: SoundProgram, sounds = loadSounds(ctx, program)) {
    this.#ctx = ctx;
    this.#program = program;
    const limiter = new DynamicsCompressorNode(ctx, {
      attack: 0.003,
      knee: 0,
      ratio: 20,
      release: 0.25,
      threshold: -3,
    });
    limiter.connect(ctx.destination);
    this.#master = new GainNode(ctx, { gain: 0 });
    this.#master.connect(limiter);
    this.#bus = new GainNode(ctx, { gain: 0 });
    this.#bus.connect(this.#master);
    this.#animals = new GainNode(ctx);
    this.#animals.connect(this.#bus);
    this.#lingering = new GainNode(ctx);
    this.#lingering.connect(this.#bus);
    void this.#load(sounds);
  }

  follow(fill: number, soundBeforeJoin: boolean): void {
    this.#follow(fill, soundBeforeJoin, glide);
  }

  #follow(fill: number, soundBeforeJoin: boolean, move: typeof glide): void {
    this.#following = { fill, move, soundBeforeJoin };
    if (!this.#sounds) {
      return;
    }
    const start = Math.max(this.#ctx.currentTime, this.#quietUntil + AFTER_RESTART_S);
    const audible = soundBeforeJoin || fill > 0;
    const { busGain, outputGainDb, layers, cues } = this.#program;
    glide(this.#master.gain, 1, start, 0.05);
    glide(this.#animals.gain, 1, start, 0.05);
    glide(this.#lingering.gain, 1, start, 0.05);
    move(this.#bus.gain, audible ? dbToGain(outputGainDb + curveDb(busGain, fill)) : 0, start, 0.5);
    layers.forEach(
      (layer, i) =>
        this.#layerGains[i] &&
        move(this.#layerGains[i].gain, dbToGain(curveDb(layer.gain, fill)), start, 1),
    );
    for (const cue of this.#cueFill === null ? [] : crossedCues(cues, this.#cueFill, fill)) {
      this.#oneShot(cue.file, this.#animals, cue);
    }
    this.#cueFill = fill;
    if (audible) {
      this.#calls?.run(fill);
    } else {
      this.#calls?.stop();
    }
  }

  finale(): void {
    this.#following = null;
    this.#calls?.stop();
    const now = this.#ctx.currentTime;
    const fadeAt = now + SUSTAIN_MS / 1000;
    const { cutS, hit, tail } = this.#program.finale;
    glide(this.#master.gain, 1, now, 0.01);
    fadeOut(this.#animals.gain, now, cutS);
    fadeOut(this.#lingering.gain, fadeAt, FADE_OUT_S);
    this.#oneShot(hit.file, this.#master, { distance: 0, gainDb: hit.gainDb, pan: 0 });
    const tailGain = new GainNode(this.#ctx);
    tailGain.connect(this.#master);
    fadeOut(tailGain.gain, fadeAt, FADE_OUT_S);
    this.#tail = tail.flatMap(({ file, gainDb }) => {
      const source = this.#loop(file, tailGain, dbToGain(gainDb));
      source?.stop(fadeAt + FADE_OUT_S);
      return source ? [source] : [];
    });
  }

  restart(fill: number, soundBeforeJoin: boolean): void {
    const now = this.#ctx.currentTime;
    this.#quietUntil = now + RESTART_FADE_S;
    fadeOut(this.#master.gain, now, RESTART_FADE_S);
    this.#calls?.stop();
    for (const source of [...this.#tail, ...this.#playing]) {
      source.stop(this.#quietUntil);
    }
    this.#tail = [];
    this.#playing.clear();
    this.#cueFill = null;
    this.#follow(fill, soundBeforeJoin, jump);
  }

  silence(): void {
    this.#following = null;
    this.#calls?.stop();
    glide(this.#master.gain, 0, this.#ctx.currentTime, 0.2);
  }

  dispose(): void {
    this.#disposed = true;
    this.#calls?.stop();
    this.#master.disconnect();
  }

  async #load(loading: Promise<Map<string, AudioBuffer>>): Promise<void> {
    const sounds = await loading;
    if (this.#disposed) {
      return;
    }
    this.#sounds = sounds;
    this.#calls = new CallScatter(this.#ctx, this.#program.calls, sounds, this.#animals);
    this.#layerGains = this.#program.layers.map((layer) => {
      const gain = new GainNode(this.#ctx, { gain: 0 });
      gain
        .connect(new StereoPannerNode(this.#ctx, { pan: layer.pan ?? 0 }))
        .connect(layer.outlastsFinale ? this.#lingering : this.#animals);
      this.#loop(layer.file, gain, 1, true);
      return gain;
    });
    if (this.#following) {
      const { fill, soundBeforeJoin, move } = this.#following;
      this.#follow(fill, soundBeforeJoin, move);
    }
  }

  #loop(
    file: string,
    destination: AudioNode,
    gain: number,
    randomStart = false,
  ): AudioBufferSourceNode | null {
    const buffer = this.#sounds?.get(file);
    if (!buffer) {
      return null;
    }
    const source = new AudioBufferSourceNode(this.#ctx, { buffer, loop: true });
    source.connect(new GainNode(this.#ctx, { gain })).connect(destination);
    source.start(this.#ctx.currentTime, randomStart ? Math.random() * buffer.duration : 0);
    return source;
  }

  #oneShot(
    file: string,
    destination: AudioNode,
    shot: { gainDb: number; pan: number; distance: number },
  ): void {
    const buffer = this.#sounds?.get(file);
    if (buffer) {
      const source = playOneShot(this.#ctx, destination, { ...shot, buffer });
      this.#playing.add(source);
      source.addEventListener("ended", () => this.#playing.delete(source));
    }
  }
}
