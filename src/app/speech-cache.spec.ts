import { SpeechCache } from './speech-cache';

describe('SpeechCache', () => {
  const audio = (value: number) => ({ samples: new Float32Array([value]), sampleRate: 24000 });

  it('keeps 30 fragments and evicts the least recently used', () => {
    const cache = new SpeechCache();
    const first = audio(1);
    cache.put('0', 'voice', 1, 0, first);
    for (let i = 1; i < 30; i++) cache.put(String(i), 'voice', 1, 0, audio(i));
    expect(cache.get('0', 'voice', 1, 0)).toBe(first);
    cache.put('30', 'voice', 1, 0, audio(30));
    expect(cache.get('1', 'voice', 1, 0)).toBeUndefined();
    expect(cache.get('0', 'voice', 1, 0)).toBe(first);
  });

  it('separates voice settings and clears stored audio', () => {
    const cache = new SpeechCache();
    cache.put('hello', 'voice', 1, 0, audio(1));
    expect(cache.get('hello', 'other', 1, 0)).toBeUndefined();
    expect(cache.get('hello', 'voice', 1.1, 0)).toBeUndefined();
    expect(cache.get('hello', 'voice', 1, 2)).toBeUndefined();
    cache.clear();
    expect(cache.get('hello', 'voice', 1, 0)).toBeUndefined();
  });
});
