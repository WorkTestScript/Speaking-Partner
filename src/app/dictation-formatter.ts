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
export const PUNCTUATION_COMMANDS = [
  { label: 'Punctuation', items: [
    ['.', 'period'], [',', 'comma'], ['?', 'question mark'], ['!', 'exclamation mark'],
    [':', 'colon'], [';', 'semicolon'], ['…', 'ellipsis'],
  ] },
  { label: 'Symbols', items: [
    ["'", 'apostrophe'], ['-', 'hyphen'], ['—', 'dash'], ['/', 'slash'],
    ['“ ”', 'open quote / close quote'], ['( )', 'open parenthesis / close parenthesis'],
    ['[ ]', 'open bracket / close bracket'],
  ] },
];

const ukrainianCommands: Record<string, string> = {
  'крапка': '.', 'знак питання': '?', 'кома': ',', 'знак оклику': '!',
  'двокрапка': ':', 'крапка з комою': ';', 'три крапки': '…', 'апостроф': "'",
  'дефіс': '-', 'тире': '—', 'скісна риска': '/', 'відкрити дужки': '(',
  'закрити дужки': ')', 'відкрити лапки': '“', 'закрити лапки': '”',
};
export type VoiceAction = 'send' | 'clean' | 'stop' | 'undo' | 'again';
export function trailingVoiceAction(raw: string, language: 'en' | 'uk' = 'en'): { action: VoiceAction; text: string } | null {
  const match = (language === 'uk'
    ? /(?:^|\s)(надіслати|очистити|стоп|видалити|again|знову)(?:\s*[.!?,;:])*\s*$/iu
    : /(?:^|\s)(send|clean|stop|delete|again)(?:\s*[.!?,;:])*\s*$/i).exec(raw);
  if (!match) return null;
  const action = ({ 'надіслати': 'send', 'очистити': 'clean', 'стоп': 'stop', 'видалити': 'undo',
    delete: 'undo', 'знову': 'again', again: 'again' } as Record<string, VoiceAction>)[match[1].toLowerCase()]
    ?? match[1].toLowerCase() as VoiceAction;
  return { action, text: raw.slice(0, match.index).trim() };
}

export function undoLastDictationUnit(text: string): string {
  const trimmed = text.trimEnd();
  if (!trimmed) return '';
  if (/[\p{P}]$/u.test(trimmed)) return trimmed.slice(0, -1).trimEnd();
  return trimmed.replace(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*(?:-[\p{L}\p{N}]+)*$/u, '').trimEnd();
}

// Recognition results contain the entire session. Keep only words spoken
// after the point where the user edited or cleared the draft.
export function transcriptAfterAnchor(raw: string, anchor: string): string {
  if (!anchor.trim()) return raw.trim();
  // Count spoken words only. Local recognition can insert punctuation as
  // separate tokens after the command or revise punctuation before it.
  const wordPattern = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const count = [...anchor.matchAll(wordPattern)].length;
  const words = [...raw.matchAll(wordPattern)];
  if (words.length <= count) return '';
  return raw.slice(words[count].index).trim();
}

// The local recognizer may emit punctuation without a spoken command.
// Keep word-internal apostrophes and hyphens, and let the formatter handle
// punctuation commands explicitly.
export function localSpeechWords(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N}\s'’\-]+/gu, ' ')
    .replace(/(?<![\p{L}\p{N}])['’\-]+|['’\-]+(?![\p{L}\p{N}])/gu, ' ')
    .trim().replace(/\s+/g, ' ');
}

export function localPunctuationSuffix(raw: string, anchor: string): string {
  return transcriptAfterAnchor(raw, anchor).replace(/^[\s.,!?;:…]+/u, '');
}

