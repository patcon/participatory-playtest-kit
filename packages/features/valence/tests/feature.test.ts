import { describe, expect, it } from "vite-plus/test";
import type { DataInput } from "@workspace/datasets";
import { applyEvent } from "@workspace/room";
import { defaultChoice } from "@workspace/valence-audio/settings";
import { AudioSettingsSchema, DEFAULT_AUDIO } from "../src/audio.ts";
import type { AudioSettings } from "../src/audio.ts";
import { DEFAULT_NEIGHBOURHOODS, DEFAULT_TRACES, FrontDisplaySchema } from "../src/display.ts";
import { DEFAULT_TUNING } from "../src/tuning.ts";
import type { FrontDisplay } from "../src/display.ts";
import { DEFAULT_SETTINGS, valence, ValenceSettingsSchema } from "../src/feature.ts";
import type { EmceeAction, ValenceTypes } from "../src/feature.ts";

const context = { present: new Set<string>(), now: 0, latest: {} };

describe("valence's settings", () => {
  it("tint idle phones by default", () => {
    expect(valence.views.participant(valence.initial, "a", context).tintWhenIdle).toBe(true);
    expect(DEFAULT_SETTINGS.tintWhenIdle).toBe(true);
  });

  it("read settings saved before the tint existed as tinting, keeping the rest", () => {
    const saved = { settings: { axisLabels: null, detection: "touch" as const } };
    expect(valence.views.participant(saved, "a", context)).toEqual({
      axisLabels: null,
      detection: "touch",
      levels: 201,
      tintWhenIdle: true,
    });
    expect(valence.views.emcee(saved, context).settings.tintWhenIdle).toBe(true);
  });

  it("send steps of 0.01 by default, and read settings saved before the resolution existed so", () => {
    expect(DEFAULT_SETTINGS.levels).toBe(201);
    const saved = { settings: { axisLabels: null, detection: null, tintWhenIdle: false } };
    expect(valence.views.participant(saved, "a", context).levels).toBe(201);
  });

  it("take a count of two or more levels, or null for full precision, and nothing else", () => {
    for (const levels of [2, 3, 21, null]) {
      expect(ValenceSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, levels }).success).toBe(true);
    }
    for (const levels of [1, 0, 2.5, "full", undefined]) {
      expect(ValenceSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, levels }).success).toBe(false);
    }
  });

  it("keep the tint off once the emcee turns it off", () => {
    const off = { settings: { ...DEFAULT_SETTINGS, tintWhenIdle: false } };
    expect(valence.views.participant(off, "a", context).tintWhenIdle).toBe(false);
  });

  it("need the tint in what the emcee sends", () => {
    expect(ValenceSettingsSchema.safeParse({ axisLabels: null, detection: null }).success).toBe(
      false,
    );
    expect(ValenceSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });
});

const SURVEY: DataInput = { id: "survey", source: { kind: "sample", sample: "opinions", seed: 1 } };
const OTHER: DataInput = { id: "other", source: { kind: "sample", sample: "opinions", seed: 2 } };

/** The state after the emcee's `actions`, from `state`. */
function acted(state: ValenceTypes["state"], ...actions: Array<EmceeAction>) {
  return actions.reduce(
    (s, action) =>
      applyEvent(valence, s, { type: "acted", role: "emcee", from: "emcee", action }, context)
        .state,
    state,
  );
}

describe("valence's front display and data", () => {
  it("show bars, no data and no sound in a room saved before any existed", () => {
    const saved = { settings: DEFAULT_SETTINGS };
    expect(valence.views.emcee(saved, context)).toEqual({
      settings: DEFAULT_SETTINGS,
      front: { kind: "bars" },
      inputs: [],
      audio: DEFAULT_AUDIO,
    });
    expect(valence.views.front(saved, context)).toEqual({
      axisLabels: null,
      display: { kind: "bars" },
      inputs: [],
      audio: DEFAULT_AUDIO,
    });
  });

  it("show what the emcee picks, keeping the settings and the data", () => {
    const state = acted(
      {},
      { type: "configure", settings: { ...DEFAULT_SETTINGS, levels: 3 } },
      { type: "inputs", inputs: [SURVEY] },
      { type: "show", front: DEFAULT_TRACES },
    );
    expect(valence.views.emcee(state, context)).toEqual({
      settings: { ...DEFAULT_SETTINGS, levels: 3 },
      front: DEFAULT_TRACES,
      inputs: [SURVEY],
      audio: DEFAULT_AUDIO,
    });
    expect(valence.views.participant(state, "a", context).levels).toBe(3);
  });

  it("give the front only the inputs its display reads a column of", () => {
    const byColumn: FrontDisplay = {
      ...DEFAULT_TRACES,
      colorBy: { by: "column", column: { dataset: "survey", column: "cluster" } },
    };
    const state = acted({}, { type: "inputs", inputs: [SURVEY, OTHER] });
    expect(valence.views.front(state, context).inputs).toEqual([]);
    expect(valence.views.front(acted(state, { type: "show", front: byColumn }), context)).toEqual({
      axisLabels: null,
      display: byColumn,
      inputs: [SURVEY],
      audio: DEFAULT_AUDIO,
    });
  });

  it("take trace options only under traces, each checked", () => {
    expect(FrontDisplaySchema.parse({ kind: "bars", traces: DEFAULT_TRACES.traces })).toEqual({
      kind: "bars",
    });
    expect(FrontDisplaySchema.safeParse(DEFAULT_TRACES).success).toBe(true);
    for (const junk of [
      { ...DEFAULT_TRACES, traces: { ...DEFAULT_TRACES.traces, view: "4d" } },
      { ...DEFAULT_TRACES, traces: { ...DEFAULT_TRACES.traces, trailSeconds: 1000 } },
      { ...DEFAULT_TRACES, groupBy: { by: "column" } },
      { ...DEFAULT_TRACES, colorBy: { by: "mood" } },
      { kind: "traces" },
      { kind: "dots" },
    ]) {
      expect(FrontDisplaySchema.safeParse(junk).success).toBe(false);
    }
  });
});

