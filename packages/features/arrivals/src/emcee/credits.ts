export interface Credit {
  files: string;
  recording: string;
  by: string;
  license: string;
  sourceName: string;
}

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

export function parseCredits(markdown: string): Credits {
  const blocks = markdown.trim().split(/\n\s*\n/);
  const table = blocks.find((block) => block.startsWith("|")) ?? "";
  const [header = "", , ...lines] = table.split("\n");
  const columns = cells(header);
  const rows = lines.map(cells).map((row) => {
    const column = (name: string) => row[columns.indexOf(name)] ?? "";
    return {
      by: column("By"),
      files: column("Files"),
      license: column("License"),
      recording: column("Recording"),
      sourceName: column("Source name"),
    };
  });
  const paragraphs = blocks
    .filter((block) => !block.startsWith("|") && !block.startsWith("#"))
    .map((block) => block.replaceAll(/\s*\n\s*/g, " "));
  return { paragraphs, rows };
}

export type Inline =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string }
  | { kind: "bold"; text: string }
  | { kind: "code"; text: string };

const INLINE = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`|_([^_]+)_/g;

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
