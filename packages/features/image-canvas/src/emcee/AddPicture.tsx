import { useId, useRef, useState } from "react";
import { Button } from "@workspace/ui/components/shadcn/button";
import { Field, FieldLabel } from "@workspace/ui/components/shadcn/field";
import { Input } from "@workspace/ui/components/shadcn/input";

/** Adds a picture: an image pasted in the field goes at once, a link once Add is pressed, or a file is chosen. */
export function AddPicture({
  disabled,
  onAdd,
}: {
  disabled: boolean;
  /** Rejects in words for the emcee. */
  onAdd: (picture: Blob | string) => Promise<void>;
}) {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const off = disabled || adding;

  const add = async (picture: Blob | string) => {
    if (off) {
      return;
    }
    setAdding(true);
    setProblem(null);
    await onAdd(picture).then(
      () => setDraft(""),
      (error: unknown) => setProblem(error instanceof Error ? error.message : String(error)),
    );
    setAdding(false);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void add(draft);
      }}
    >
      <Field>
        <FieldLabel htmlFor={id}>Add a picture</FieldLabel>
        <div className="flex items-center gap-2">
          <Input
            autoComplete="off"
            id={id}
            inputMode="url"
            onChange={(event) => setDraft(event.target.value)}
            onPaste={(event) => {
              const [image] = event.clipboardData.files;
              if (image) {
                event.preventDefault();
                void add(image);
              }
            }}
            placeholder="Paste an image or https:// link"
            value={draft}
          />
          <Button disabled={off || draft.trim() === ""} type="submit" variant="outline">
            Add
          </Button>
        </div>
        <Button
          disabled={off}
          onClick={() => file.current?.click()}
          type="button"
          variant="outline"
        >
          Choose file
        </Button>
        {/* These types only, so an iPhone hands over a JPEG rather than its own HEIC. */}
        <input
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={({ currentTarget }) => {
            const [image] = currentTarget.files ?? [];
            // So choosing the same file again is a change too.
            currentTarget.value = "";
            if (image) {
              void add(image);
            }
          }}
          ref={file}
          type="file"
        />
        {adding && (
          <p className="text-sm text-muted-foreground" role="status">
            Adding…
          </p>
        )}
        {problem !== null && (
          <p className="text-sm text-destructive" role="alert">
            {problem}
          </p>
        )}
      </Field>
    </form>
  );
}
