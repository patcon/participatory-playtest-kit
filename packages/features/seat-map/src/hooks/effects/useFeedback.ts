import { useEffect, useState } from "react";
import type { Entry } from "../../feature.ts";

const FEEDBACK_MS = 2000;

/** The last entry's outcome, for a while after it's made. */
export function useFeedback(last: Entry | undefined): Entry | undefined {
  const [faded, setFaded] = useState<number>();
  useEffect(() => {
    if (last === undefined) {
      return;
    }
    const timer = setTimeout(() => setFaded(last.n), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [last]);
  return last && last.n !== faded ? last : undefined;
}
