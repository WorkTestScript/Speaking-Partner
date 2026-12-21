import { recognitionError, splitGoogleText } from './browser-speech';

describe('Google speech text chunks', () => {
  it('keeps chunks within the limit and preserves words', () => {
    const text = 'Hello there. This is a longer sentence for speech. '.repeat(8).trim();
    const chunks = splitGoogleText(text);
    expect(chunks.every(chunk => chunk.length <= 100)).toBeTrue();
    expect(chunks.join(' ')).toBe(text);
  });
  it('handles empty text and long words', () => {
    expect(splitGoogleText('  ')).toEqual([]);
    expect(splitGoogleText('x'.repeat(201)).map(chunk => chunk.length)).toEqual([100, 100, 1]);
  });
  it('explains browser permission failures', () => {
    expect(recognitionError('not-allowed')).toContain('permissions');
  });
});
