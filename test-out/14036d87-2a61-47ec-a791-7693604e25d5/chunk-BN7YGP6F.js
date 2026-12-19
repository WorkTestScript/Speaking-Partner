import {
  Pipe,
  __decorate,
  init_core,
  init_tslib_es6
} from "./chunk-Z2GJXDSQ.js";
import {
  __esm
} from "./chunk-3FMBEB3S.js";

// src/app/word-diff.pipe.ts
function wordDiff(original, corrected) {
  const a = tokens(original);
  const b = tokens(corrected);
  const result = { original: [], corrected: [] };
  const append = (parts, text, kind) => {
    if (!text)
      return;
    const last = parts.at(-1);
    if (last?.kind === kind && kind !== "missing")
      last.text += text;
    else
      parts.push({ text, kind });
  };
  const matches = [];
  if (a.length * b.length <= 36e4) {
    const table = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
    for (let i2 = a.length - 1; i2 >= 0; i2--) {
      for (let j2 = b.length - 1; j2 >= 0; j2--) {
        table[i2][j2] = a[i2] === b[j2] ? 1 + table[i2 + 1][j2 + 1] : Math.max(table[i2 + 1][j2], table[i2][j2 + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j])
        matches.push([i++, j++]);
      else if (table[i + 1][j] >= table[i][j + 1])
        i++;
      else
        j++;
    }
  } else {
    let start = 0;
    while (start < a.length && start < b.length && a[start] === b[start]) {
      matches.push([start, start]);
      start++;
    }
    const suffix = [];
    let i = a.length - 1;
    let j = b.length - 1;
    while (i >= start && j >= start && a[i] === b[j])
      suffix.push([i--, j--]);
    matches.push(...suffix.reverse());
  }
  matches.push([a.length, b.length]);
  let ai = 0;
  let bi = 0;
  for (const [i, j] of matches) {
    const removed = a.slice(ai, i).join("");
    const added = b.slice(bi, j).join("");
    append(result.original, removed, removed.trim() ? "changed" : "same");
    if (!removed.trim() && added.trim())
      append(result.original, "\u2227", "missing");
    append(result.corrected, added, added.trim() ? "changed" : "same");
    if (i < a.length) {
      append(result.original, a[i], "same");
      append(result.corrected, b[j], "same");
    }
    ai = i + 1;
    bi = j + 1;
  }
  return result;
}
var tokens, WordDiffPipe;
var init_word_diff_pipe = __esm({
  "src/app/word-diff.pipe.ts"() {
    "use strict";
    init_tslib_es6();
    init_core();
    tokens = (text) => text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*|\s+|[^\s\p{L}\p{N}]/gu) ?? [];
    WordDiffPipe = class WordDiffPipe2 {
      transform(report) {
        return wordDiff(report.original, report.corrected);
      }
    };
    WordDiffPipe = __decorate([
      Pipe({ name: "wordDiff", standalone: true, pure: true })
    ], WordDiffPipe);
  }
});

export {
  wordDiff,
  WordDiffPipe,
  init_word_diff_pipe
};
//# sourceMappingURL=chunk-BN7YGP6F.js.map
