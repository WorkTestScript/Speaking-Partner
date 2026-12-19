import { DictationFormatter } from './dictation-formatter';

describe('DictationFormatter', () => {
  it('does not add punctuation or capitalization when a transcript grows', () => {
    const formatter = new DictationFormatter();
    expect(formatter.update('hello there')).toBe('Hello there');
    expect(formatter.update('hello there how are you')).toBe('Hello there how are you');
  });
  it('inserts spoken punctuation commands', () => {
    const formatter = new DictationFormatter();
    formatter.update('how are you');
    expect(formatter.update('how are you question mark')).toBe('How are you?');
    expect(formatter.update('how are you question mark I am fine period'))
      .toBe('How are you? I am fine.');
  });
  it('handles commas, colons, semicolons and exclamation marks', () => {
    const formatter = new DictationFormatter();
    expect(formatter.update('hello comma friend colon yes semicolen really aclamation mark'))
      .toBe('Hello, friend: yes; really!');
  });
  it('reflects revisions to the recognized text', () => {
    const formatter = new DictationFormatter();
    formatter.update('hello world');
    expect(formatter.update('hello there')).toBe('Hello there');
  });
  it('formats quotes, parentheses and joining punctuation', () => {
    const formatter = new DictationFormatter();
    expect(formatter.update('she said open quote hello close quote period')).toBe('She said “hello”.');
    expect(formatter.update('it was open parenthesis very good close parenthesis period'))
      .toBe('It was (very good).');
    expect(formatter.update('well hyphen known slash unknown')).toBe('Well-known/unknown');
    expect(formatter.update('it apostrophe s fine ellipsis')).toBe("It's fine…");
  });
  it('toggles quotation marks', () => {
    expect(new DictationFormatter().update('quotation mark hello quotation mark')).toBe('“hello”');
  });
});
