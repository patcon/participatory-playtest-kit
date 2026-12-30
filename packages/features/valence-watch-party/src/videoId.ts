/** What a YouTube video's id looks like. */
export const VIDEO_ID = /^[\w-]{11}$/;

const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/** The paths that a video's id follows. */
const BEFORE_ID = new Set(["shorts", "embed", "live"]);

/** What `/embed/` takes in a video's place, as long as an id: a playlist, and a channel's live stream. */
const NOT_IDS = new Set(["videoseries", "live_stream"]);

function idIn({ hostname, pathname, searchParams }: URL): string | null | undefined {
  const [first, second] = pathname.split("/").filter(Boolean);
  if (hostname === "youtu.be") {
    return first;
  }
  if (!HOSTS.has(hostname)) {
    return null;
  }
  if (first === "watch") {
    return searchParams.get("v");
  }
  return BEFORE_ID.has(first) && !NOT_IDS.has(second) ? second : null;
}

/** The id of the video that `text` links to on YouTube, or is itself; null for anything else. */
export function parseVideoId(text: string): string | null {
  const link = text.trim();
  if (VIDEO_ID.test(link)) {
    return link;
  }
  const url = URL.parse(/^https?:\/\//i.test(link) ? link : `https://${link}`);
  const id = url && idIn(url);
  return id && VIDEO_ID.test(id) ? id : null;
}
