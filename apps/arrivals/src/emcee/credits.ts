/** One recording the jungle plays, as CREDITS.md's table lists it. Each cell is inline markdown. */
export interface Credit {
  files: string;
  recording: string;
  by: string;
  license: string;
}

/** CREDITS.md in two parts: its paragraphs, each one line, and its table's rows. */
export interface Credits {
  paragraphs: Array<string>;
  rows: Array<Credit>;
}

function cells(line: string): Array<string> {
  return line
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(" | ")
    .map((cell) => cell.trim());
}

/**
 * Reads CREDITS.md as it's written: a heading, paragraphs wrapped across lines, then one table whose
 * columns are Files, Recording, By, License and Source name. The heading and the source names are
 * for whoever rebuilds the files, so they're left out.
 */
export function parseCredits(markdown: string): Credits {
  const blocks = markdown.trim().split(/\n\s*\n/);
  const table = blocks.find((block) => block.startsWith("|")) ?? "";
  const rows = table
    .split("\n")
    .slice(2) // the header and its rule
    .map(cells)
    .map(([files = "", recording = "", by = "", license = ""]) => ({
      files,
      recording,
      by,
      license,
    }));
  const paragraphs = blocks
    .filter((block) => !block.startsWith("|") && !block.startsWith("#"))
    .map((block) => block.replaceAll(/\s*\n\s*/g, " "));
  return { paragraphs, rows };
}

/** A piece of inline markdown: plain text, a link, bold, or code. */
export type Inline =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string }
  | { kind: "bold"; text: string }
  | { kind: "code"; text: string };

const INLINE = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|_([^_]+)_/g;

/** Splits the inline markdown CREDITS.md uses (links, bold, code, emphasis read as plain) into pieces. */
export function parseInline(markdown: string): Array<Inline> {
  const pieces: Array<Inline> = [];
  let at = 0;
  for (const match of markdown.matchAll(INLINE)) {
    if (match.index > at) {
      pieces.push({ kind: "text", text: markdown.slice(at, match.index) });
    }
    const [, linkText, href, bold, code, emphasis] = match;
    if (linkText !== undefined && href !== undefined) {
      pieces.push({ kind: "link", text: linkText, href });
    } else if (bold !== undefined) {
      pieces.push({ kind: "bold", text: bold });
    } else if (code !== undefined) {
      pieces.push({ kind: "code", text: code });
    } else {
      pieces.push({ kind: "text", text: emphasis ?? "" });
    }
    at = match.index + match[0].length;
  }
  if (at < markdown.length) {
    pieces.push({ kind: "text", text: markdown.slice(at) });
  }
  return pieces;
}