// Fill empty punctuation gaps only when the recognized words still match.
// Existing marks, including those entered by voice or by hand, take priority.
export function addMissingPunctuation(existing: string, recognized: string): string {
  const word = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const current = [...existing.matchAll(word)];
  const proposed = [...recognized.matchAll(word)];
  if (current.length !== proposed.length || current.some((w, i) =>
    w[0].toLocaleLowerCase() !== proposed[i][0].toLocaleLowerCase())) return existing;
  let result = '';
  let end = 0;
  for (let i = 0; i < current.length; i++) {
    const match = current[i];
    const start = match.index!;
    let gap = existing.slice(end, start);
    if (i > 0 && /^\s*$/u.test(gap)) {
      const previous = proposed[i - 1];
      const suggested = recognized.slice(previous.index! + previous[0].length, proposed[i].index);
      const mark = /^([.,!?;:…]+)\s+$/u.exec(suggested)?.[1];
      if (mark) gap = mark + (gap || ' ');
    }
    result += gap + match[0];
    end = start + match[0].length;
  }
  let tail = existing.slice(end);
  if (current.length && /^\s*$/u.test(tail)) {
    const last = proposed[proposed.length - 1];
    const mark = /^([.,!?;:…]+)\s*$/u.exec(recognized.slice(last.index! + last[0].length))?.[1];
    if (mark) tail = mark + tail;
  }
  return result + tail;
}

// The offline model sees only the latest audio segment. Match it against the
// end of the streaming transcript before accepting any punctuation.
export function refineTranscriptSuffix(streaming: string, offline: string): string {
  const word = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
  const current = [...streaming.matchAll(word)];
  const proposed = [...offline.matchAll(word)];
  if (!proposed.length || proposed.length > current.length) return streaming;
  const start = current[current.length - proposed.length].index!;
  return streaming.slice(0, start) + addMissingPunctuation(streaming.slice(start), offline);
}
function appendWords(base: string, words: string, join = false) {
  const text = words.trim();
  if (!text) return base;
  if (/^[.,:;!?]/.test(text)) {
    const marks = /^[.,:;!?]+/.exec(text)![0];
    const next = /[.,:;!?…]$/.test(base) ? base : base + marks;
    return appendWords(next, text.slice(marks.length));
  }
  const sentenceStart = !base || /[.!?][”’"')\]]?$/.test(base);
  const capitalized = sentenceStart ? text.replace(/^\p{L}/u, (letter) => letter.toUpperCase()) : text;
  return base ? base + (join ? '' : ' ') + capitalized : capitalized;
}

function formatSuffix(base: string, suffix: string, language: 'en' | 'uk') {
  const active = language === 'uk' ? ukrainianCommands : commands;
  const commandPattern = new RegExp('(?<![\\p{L}\\p{N}])(' +
    Object.keys(active).sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
  let result = base;
  let offset = 0;
  let joinNext = false;
  let quoteOpen = false;
  let explicitPunctuation = false;
  for (const match of suffix.matchAll(commandPattern)) {
    const words = suffix.slice(offset, match.index);
    if (words.trim()) {
      result = appendWords(result, words, joinNext);
      joinNext = false;
      explicitPunctuation = false;
    }
    let punctuation = active[match[0].toLowerCase()];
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
      if (result) {
        if (!explicitPunctuation) result = result.replace(/[.,:;!?]+$/, '');
        result += punctuation;
        explicitPunctuation = true;
      }
      joinNext = false;
    }
    offset = match.index! + match[0].length;
    // Local ASR may add a sentence mark after the spoken command itself.
    // Discard that ASR mark so it cannot overwrite the requested symbol.
    const automaticMark = /^\s*[.,:;!?]+/.exec(suffix.slice(offset));
    if (automaticMark) offset += automaticMark[0].length;
  }
  return appendWords(result, suffix.slice(offset), joinNext);
}

export class DictationFormatter {
  constructor(private language: 'en' | 'uk' = 'en') {}
  update(raw: string, base = '') {
    raw = raw.trim().replace(/\s+/g, ' ').replace(/\s+([.,!?;:…])/gu, '$1');
    return formatSuffix(base.trimEnd(), raw, this.language);
  }
}
