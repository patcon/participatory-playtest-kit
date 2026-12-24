import { useEffect, useState } from "react";

/** Whether `value` changed in the last `ms`. */
export function useJustChanged(value: number, ms: number): boolean {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);

  return settled !== value;
}
