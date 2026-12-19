import { migrateSettings } from './models';

describe('Saved model settings', () => {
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
