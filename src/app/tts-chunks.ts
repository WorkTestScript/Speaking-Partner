// Keep the first audio segment short and split long sentences at word boundaries.
export function splitKokoroText(text: string, limit = 200): string[] {
  const sentences = text.trim().match(/[^.!?]+(?:[.!?]+["”’']*|$)|[.!?]+/g) ?? [];
  const chunks: string[] = [];
  for (const sentence of sentences) {
    let rest = sentence.trim();
    while (rest.length > limit) {
      const head = rest.slice(0, limit + 1);
      const clause = Math.max(head.lastIndexOf(', '), head.lastIndexOf(': '), head.lastIndexOf('; '));
      const space = head.lastIndexOf(' ');
      const cut = clause > limit / 2 ? clause + 1 : space > 0 ? space : limit;
      chunks.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) chunks.push(rest);
  }
  const wordCount = (value: string) => (value.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? []).length;
  const merged: string[] = [];
  let pending = '';
  for (const chunk of chunks) {
    const combined = [pending, chunk].filter(Boolean).join(' ');
    if (wordCount(combined) < 4) {
      pending = combined;
    } else {
      merged.push(combined);
      pending = '';
    }
  }
  if (pending) {
    if (merged.length) merged[merged.length - 1] += ' ' + pending;
    else merged.push(pending);
  }
  return merged;
}
