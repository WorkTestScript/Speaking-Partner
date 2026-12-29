export interface BrowserRecognitionResult {
  isFinal: boolean;
  [index: number]: { transcript: string };
}
export interface BrowserRecognitionEvent {
  results: ArrayLike<BrowserRecognitionResult>;
}
export interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onspeechstart: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionConstructor = new () => BrowserRecognition;

export function browserRecognition(): BrowserRecognition | undefined {
  const speechWindow = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  const Constructor = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
  return Constructor ? new Constructor() : undefined;
}

export function recognitionError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone or speech service access was denied. Check browser permissions.';
    case 'audio-capture':
      return 'No microphone is available. Check your audio device.';
    case 'network':
      return 'Browser speech recognition could not connect. Check your internet connection.';
    default:
      return 'Browser speech recognition stopped. Please try again.';
  }
}

export function splitGoogleText(text: string, maxCharacters = 100): string[] {
  let remaining = text.trim();
  const chunks: string[] = [];
  const punctuation = /[,;:.!?…]+(?:["”’')\]]*)|[—–]/u;
  while (remaining) {
    const mark = punctuation.exec(remaining);
    if (mark && mark.index + mark[0].length <= maxCharacters) {
      const cut = mark.index + mark[0].length;
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).trim();
      continue;
    }
    if (remaining.length <= maxCharacters) {
      chunks.push(remaining);
      break;
    }
    const head = remaining.slice(0, maxCharacters + 1);
    let cut = head.lastIndexOf(' ');
    if (cut <= 0) cut = maxCharacters;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  return chunks.filter(Boolean);
}
