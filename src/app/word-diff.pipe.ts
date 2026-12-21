import { Pipe, PipeTransform } from '@angular/core';
import { Report } from './models';

export interface DiffPart {
  text: string;
  kind: 'same' | 'changed' | 'missing';
}
export interface WordDiff {
  original: DiffPart[];
  corrected: DiffPart[];
}

const tokens = (text: string) =>
  text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*|\s+|[^\s\p{L}\p{N}]/gu) ?? [];

// Prefer matching words over spaces when several alignments are possible.
const matchWeight = (token: string) => /^\s+$/u.test(token) ? 1 : /[\p{L}\p{N}]/u.test(token) ? 8 : 2;

export function wordDiff(original: string, corrected: string): WordDiff {
  const a = tokens(original);
  const b = tokens(corrected);
  const result: WordDiff = { original: [], corrected: [] };
  const append = (parts: DiffPart[], text: string, kind: DiffPart['kind']) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.kind === kind && kind !== 'missing') last.text += text;
    else parts.push({ text, kind });
  };
  const matches: [number, number][] = [];
  // Bound memory use for unusually long messages.
  if (a.length * b.length <= 360000) {
    const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        table[i][j] = Math.max(table[i + 1][j], table[i][j + 1],
          a[i] === b[j] ? matchWeight(a[i]) + table[i + 1][j + 1] : 0);
      }
    }
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j] && table[i][j] === matchWeight(a[i]) + table[i + 1][j + 1]) matches.push([i++, j++]);
      else if (table[i + 1][j] >= table[i][j + 1]) i++;
      else j++;
    }
  } else {
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) {
      matches.push([start, start]);
      start++;
    }
    const suffix: [number, number][] = [];
    let i = a.length - 1;
    let j = b.length - 1;
    while (i >= start && j >= start && a[i] === b[j]) suffix.push([i--, j--]);
    matches.push(...suffix.reverse());
  }
  matches.push([a.length, b.length]);
  let ai = 0;
  let bi = 0;
  for (const [i, j] of matches) {
    const removed = a.slice(ai, i).join('');
    const added = b.slice(bi, j).join('');
    append(result.original, removed, removed.trim() ? 'changed' : 'same');
    if (!removed.trim() && added.trim()) append(result.original, '∧', 'missing');
    append(result.corrected, added, added.trim() ? 'changed' : 'same');
    if (i < a.length) {
      append(result.original, a[i], 'same');
      append(result.corrected, b[j], 'same');
    }
    ai = i + 1;
    bi = j + 1;
  }
  return result;
}

@Pipe({ name: 'wordDiff', standalone: true, pure: true })
export class WordDiffPipe implements PipeTransform {
  transform(report: Report): WordDiff {
    return wordDiff(report.original, report.corrected);
  }
}
