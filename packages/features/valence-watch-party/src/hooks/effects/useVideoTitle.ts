import { useEffect, useState } from "react";
import { z } from "zod";

const OEmbedSchema = z.object({ title: z.string() });

/** The title of YouTube's video `videoId`, or undefined until it's known, and for a video YouTube has none for. */
export function useVideoTitle(videoId: string | undefined): string | undefined {
  const [found, setFound] = useState<{ videoId: string; title: string }>();

  useEffect(() => {
    if (videoId === undefined) {
      return;
    }
    const abort = new AbortController();
    const url = encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`);
    fetch(`https://www.youtube.com/oembed?format=json&url=${url}`, { signal: abort.signal })
      .then((response) => response.json())
      .then((json) => setFound({ videoId, title: OEmbedSchema.parse(json).title }))
      .catch(() => {
        // The title is a nicety: the front goes without.
      });
    return () => abort.abort();
  }, [videoId]);

  return found?.videoId === videoId ? found?.title : undefined;
}
