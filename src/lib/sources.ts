import type { Source, StudySet } from "./types";

type Notes = Pick<StudySet, "sourceText" | "pageStarts">;

/** Letters and digits only, plus where each one sat in the original text. */
function squash(text: string) {
  let letters = "";
  const positions: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i].toLowerCase();
    if (/[\p{L}\p{N}]/u.test(c)) {
      letters += c[0];
      positions.push(i);
    }
  }
  return { letters, positions };
}

const words = (line: string) => line.trim().split(/\s+/).length;

function isHeading(line: string, next: string | undefined) {
  const text = line.trim();
  if (!next || text.length > 70 || (text.match(/\p{L}/gu)?.length ?? 0) < 3) return false;
  if (/^#{1,6}\s/.test(text) || /^(chapter|section|lecture|unit|part)\s+\d/i.test(text)) return true;
  // Short line, starts like a title, doesn't end like a sentence, and a new sentence follows.
  return (
    words(text) <= 9 &&
    /^(\d+(\.\d+)*[.)]?\s+)?\p{Lu}/u.test(text) &&
    !/[.,;:?!]$/.test(text) &&
    /^[\p{Lu}\d]/u.test(next.trim())
  );
}

function sectionAt(text: string, position: number): string | null {
  let section: string | null = null;
  let start = 0;
  const lines = text.split("\n");
  for (const [i, line] of lines.entries()) {
    if (start > position) break;
    const next = lines.slice(i + 1, i + 4).find((l) => l.trim());
    if (isHeading(line, next)) section = line.trim().replace(/^#+\s*|^\d+(\.\d+)*[.)]?\s+/g, "");
    start += line.length + 1;
  }
  return section;
}

/** Finds a quote in the notes, or returns null if the notes never say it. */
export function locate(quote: string, notes: Notes): Source | null {
  const wanted = squash(quote).letters;
  if (wanted.length < 12) return null;
  const { letters, positions } = squash(notes.sourceText);
  const found = letters.indexOf(wanted);
  if (found === -1) return null;
  const position = positions[found];
  return {
    quote: quote.trim(),
    page: notes.pageStarts ? notes.pageStarts.findLastIndex((start) => start <= position) + 1 : null,
    section: sectionAt(notes.sourceText, position),
  };
}
