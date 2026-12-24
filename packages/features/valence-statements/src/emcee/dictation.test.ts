import { describe, expect, it, vi } from "vite-plus/test";
import { createDictation } from "./dictation.ts";
import type { Recogniser } from "./dictation.ts";

/** A recogniser that ends once stopped, having heard `says`; as a browser's, it can't start twice. */
class FakeRecogniser implements Recogniser {
  lang = "";
  onresult: Recogniser["onresult"] = null;
  onerror: Recogniser["onerror"] = null;
  onend: Recogniser["onend"] = null;
  says = "";
  #on = false;

  start() {
    if (this.#on) {
      throw new Error("already started");
    }
    this.#on = true;
  }

  stop() {
    if (this.says !== "") {
      this.onresult?.({ results: [[{ transcript: this.says }]] });
    }
    this.#on = false;
    this.onend?.();
  }

  abort() {
    this.#on = false;
  }
}

const yes = () => Promise.resolve(true);
const no = () => Promise.resolve(false);
const allow = () => Promise.resolve();
const refuse = () => Promise.reject(new Error("refused"));

describe("dictation", () => {
  it("asks for the mic once, then hands over what each hold heard", async () => {
    const recogniser = new FakeRecogniser();
    const dictation = createDictation({ recogniser, granted: no, request: allow });
    const heard: Array<string> = [];
    dictation.open((text) => heard.push(text));
    dictation.start();
    expect(dictation.getSnapshot()).toBe("idle");
    await dictation.enable();
    for (const says of [" One ", "", "Two"]) {
      recogniser.says = says;
      dictation.start();
      expect(dictation.getSnapshot()).toBe("recording");
      dictation.stop();
      expect(dictation.getSnapshot()).toBe("ready");
    }
    expect(heard).toEqual(["One", "Two"]);
  });

  it("is ready at once on a page that may already use the mic", async () => {
    const dictation = createDictation({
      recogniser: new FakeRecogniser(),
      granted: yes,
      request: refuse,
    });
    dictation.open(() => {});
    await vi.waitFor(() => expect(dictation.getSnapshot()).toBe("ready"));
  });

  it("says when the mic is refused, and can ask again", async () => {
    const recogniser = new FakeRecogniser();
    const request = vi.fn<() => Promise<void>>(refuse);
    const dictation = createDictation({ recogniser, granted: no, request });
    await dictation.enable();
    expect(dictation.getSnapshot()).toBe("refused");
    request.mockImplementation(allow);
    await dictation.enable();
    expect(dictation.getSnapshot()).toBe("ready");
    dictation.start();
    recogniser.onerror?.({ error: "not-allowed" });
    recogniser.stop();
    expect(dictation.getSnapshot()).toBe("refused");
  });

  it("goes back to ready when it heard nothing", async () => {
    const recogniser = new FakeRecogniser();
    const dictation = createDictation({ recogniser, granted: no, request: allow });
    await dictation.enable();
    dictation.start();
    recogniser.onerror?.({ error: "no-speech" });
    recogniser.onend?.();
    expect(dictation.getSnapshot()).toBe("ready");
  });

  it("is finishing from when it's let go until its words come", async () => {
    const recogniser = new FakeRecogniser();
    const dictation = createDictation({ recogniser, granted: no, request: allow });
    const heard: Array<string> = [];
    dictation.open((text) => heard.push(text));
    await dictation.enable();
    dictation.start();
    recogniser.stop = () => {};
    dictation.stop();
    expect(dictation.getSnapshot()).toBe("finishing");
    dictation.start();
    expect(dictation.getSnapshot()).toBe("finishing");
    recogniser.onresult?.({ results: [[{ transcript: "One" }]] });
    recogniser.onend?.();
    expect(dictation.getSnapshot()).toBe("ready");
    expect(heard).toEqual(["One"]);
  });

  it("is unsupported without a recogniser", () => {
    const dictation = createDictation({ recogniser: null, granted: yes, request: allow });
    dictation.start();
    expect(dictation.getSnapshot()).toBe("unsupported");
  });
});
