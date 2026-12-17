import { useState } from "react";
import { announce } from "@ui-sdk/core";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/shadcn/button";

/** An icon button copying `url`; once it's copied, a check, named "Copied" and announced to screen readers. */
export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const label = copied ? "Copied" : "Copy link";
  return (
    <Button
      aria-label={label}
      onClick={() =>
        void navigator.clipboard.writeText(url).then(
          () => {
            setCopied(true);
            announce("Copied");
          },
          () => setCopied(false),
        )
      }
      size="icon-sm"
      title={label}
      variant="ghost"
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  );
}