describe("valence's neighbourhoods display", () => {
  it("takes the emcee's tuning, each knob within its slider's range", () => {
    expect(FrontDisplaySchema.parse(DEFAULT_NEIGHBOURHOODS)).toEqual(DEFAULT_NEIGHBOURHOODS);
    const tuned = { ...DEFAULT_NEIGHBOURHOODS, tuning: { ...DEFAULT_TUNING, kick: 9.5 } };
    expect(valence.views.front(acted({}, { type: "show", front: tuned }), context).display).toEqual(
      tuned,
    );
    for (const junk of [
      { kind: "neighbourhoods" },
      { ...DEFAULT_NEIGHBOURHOODS, tuning: { ...DEFAULT_TUNING, kick: 11 } },
      { ...DEFAULT_NEIGHBOURHOODS, tuning: { ...DEFAULT_TUNING, friction: undefined } },
      { ...DEFAULT_NEIGHBOURHOODS, easing: "cubic" },
    ]) {
      expect(FrontDisplaySchema.safeParse(junk).success).toBe(false);
    }
  });
});

describe("valence's audio", () => {
  it("is off, on the emcee's phone, playing Blade Runner by default", () => {
    const audio = valence.views.emcee(valence.initial, context).audio;
    expect(audio).toMatchObject({ playing: false, on: "emcee", choice: { kind: "blade-runner" } });
  });

  it("reaches the emcee and the front as the emcee sets it, keeping the rest", () => {
    const ambient: AudioSettings = {
      playing: true,
      on: "emcee",
      volume: 0.4,
      choice: defaultChoice("ambient"),
    };
    const state = acted(
      {},
      { type: "show", front: DEFAULT_TRACES },
      { type: "audio", audio: ambient },
    );
    expect(valence.views.emcee(state, context).audio).toEqual(ambient);
    expect(valence.views.emcee(state, context).front).toEqual(DEFAULT_TRACES);
    expect(valence.views.front(state, context).audio).toEqual(ambient);
  });

  it("starts and stops from the front, keeping the emcee's choice, screen and volume", () => {
    const ambient: AudioSettings = {
      ...DEFAULT_AUDIO,
      volume: 0.4,
      choice: defaultChoice("ambient"),
    };
    const toggle = (state: ValenceTypes["state"], playing: boolean) =>
      applyEvent(
        valence,
        state,
        { type: "acted", role: "front", from: "f", action: { type: "playing", playing } },
        context,
      ).state;
    const on = toggle(acted({}, { type: "audio", audio: ambient }), true);
    expect(valence.views.emcee(on, context).audio).toEqual({ ...ambient, playing: true });
    expect(valence.views.front(toggle(on, false), context).audio).toEqual(ambient);
    expect(valence.views.emcee(toggle({}, true), context).audio).toEqual({
      ...DEFAULT_AUDIO,
      playing: true,
    });
    expect(valence.actions.front?.safeParse({ type: "audio", audio: ambient }).success).toBe(false);
  });

  it("changes sound from the front, keeping whether it plays, the screen and the volume", () => {
    const audio: AudioSettings = { ...DEFAULT_AUDIO, playing: true, on: "front", volume: 0.4 };
    const choice = defaultChoice("ambient");
    const state = applyEvent(
      valence,
      acted({}, { type: "audio", audio }),
      { type: "acted", role: "front", from: "f", action: { type: "choice", choice } },
      context,
    ).state;
    expect(valence.views.emcee(state, context).audio).toEqual({ ...audio, choice });
    const junk = { kind: "ambient", options: { preset: "sad-happy" } };
    expect(valence.actions.front?.safeParse({ type: "choice", choice: junk }).success).toBe(false);
  });

  it("takes only a known screen, a volume from 0 to 1, and options of the sound's own kind", () => {
    expect(AudioSettingsSchema.safeParse(DEFAULT_AUDIO).success).toBe(true);
    for (const junk of [
      { ...DEFAULT_AUDIO, on: "participant" },
      { ...DEFAULT_AUDIO, volume: 1.5 },
      { ...DEFAULT_AUDIO, choice: { kind: "ambient", options: { preset: "sad-happy" } } },
      { ...DEFAULT_AUDIO, playing: undefined },
    ]) {
      expect(AudioSettingsSchema.safeParse(junk).success).toBe(false);
      expect(valence.actions.emcee.safeParse({ type: "audio", audio: junk }).success).toBe(false);
    }
  });
});
