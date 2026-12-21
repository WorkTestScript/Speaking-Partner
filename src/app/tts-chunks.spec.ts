import { splitKokoroText } from './tts-chunks';

describe('Kokoro text chunks', () => {
  it('splits sentences for progressive playback', () => {
    expect(splitKokoroText('Hello there my friend. How are you today?'))
      .toEqual(['Hello there my friend.', 'How are you today?']);
  });
  it('joins short sentences to neighboring chunks', () => {
    expect(splitKokoroText('Hi there. How are you today? Fine!'))
      .toEqual(['Hi there. How are you today? Fine!']);
    expect(splitKokoroText('Yes.')).toEqual(['Yes.']);
  });
  it('splits long sentences at word boundaries', () => {
    const text = 'A longer sentence with several words '.repeat(12).trim();
    const chunks = splitKokoroText(text, 80);
    expect(chunks.every(chunk => chunk.length <= 80)).toBeTrue();
    expect(chunks.join(' ')).toBe(text);
  });
  it('handles empty text', () => {
    expect(splitKokoroText('  ')).toEqual([]);
  });
});
