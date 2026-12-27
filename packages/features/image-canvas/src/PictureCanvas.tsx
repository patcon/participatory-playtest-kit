import { useState } from "react";
import type { StreamStore } from "@workspace/room/client";
import { TouchCanvas } from "@workspace/touch-canvas/react";
import { Spinner } from "@workspace/ui/components/shadcn/spinner";
import type { ScreenView, Touch } from "./feature.ts";
import { defaultPicture, picturePath } from "./pictures.ts";
import type { TouchStreams } from "./report.ts";

/** The picture with everyone's cursors on it. The canvas takes its shape, so a place is on the same part of it on every screen. */
export function PictureCanvas({
  uuid,
  streams,
  view: { picture, cursors },
  me,
  onTouch,
}: {
  uuid: string;
  /** Whose cursors to show; none without. */
  streams: StreamStore<TouchStreams> | undefined;
  view: ScreenView;
  me?: string;
  onTouch?: (touch: Touch) => void;
}) {
  const src = picturePath(uuid, picture);
  /** How the last picture to load or fail came out: its width over its height, or null if it failed. */
  const [settled, setSettled] = useState<{ src: string; ratio: number | null } | null>(null);
  const ratio = settled?.src === src ? settled.ratio : undefined;
  return (
    <TouchCanvas
      cursors={cursors}
      me={me}
      onTouch={onTouch}
      ratio={ratio ?? null}
      streams={streams}
    >
      {ratio === undefined && <Spinner className="absolute inset-0 m-auto size-6" />}
      {ratio === null ? (
        <p
          className="absolute inset-0 grid place-items-center p-6 text-center text-base text-muted-foreground"
          role="alert"
        >
          This picture couldn’t be loaded.
        </p>
      ) : (
        <img
          alt={defaultPicture(picture)?.name ?? "The emcee’s picture"}
          className="absolute inset-0 size-full object-contain"
          draggable={false}
          key={src}
          onError={() => setSettled({ src, ratio: null })}
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
            setSettled({ src, ratio: naturalWidth / naturalHeight })
          }
          src={src}
        />
      )}
    </TouchCanvas>
  );
}
