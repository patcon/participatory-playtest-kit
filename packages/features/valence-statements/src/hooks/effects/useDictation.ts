import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { browserMic, createDictation } from "../../emcee/dictation.ts";

/** This browser's dictation for a button to hold, handing what it hears to `onText` while mounted. */
export function useDictation(onText: (text: string) => void) {
  const [dictation] = useState(() => createDictation(browserMic()));
  const state = useSyncExternalStore(dictation.subscribe, dictation.getSnapshot);
  const hear = useEffectEvent(onText);

  useEffect(() => dictation.open((text) => hear(text)), [dictation]);

  return { state, enable: dictation.enable, start: dictation.start, stop: dictation.stop };
}
