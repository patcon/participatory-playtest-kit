import type { ArrivalSound } from "../arrivalSound.ts";
import { FADE_OUT_S, SUSTAIN_MS } from "../finale.ts";
import { CallScatter } from "./CallScatter.ts";
import { fadeOut, glide, jump } from "./automation.ts";
import { loadSounds } from "./loadSounds.ts";
import { playOneShot } from "./oneShot.ts";
import { crossedCues, curveDb, dbToGain } from "./soundProgram.ts";
import type { SoundProgram } from "./soundProgram.ts";

/** How long `restart` takes to fade out before everything resets: short, but long enough not to click. */
const RESTART_S = 0.05;

/**
 * A sound program played as the room fills: its layers looping, each at its level for the fill;
 * calls scattered among them; cues as the fill rises past them; and the finale's hit, after which
 * all but the layers that outlast it fall silent, and those fade out with the tail.
 *
 * master ─ limiter ─ speakers. Into master: `bus` (the program's level by fill), and the finale's
 * hit and tail. Into `bus`: `animals` (layers, calls, cues: silenced by the hit) and `lingering`
 * (layers that outlast it). Plays nothing until its files have loaded.
 */
export class Soundscape implements ArrivalSound {
  #ctx: AudioContext;
  #program: SoundProgram;
  #master: GainNode;
  #bus: GainNode;
  #animals: GainNode;
  #lingering: GainNode;
  #layerGains: Array<GainNode> = [];
  #tail: Array<AudioBufferSourceNode> = [];
  /** One-shots still sounding (the finale's hit, cues), so a restart can cut them off. */
  #playing = new Set<AudioBufferSourceNode>();
  #sounds: Map<string, AudioBuffer> | null = null;
  #calls: CallScatter | null = null;
  #following: { fill: number; soundBeforeJoin: boolean } | null = null;
  /** The fill cues last saw; null until the first follow, so joining late doesn't fire every cue at once. */
  #cueFill: number | null = null;
  #quietUntil = 0;
  /** Just restarted: the next follow puts every level straight where it belongs, while it can't be heard. */
  #fresh = false;
  #disposed = false;

  constructor(ctx: AudioContext, program: SoundProgram) {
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
    void this.#load();
  }

  follow(fill: number, soundBeforeJoin: boolean): void {
    this.#following = { fill, soundBeforeJoin };
    if (!this.#sounds) {
      return;
    }
    const start = Math.max(this.#ctx.currentTime, this.#quietUntil + 0.001);
    const audible = soundBeforeJoin || fill > 0;
    const { busGain, outputGainDb, layers, cues } = this.#program;
    glide(this.#master.gain, 1, start, 0.05);
    glide(this.#animals.gain, 1, start, 0.05);
    glide(this.#lingering.gain, 1, start, 0.05);
    // Gliding down from the finale's full room instead plays the whole jungle again on the way.
    const move = this.#fresh ? jump : glide;
    this.#fresh = false;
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

  /** Back to the start, as if the room were empty: a quick fade out, then everything resets while silent. */
  restart(): void {
    const now = this.#ctx.currentTime;
    this.#quietUntil = now + RESTART_S;
    fadeOut(this.#master.gain, now, RESTART_S);
    this.#calls?.stop();
    for (const source of [...this.#tail, ...this.#playing]) {
      source.stop(this.#quietUntil);
    }
    this.#tail = [];
    this.#playing.clear();
    this.#cueFill = null;
    this.#fresh = true;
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

  async #load(): Promise<void> {
    const sounds = await loadSounds(this.#ctx, this.#program);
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
      this.follow(this.#following.fill, this.#following.soundBeforeJoin);
    }
  }

  /** Loops `file` into `destination` from now; `randomStart` begins it somewhere other than its top. */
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
