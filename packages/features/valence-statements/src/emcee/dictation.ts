/**
 * Where dictation is: this browser has none; the mic not asked for yet; asking; ready to hold;
 * listening; let go, with its words still to come; or the mic refused (or missing), to ask again.
 */
export type DictationState =
  | "unsupported"
  | "idle"
  | "requesting"
  | "ready"
  | "recording"
  | "finishing"
  | "refused";

/** The part of the browser's `SpeechRecognition` dictation uses, which TypeScript's DOM types leave out. */
export interface Recogniser {
  lang: string;
  /** Each result's alternatives, the likeliest first. */
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => Recogniser;
    webkitSpeechRecognition?: new () => Recogniser;
  }
}

/** What dictation needs of the browser. */
export interface Mic {
  /** Null in a browser without speech recognition. */
  recogniser: Recogniser | null;
  /** Whether the page may already use the mic, without asking. */
  granted: () => Promise<boolean>;
  /** Asks for the mic; rejects when it's refused or there's none. */
  request: () => Promise<void>;
}

/** This browser's mic. Asking for it stops its tracks at once: only the recogniser listens. */
export function browserMic(): Mic {
  const Recogniser = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  return {
    recogniser: Recogniser ? new Recogniser() : null,
    granted: async () => {
      const permission = await navigator.permissions.query({ name: "microphone" });
      return permission.state === "granted";
    },
    request: async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      for (const track of stream.getTracks()) {
        track.stop();
      }
    },
  };
}

/** Errors that mean the page can't listen, rather than that it heard nothing this time. */
const REFUSALS = new Set(["not-allowed", "service-not-allowed", "audio-capture"]);

/**
 * Speech to text while a button is held, as a store React can read: `start` as it's pressed, `stop`
 * as it's let go, and what was heard goes to the `onText` of `open`. One recogniser serves every
 * press. The browser may stop listening by itself after a pause; what it heard until then counts.
 */
export function createDictation({ recogniser, granted, request }: Mic) {
  let state: DictationState = recogniser ? "idle" : "unsupported";
  let heard = "";
  let onText: ((text: string) => void) | undefined;
  const listeners = new Set<() => void>();
  const set = (next: DictationState) => {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  };
  if (recogniser) {
    recogniser.lang = navigator.language;
    recogniser.onresult = ({ results }) => {
      heard = Array.from(results, (result) => result[0]?.transcript ?? "").join(" ");
    };
    recogniser.onerror = ({ error }) => {
      if (REFUSALS.has(error)) {
        set("refused");
      }
    };
    recogniser.onend = () => {
      const text = heard.trim();
      heard = "";
      if (state === "recording" || state === "finishing") {
        set("ready");
      }
      if (text !== "") {
        onText?.(text);
      }
    };
  }
  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
    /** Hands what's heard to `listener` until the returned close. Skips asking for a mic the page already has. */
    open: (listener: (text: string) => void) => {
      onText = listener;
      if (state === "idle") {
        // Some browsers can't say; then the button asks.
        granted().then(
          (yes) => yes && state === "idle" && set("ready"),
          () => {},
        );
      }
      return () => {
        onText = undefined;
        recogniser?.abort();
      };
    },
    /** Asks for the mic, at first or after it was refused. */
    enable: async () => {
      set("requesting");
      try {
        await request();
        set("ready");
      } catch {
        set("refused");
      }
    },
    start: () => {
      if (state !== "ready") {
        return;
      }
      try {
        recogniser?.start();
        set("recording");
      } catch {
        // Still finishing the last press: this one does nothing.
      }
    },
    stop: () => {
      if (state === "recording") {
        set("finishing");
        recogniser?.stop();
      }
    },
  };
}
