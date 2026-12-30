import { useState } from "react";
import { CircleIcon, SquareIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { SwitchField } from "@workspace/ui/components/switch-field";
import { z } from "zod";
import type { Replay } from "./hooks/effects/useDrawing.ts";
import { usePhone } from "./hooks/effects/usePhone.ts";
import { useStored } from "./hooks/effects/useStored.ts";
import { PhoneButton } from "./PhoneButton.tsx";
import { recorder } from "./recorder.ts";
import { keyOf, MarksSchema, TakeSchema } from "./take.ts";
import type { Marks, Pad, Take } from "./take.ts";
import { Takes } from "./Takes.tsx";
import { TouchPad } from "./TouchPad.tsx";
import { video } from "./video.ts";
import { VideoField } from "./VideoField.tsx";
import { VideoPane } from "./VideoPane.tsx";

/** The pad for a pointer: as big as a phone. */
const MOUSE_PAD: Pad = { width: 390, height: 780 };
const TakesSchema = z.array(TakeSchema);
const NO_TAKES: Array<Take> = [];
const NO_MARKS: Marks = {};

export function App() {
  // In the address, so that it's kept, and a link can have it.
  const [videoId, setVideoId] = useState(() => new URLSearchParams(location.search).get("v"));
  const [takes, setTakes] = useStored("/api/takes", TakesSchema, NO_TAKES);
  const [marks, setMarks] = useStored("/api/marks", MarksSchema, NO_MARKS);
  const [recording, setRecording] = useState(false);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [hover, setHover] = useState(false);
  const [touchStarts, setTouchStarts] = useState(true);
  const [problem, setProblem] = useState<string>();

  /** Has the dev server do as the page has, or says that it didn't. */
  const send = async (path: string, method: "PUT" | "DELETE", body?: unknown) => {
    const response = await fetch(path, { method, body: JSON.stringify(body) });
    setProblem(response.ok ? undefined : `That wasn’t kept: ${await response.text()}`);
  };
  const store = (take: Take) => send(`/api/takes/${keyOf(take)}`, "PUT", take);

  const openVideo = (next: string | null) => {
    setVideoId(next);
    setReplay(null);
    history.replaceState(null, "", next ? `?v=${next}` : location.pathname);
  };

  const phone = usePhone(recording, () => (recording ? stop() : start()), onTouch);

  function onTouch(when: number) {
    // Two fingers can come down before it's drawn again.
    if (touchStarts && !recorder.isRecording()) {
      start(when);
    }
  }

  function start(since = performance.now()) {
    setReplay(null);
    recorder.start(since);
    video.play();
    setRecording(true);
  }

  function stop() {
    const done = recorder.stop();
    video.pause();
    setRecording(false);
    const take: Take = {
      name: `Take ${takes.length + 1}`,
      made: new Date().toISOString(),
      source: phone ? "phone" : "mouse",
      pad: phone ?? MOUSE_PAD,
      ...(videoId && { videoId }),
      ...done,
    };
    setTakes([...takes, take]);
    void store(take);
  }

  const showAgain = (take: Take) => {
    // Its own video has to be open for it to be shown with.
    const from = take.videoId === videoId ? take.touches[0] : undefined;
    setReplay({ take, since: null });
    video.playFrom(from?.video === undefined ? undefined : from.video - from.at, () =>
      setReplay({ take, since: performance.now() }),
    );
  };

  const pad = replay?.take.pad ?? phone ?? MOUSE_PAD;

  return (
    <main className="flex min-h-svh flex-col gap-4 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <VideoField onChange={openVideo} videoId={videoId} />
        <PhoneButton linked={phone !== null} onFailed={setProblem} />
      </header>
      {problem && (
        <p className="text-sm text-destructive" role="alert">
          {problem}
        </p>
      )}
      <div className="flex flex-1 flex-wrap items-start gap-6">
        {videoId && (
          <VideoPane
            key={videoId}
            marks={marks[videoId] ?? []}
            onMarks={(next) => {
              const all = { ...marks, [videoId]: next };
              setMarks(all);
              void send("/api/marks", "PUT", all);
            }}
            videoId={videoId}
          />
        )}
        <div
          className={videoId ? "flex flex-col gap-3" : "flex flex-1 flex-col items-center gap-3"}
        >
          <div className="h-[70svh]">
            <TouchPad
              hover={hover}
              onTouch={onTouch}
              onOver={() => {
                video.pause();
                setReplay(null);
              }}
              pad={pad}
              phone={phone !== null}
              replay={replay}
            />
          </div>
          <div className="flex items-center gap-4">
            <Button
              className="w-28"
              onClick={() => (recording ? stop() : start())}
              type="button"
              variant={recording ? "destructive" : "default"}
            >
              {recording ? <SquareIcon /> : <CircleIcon />} {recording ? "Stop" : "Record"}
            </Button>
            <SwitchField
              checked={touchStarts}
              label="Touch starts recording"
              onChange={setTouchStarts}
            />
            {!phone && (
              <SwitchField checked={hover} label="Touch without pressing" onChange={setHover} />
            )}
          </div>
        </div>
        <aside className="w-64">
          <Takes
            onDelete={(take) => {
              setTakes(takes.filter((one) => one !== take));
              void send(`/api/takes/${keyOf(take)}`, "DELETE");
            }}
            onName={(take, name) => {
              const named = { ...take, name };
              setTakes(takes.map((one) => (one === take ? named : one)));
              void store(named);
            }}
            onReplay={showAgain}
            takes={takes}
          />
        </aside>
      </div>
    </main>
  );
}
