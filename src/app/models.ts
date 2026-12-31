export type Provider = 'gemini' | 'groq' | 'openrouter';
export interface Model {
  id: string;
  provider: Provider;
  label: string;
}
export interface Settings {
  language: 'en' | 'uk';
  reportsEnabled: boolean;
  keys: Record<Provider, string>;
  model: string;
  voice: string;
  asrEngine: 'local' | 'browser';
  ttsEngine: 'kokoro' | 'google';
  autoSpeak: boolean;
  ttsSpeed: number;
  ttsPitch: number;
  fallback: string[];
}
export interface Message {
  role: 'user' | 'assistant';
  text: string;
  correction?: Report;
}
export interface Report {
  original: string;
  corrected: string;
  explanations: string[];
  feedback: string;
}
export interface ReportHistoryItem {
  report: Report;
  topic: string;
  createdAt: number | null;
}
export interface Reply {
  analysis: Report;
  conversation: { message: string };
}
export interface Session {
  id?: string;
  topic: string;
  role: string;
  level: string;
  responseLength: 'short' | 'medium' | 'long';
  responseStyle: 'casual' | 'neutral' | 'formal';
  messages: Message[];
  report: Report | null;
}
export function createSessionId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
}
export function ensureSessionId(session: Session): Session {
  session.id ||= createSessionId();
  return session;
}
export function hydrateCorrections(session: Session): Session {
  session.responseLength ??= DEFAULT_SESSION.responseLength;
  session.responseStyle ??= DEFAULT_SESSION.responseStyle;
  const report = session.report;
  if (report) {
    const message = [...session.messages].reverse().find(
      (item) => item.role === 'user' && item.text === report.original,
    );
    if (message && !message.correction) message.correction = report;
  }
  return session;
}
export const MODELS: Model[] = [
  { id: 'gemini-3.1-flash-lite', provider: 'gemini', label: 'Gemini 3.1 Flash-Lite' },
  { id: 'openai/gpt-oss-20b', provider: 'groq', label: 'Groq · GPT-OSS 20B' },
  { id: 'openrouter/free', provider: 'openrouter', label: 'OpenRouter · Free router' },
];
export const VOICES = [
  'af_heart',
  'af_bella',
  'af_sarah',
  'am_michael',
  'am_fenrir',
  'bf_emma',
  'bm_george',
];
export const DEFAULT_SETTINGS: Settings = {
  language: 'en',
  reportsEnabled: true,
  keys: { gemini: '', groq: '', openrouter: '' },
  model: 'gemini-3.1-flash-lite',
  voice: 'af_heart',
  asrEngine: 'browser',
  ttsEngine: 'google',
  autoSpeak: false,
  ttsSpeed: 1,
  ttsPitch: 0,
  fallback: ['gemini-3.1-flash-lite', 'openai/gpt-oss-20b', 'openrouter/free'],
};
export function migrateSettings(saved: Partial<Settings>): Settings {
  const { localAutoPunctuation: _legacyPunctuation, ...current } = saved as Partial<Settings> & { localAutoPunctuation?: boolean };
  const replaceLegacyModel = (id: string) =>
    id === 'llama-3.3-70b-versatile' ? 'openai/gpt-oss-20b' : id;
  const requestedModel = replaceLegacyModel(saved.model ?? DEFAULT_SETTINGS.model);
  return {
    ...structuredClone(DEFAULT_SETTINGS),
    ...current,
    language: saved.language === 'uk' ? 'uk' : 'en',
    reportsEnabled: saved.reportsEnabled !== false,
    keys: { ...DEFAULT_SETTINGS.keys, ...saved.keys },
    asrEngine: saved.asrEngine === 'local' ? 'local' : 'browser',
    ttsEngine: saved.ttsEngine === 'kokoro' ? 'kokoro' : 'google',
    model: MODELS.some((model) => model.id === requestedModel) ? requestedModel : DEFAULT_SETTINGS.model,
    fallback: [...new Set((saved.fallback ?? DEFAULT_SETTINGS.fallback).map(replaceLegacyModel))],
  };
}
export const DEFAULT_SESSION: Session = {
  topic: 'Travel and everyday adventures',
  role: 'Friendly travel agent',
  level: 'B2',
  responseLength: 'short',
  responseStyle: 'casual',
  messages: [],
  report: null,
};
