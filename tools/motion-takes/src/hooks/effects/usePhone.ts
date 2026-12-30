import { useEffect, useEffectEvent, useState } from "react";
import { recorder } from "../../recorder.ts";
import { FromPhoneSchema, PHONE_GONE, PHONE_SENT } from "../../take.ts";
import type { Pad } from "../../take.ts";

/**
 * Has a phone's fingers be the recorder's, while there's one, and gives how big its screen is, or null
 * without one. `onPress` is for the button on it, which shows whether it's `recording`, and `onTouch`
 * for a finger about to come down, by the page's clock in ms.
 */
export function usePhone(
  recording: boolean,
  onPress: () => void,
  onTouch: (when: number) => void,
): Pad | null {
  const [pad, setPad] = useState<Pad | null>(null);
  const press = useEffectEvent(onPress);
  const touch = useEffectEvent(onTouch);

  useEffect(() => {
    // Written out, as that's what Vite looks for to give it.
    const hot = import.meta.hot;
    const onSent = (json: unknown) => {
      const sent = FromPhoneSchema.parse(json);
      if ("press" in sent) {
        press();
        return;
      }
      setPad((was) =>
        was?.width === sent.pad.width && was.height === sent.pad.height ? was : sent.pad,
      );
      // They're by this computer's clock, and the page has its own.
      const ahead = performance.now() - Date.now();
      for (const { when, id, at } of sent.touches) {
        if (at && !recorder.isDown(id)) {
          touch(when + ahead);
        }
        recorder.touch(id, at, when + ahead);
      }
    };
    const onGone = () => {
      recorder.clear();
      setPad(null);
    };
    hot?.on(PHONE_SENT, onSent);
    hot?.on(PHONE_GONE, onGone);
    return () => {
      hot?.off(PHONE_SENT, onSent);
      hot?.off(PHONE_GONE, onGone);
    };
  }, []);

  useEffect(() => {
    void fetch("/api/recording", { method: "PUT", body: JSON.stringify(recording) });
  }, [recording]);

  return pad;
}
