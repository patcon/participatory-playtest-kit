import { useEffect, useState } from "react";
import type { z } from "zod";

/** What the dev server has at `path`, once it's come, and what changes it here. */
export function useStored<T>(path: string, schema: z.ZodType<T>, empty: T) {
  const [value, setValue] = useState(empty);
  useEffect(() => {
    const abort = new AbortController();
    fetch(path, { signal: abort.signal })
      .then((response) => response.json())
      .then((json) => setValue(schema.parse(json)))
      .catch((error: unknown) => {
        if (!abort.signal.aborted) {
          console.error(error);
        }
      });
    return () => abort.abort();
  }, [path, schema]);
  return [value, setValue] as const;
}
