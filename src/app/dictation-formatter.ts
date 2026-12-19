const commands: Record<string, string> = {
  period: '.', 'full stop': '.', 'question mark': '?', comma: ',',
  'exclamation mark': '!', 'exclamation point': '!', 'acclamation mark': '!',
  'aclamation mark': '!', colon: ':', colen: ':', semicolon: ';',
  semicolen: ';', 'semi colon': ';',
  apostrophe: "'", hyphen: '-', dash: '—', 'em dash': '—',
  slash: '/', 'forward slash': '/',
  ellipsis: '…', 'three dots': '…',
  'open parenthesis': '(', 'close parenthesis': ')',
  'open bracket': '[', 'close bracket': ']',
  'open quote': '“', 'close quote': '”', 'quotation mark': '"',
};
export const DICTATION_HELP = [
  ['.', 'period'], ['?', 'question mark'], [',', 'comma'], ['!', 'exclamation mark'],
  [':', 'colon'], [';', 'semicolon'], ["'", 'apostrophe'], ['-', 'hyphen'], ['—', 'dash'],
  ['…', 'ellipsis'], ['/', 'slash'], ['“', 'open quote'], ['”', 'close quote'],
  ['(', 'open parenthesis'], [')', 'close parenthesis'], ['[', 'open bracket'], [']', 'close bracket'],
].map(([symbol, command]) => '"' + symbol + '"- ' + command).join(', ');
const commandPattern = new RegExp(
  '\\b(' + Object.keys(commands).sort((a, b) => b.length - a.length).join('|') + ')\\b', 'gi',
);

function appendWords(base: string, words: string, join = false) {
  const text = words.trim();
  if (!text) return base;
  if (/^[.,:;!?]/.test(text)) {
    return appendWords(base.replace(/[.,:;!?]+$/, '') + text[0], text.slice(1));
  }
  const sentenceStart = !base || /[.!?][”’"')\]]?$/.test(base);
  const capitalized = sentenceStart ? text.replace(/^\p{L}/u, (letter) => letter.toUpperCase()) : text;
  return base ? base + (join ? '' : ' ') + capitalized : capitalized;
}

function formatSuffix(base: string, suffix: string) {
  let result = base;
  let offset = 0;
  let joinNext = false;
  let quoteOpen = false;
  for (const match of suffix.matchAll(commandPattern)) {
    const words = suffix.slice(offset, match.index);
    if (words.trim()) {
      result = appendWords(result, words, joinNext);
      joinNext = false;
    }
    let punctuation = commands[match[0].toLowerCase()];
    if (punctuation === '"') {
      punctuation = quoteOpen ? '”' : '“';
      quoteOpen = !quoteOpen;
    }
    if (punctuation === '(' || punctuation === '[' || punctuation === '“') {
      result += (result && !joinNext ? ' ' : '') + punctuation;
      joinNext = true;
    } else if (punctuation === "'" || punctuation === '-' || punctuation === '/') {
      result += punctuation;
      joinNext = true;
    } else if (punctuation === '—') {
      result += (result ? ' ' : '') + punctuation;
      joinNext = false;
    } else {
      if (result) result = result.replace(/[.,:;!?]+$/, '') + punctuation;
      joinNext = false;
    }
    offset = match.index! + match[0].length;
  }
  return appendWords(result, suffix.slice(offset), joinNext);
}

export class DictationFormatter {
  update(raw: string) {
    raw = raw.trim().replace(/\s+/g, ' ');
    return formatSuffix('', raw);
  }
}
