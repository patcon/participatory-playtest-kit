import { useState } from "react";
import { DEFAULT_PICTURES, picturePath } from "../pictures.ts";
import type { PictureId } from "../pictures.ts";

function Tile({
  src,
  name,
  showing,
  disabled,
  onPick,
}: {
  src: string;
  name: string;
  showing: boolean;
  disabled: boolean;
  onPick: () => void;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      aria-pressed={showing}
      className="flex w-full flex-col overflow-hidden rounded-lg border bg-background text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-50 aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary"
      disabled={disabled}
      onClick={onPick}
      type="button"
    >
      <span className="relative grid aspect-4/3 w-full place-items-center bg-muted">
        {failed ? (
          <span className="p-2 text-xs text-muted-foreground">Couldn’t be loaded</span>
        ) : (
          <img
            alt=""
            className="absolute inset-0 size-full object-contain"
            loading="lazy"
            onError={() => setFailed(true)}
            src={src}
          />
        )}
      </span>
      <span className="w-full truncate px-2 py-1.5">{name}</span>
    </button>
  );
}

/** The pictures to show: the defaults, then the emcee's own, the one showing pressed. */
export function PictureGrid({
  uuid,
  picture,
  added,
  disabled,
  onPick,
}: {
  uuid: string;
  /** The one showing. */
  picture: PictureId;
  added: ReadonlyArray<PictureId>;
  disabled: boolean;
  onPick: (picture: PictureId) => void;
}) {
  const pictures = [...DEFAULT_PICTURES, ...added.map((id, i) => ({ id, name: `Added ${i + 1}` }))];
  return (
    <ul aria-label="Pictures" className="grid grid-cols-2 gap-3 p-1">
      {pictures.map(({ id, name }) => (
        <li key={id}>
          <Tile
            disabled={disabled}
            name={name}
            onPick={() => onPick(id)}
            showing={id === picture}
            src={picturePath(uuid, id)}
          />
        </li>
      ))}
    </ul>
  );
}
