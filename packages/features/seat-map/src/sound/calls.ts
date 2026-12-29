import blackbird1 from "./recordings/blackbird-1.mp3?url";
import blackbird2 from "./recordings/blackbird-2.mp3?url";
import blackbird3 from "./recordings/blackbird-3.mp3?url";
import cardinal1 from "./recordings/cardinal-1.mp3?url";
import cardinal2 from "./recordings/cardinal-2.mp3?url";
import chickadee1 from "./recordings/chickadee-1.mp3?url";
import chickadee2 from "./recordings/chickadee-2.mp3?url";
import chickadee3 from "./recordings/chickadee-3.mp3?url";
import cricket1 from "./recordings/cricket-1.mp3?url";
import cricket2 from "./recordings/cricket-2.mp3?url";
import cricket3 from "./recordings/cricket-3.mp3?url";
import cricket4 from "./recordings/cricket-4.mp3?url";
import { between, pick, strikeGain } from "./score.ts";
import type { Pace } from "./score.ts";
import { struck } from "./struck.ts";
import type { MakeVoice } from "./voice.ts";

const loaded = new Map<string, Promise<AudioBuffer>>();

/** The decoded file at `url`, fetched once per page. */
function load(context: AudioContext, url: string): Promise<AudioBuffer> {
  const known = loaded.get(url);
  if (known) {
    return known;
  }
  const loading = fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`${url}: HTTP ${response.status}`);
      }
      return response.arrayBuffer();
    })
    .then((data) => context.decodeAudioData(data));
  loaded.set(url, loading);
  loading.catch(() => loaded.delete(url));
  return loading;
}

/** Single recorded calls: each phone is one of the `animals`, a little higher or lower than another's. */
const calling =
  (animals: ReadonlyArray<ReadonlyArray<string>>, pace: Pace, gain: number): MakeVoice =>
  (context, out) => {
    const playbackRate = between(0.93, 1.07);
    let calls: ReadonlyArray<AudioBuffer> = [];
    Promise.all(pick(animals).map((url) => load(context, url))).then(
      (buffers) => {
        calls = buffers;
      },
      (error: unknown) => console.error("A call couldn't be loaded", error),
    );
    return struck(pace, (level) => {
      if (calls.length === 0) {
        return 0;
      }
      const source = new AudioBufferSourceNode(context, { buffer: pick(calls), playbackRate });
      const loudness = new GainNode(context, { gain: gain * strikeGain(level) });
      source.connect(loudness).connect(out);
      source.addEventListener("ended", () => loudness.disconnect());
      source.start();
      return (source.buffer?.duration ?? 0) / playbackRate;
    });
  };

export const birds = calling(
  [
    [blackbird1, blackbird2, blackbird3],
    [cardinal1, cardinal2],
    [chickadee1, chickadee2, chickadee3],
  ],
  { edge: 1.4, centre: 0.4 },
  1.5,
);

export const crickets = calling(
  [[cricket1, cricket2, cricket3, cricket4]],
  { edge: 0.6, centre: 0.2 },
  1.2,
);
