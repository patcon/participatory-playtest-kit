import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import markdown from "../../scripts/jungle/CREDITS.md?raw";
import { parseCredits, parseInline } from "./credits.ts";

const CREDITS = parseCredits(markdown);

/** A cell or paragraph of CREDITS.md, its links opening in a new tab. */
function Markdown({ text }: { text: string }) {
  return parseInline(text).map((piece, i) => {
    switch (piece.kind) {
      case "link":
        return (
          <a
            className="underline underline-offset-4 hover:text-foreground"
            href={piece.href}
            key={i}
            rel="noreferrer"
            target="_blank"
          >
            {piece.text}
          </a>
        );
      case "bold":
        return (
          <strong className="font-semibold text-foreground" key={i}>
            {piece.text}
          </strong>
        );
      case "code":
        return (
          <code className="font-mono text-xs" key={i}>
            {piece.text}
          </code>
        );
      default: // text
        return piece.text;
    }
  });
}

/**
 * The jungle's credits, which its CC BY and BY-SA recordings ask for, in the emcee's Meta tool: a
 * line, and a link opening `scripts/jungle/CREDITS.md`. Bundled, so it reads the same in every app
 * showing the emcee.
 */
export function Credits() {
  return (
    <p className="text-xs text-muted-foreground">
      The jungle sound is made from recordings on Wikimedia Commons, under CC0, CC BY and CC BY-SA
      licenses:{" "}
      <Dialog>
        <DialogTrigger className="cursor-pointer underline underline-offset-4 hover:text-foreground">
          credits
        </DialogTrigger>
        <DialogContent className="max-h-[85svh] max-w-[min(calc(100%-2rem),48rem)] grid-rows-[auto_1fr]">
          <DialogHeader>
            <DialogTitle>Jungle sound credits</DialogTitle>
          </DialogHeader>
          <div className="flex min-h-0 flex-col gap-3 overflow-auto text-muted-foreground">
            {CREDITS.paragraphs.map((paragraph) => (
              <p key={paragraph}>
                <Markdown text={paragraph} />
              </p>
            ))}
            <table className="text-left text-xs">
              <thead className="text-foreground">
                <tr>
                  <th className="py-1 pr-3 font-medium">Files</th>
                  <th className="py-1 pr-3 font-medium">Recording</th>
                  <th className="py-1 pr-3 font-medium">By</th>
                  <th className="py-1 font-medium">License</th>
                </tr>
              </thead>
              <tbody>
                {CREDITS.rows.map((row) => (
                  <tr className="border-t align-top" key={row.files}>
                    <td className="py-1 pr-3 whitespace-nowrap">
                      <Markdown text={row.files} />
                    </td>
                    <td className="py-1 pr-3">
                      <Markdown text={row.recording} />
                    </td>
                    <td className="py-1 pr-3">
                      <Markdown text={row.by} />
                    </td>
                    <td className="py-1 whitespace-nowrap">
                      <Markdown text={row.license} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
      .
    </p>
  );
}
