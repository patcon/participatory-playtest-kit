let context: AudioContext | null = null;

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Call it from a tap: iOS and Chrome only let audio start from a user gesture, after which the
 * context can play whenever. Playing a silent sample in the same tap is what unlocks older iOS.
 */
export function unlockAudio(): void {
  if (typeof AudioContext === "undefined") {
    return;
  }
  if (!context) {
    context = new AudioContext();
    context.addEventListener("statechange", notify);
    notify();
  }
  void context.resume();
  const silence = context.createBufferSource();
  silence.buffer = context.createBuffer(1, 1, context.sampleRate);
  silence.connect(context.destination);
  silence.start();
}

export function unlockedAudio(): AudioContext | null {
  return context;
}

/**
 * Calls `listener` whenever `unlockAudio` makes the context, or the context starts or stops running.
 * Returns how to stop.
 */
export function onAudioChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
