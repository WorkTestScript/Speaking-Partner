import { migrateSettings } from './models';

describe('Saved model settings', () => {
  it('persists language and report mode with backward-compatible defaults', () => {
    expect(migrateSettings({}).language).toBe('en');
    expect(migrateSettings({}).reportsEnabled).toBeTrue();
    expect(migrateSettings({ language: 'uk', reportsEnabled: false }).language).toBe('uk');
    expect(migrateSettings({ language: 'uk', reportsEnabled: false }).reportsEnabled).toBeFalse();
  });
  it('defaults to Google speech and preserves valid engine selections', () => {
    expect(migrateSettings({}).asrEngine).toBe('browser');
    expect(migrateSettings({}).ttsEngine).toBe('google');
    const settings = migrateSettings({ asrEngine: 'local', ttsEngine: 'kokoro' });
    expect(settings.asrEngine).toBe('local');
    expect(settings.ttsEngine).toBe('kokoro');
  });
  it('removes the obsolete punctuation setting', () => {
    const saved = { localAutoPunctuation: false, asrEngine: 'local' as const };
    expect('localAutoPunctuation' in migrateSettings(saved)).toBeFalse();
  });
  it('migrates the retired Groq model in the selection and fallback order', () => {
    const settings = migrateSettings({
      model: 'llama-3.3-70b-versatile',
      fallback: ['llama-3.3-70b-versatile', 'openrouter/free'],
      keys: { gemini: '', groq: 'test', openrouter: '' },
    });
    expect(settings.model).toBe('openai/gpt-oss-20b');
    expect(settings.fallback).toEqual(['openai/gpt-oss-20b', 'openrouter/free']);
    expect(settings.keys.groq).toBe('test');
  });
});
