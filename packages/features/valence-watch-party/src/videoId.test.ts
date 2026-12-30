import { expect, test } from "vite-plus/test";
import { parseVideoId } from "./videoId.ts";

test.each([
  "irc6creOFGs",
  "  irc6creOFGs ",
  "https://www.youtube.com/watch?v=irc6creOFGs",
  "https://youtube.com/watch?list=PL123&v=irc6creOFGs&t=42s",
  "http://m.youtube.com/watch?v=irc6creOFGs",
  "https://music.youtube.com/watch?v=irc6creOFGs",
  "www.youtube.com/watch?v=irc6creOFGs",
  "https://youtu.be/irc6creOFGs?si=abc",
  "youtu.be/irc6creOFGs",
  "https://www.youtube.com/shorts/irc6creOFGs",
  "https://www.youtube.com/live/irc6creOFGs?feature=share",
  "https://www.youtube.com/embed/irc6creOFGs?start=10",
  "https://www.youtube-nocookie.com/embed/irc6creOFGs",
])("reads %s", (link) => {
  expect(parseVideoId(link)).toBe("irc6creOFGs");
});

test.each([
  "",
  "irc6creOFG",
  "irc6creOFGs1",
  "not a link",
  "https://www.youtube.com/",
  "https://www.youtube.com/watch",
  "https://www.youtube.com/watch?v=short",
  "https://www.youtube.com/@channel",
  "https://www.youtube.com/embed/videoseries?list=PL123",
  "https://www.youtube.com/embed/live_stream?channel=UC123",
  "https://vimeo.com/watch?v=irc6creOFGs",
  "https://youtube.com.example.com/watch?v=irc6creOFGs",
  "https://example.com/youtu.be/irc6creOFGs",
  "https://evil-youtube.com/watch?v=irc6creOFGs",
  "javascript:irc6creOFGs",
])("refuses %j", (text) => {
  expect(parseVideoId(text)).toBeNull();
});
