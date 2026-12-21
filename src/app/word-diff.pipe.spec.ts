import { hydrateCorrections, DEFAULT_SESSION } from './models';
import { wordDiff } from './word-diff.pipe';

describe('wordDiff', () => {
  it('highlights only the actual edits in a conversational message', () => {
    const original = "Maybe another time, thank you for your suggestion. I have to go now. I'm alwaus glad to talk with you. See you later. Goodbuy!";
    const corrected = "Maybe another time, thank you for your suggestion. I have to go now. I'm always glad to talk with you. See you later. Goodbye!";
    const diff = wordDiff(original, corrected);
    expect(diff.original.filter(p => p.kind === 'changed').map(p => p.text).join(' ')).toBe('alwaus Goodbuy');
    expect(diff.corrected.map(p => p.text).join('')).toBe(corrected);
  });
  it('marks removed words and preserves the corrected sentence', () => {
    const diff = wordDiff('I am agree.', 'I agree.');
    expect(diff.original.filter((p) => p.kind === 'changed').map((p) => p.text).join('')).toContain('am');
    expect(diff.corrected.map((p) => p.text).join('')).toBe('I agree.');
  });
  it('marks insertion locations', () => {
    const diff = wordDiff('I went shop.', 'I went to the shop.');
    expect(diff.original.some((p) => p.kind === 'missing')).toBeTrue();
    expect(diff.corrected.filter((p) => p.kind === 'changed').map((p) => p.text).join('')).toContain('to');
  });
  it('preserves unchanged Unicode text and punctuation', () => {
    const diff = wordDiff('Café — déjà vu!', 'Café — déjà vu!');
    expect(diff.original).toEqual([{ text: 'Café — déjà vu!', kind: 'same' }]);
    expect(diff.corrected).toEqual(diff.original);
  });
  it('restores the latest correction for older sessions', () => {
    const session = structuredClone(DEFAULT_SESSION);
    session.messages = [{ role: 'user', text: 'I am agree.' }, { role: 'assistant', text: 'Hello!' }];
    session.report = { original: 'I am agree.', corrected: 'I agree.', explanations: [], feedback: '' };
    expect(hydrateCorrections(session).messages[0].correction).toEqual(session.report);
  });
});
