import { addMissingPunctuation, DictationFormatter, localPunctuationSuffix, localSpeechWords, refineTranscriptSuffix, trailingVoiceAction, transcriptAfterAnchor } from './dictation-formatter';

describe('DictationFormatter', () => {
  it('supports Ukrainian punctuation and action commands', () => {
    expect(new DictationFormatter('uk').update('привіт кома друже знак оклику')).toBe('Привіт, друже!');
    expect(trailingVoiceAction('привіт надіслати', 'uk')).toEqual({ action: 'send', text: 'привіт' });
    expect(trailingVoiceAction('очистити', 'uk')?.action).toBe('clean');
    expect(trailingVoiceAction('стоп', 'uk')?.action).toBe('stop');
  });
  it('adds missing marks without replacing existing punctuation or words', () => {
    expect(addMissingPunctuation('Hello! How are you', 'Hello. How are you?')).toBe('Hello! How are you?');
    expect(addMissingPunctuation('Hello friend', 'Hello, friend.')).toBe('Hello, friend.');
    expect(addMissingPunctuation('Hello friend', 'Hello world.')).toBe('Hello friend');
    expect(addMissingPunctuation('Hello?', 'Hello.')).toBe('Hello?');
  });
  it('only refines matching words at the end of the streaming transcript', () => {
    expect(refineTranscriptSuffix('Hello. How are you', 'How are you?')).toBe('Hello. How are you?');
    expect(refineTranscriptSuffix('Hello. How are you', 'How were you?')).toBe('Hello. How are you');
  });
  it('removes spaces before punctuation returned by recognition', () => {
    const formatter = new DictationFormatter();
    expect(formatter.update('Hello . How are you ?')).toBe('Hello. How are you?');
    expect(formatter.update('Hello , friend !')).toBe('Hello, friend!');
  });
  it('keeps only new speech after an edit or clean command', () => {
    expect(transcriptAfterAnchor('hello clean.', 'hello clean')).toBe('');
    expect(transcriptAfterAnchor('hello clean. new words', 'hello clean')).toBe('new words');
    expect(transcriptAfterAnchor('hello there friend', 'hello there')).toBe('friend');
    expect(transcriptAfterAnchor('hello there.', 'hello there')).toBe('');
  });
  it('discards local punctuation left over after clean', () => {
    expect(trailingVoiceAction('hello clean .')?.action).toBe('clean');
    expect(transcriptAfterAnchor('hello clean .', 'hello clean')).toBe('');
    expect(transcriptAfterAnchor('hello clean ? new sentence', 'hello clean')).toBe('new sentence');
    expect(transcriptAfterAnchor('hello . clean . new sentence', 'hello clean'))
      .toBe('new sentence');
    expect(transcriptAfterAnchor('hello clean . question mark', 'hello clean'))
      .toBe('question mark');
  });
  it('only inserts punctuation requested by voice for local speech', () => {
    const formatter = new DictationFormatter();
    const anchor = localSpeechWords('Hello. Clean ?');
    const raw = localSpeechWords('Hello. Clean ? . New sentence. Question mark.');
    expect(formatter.update(transcriptAfterAnchor(raw, anchor))).toBe('New sentence?');
    expect(localSpeechWords("It's well-known. Really?")).toBe("It's well-known Really");
  });
  it('keeps model punctuation after new words while dropping marks left after clean', () => {
    const suffix = localPunctuationSuffix('Hello clean. ? How are you?', 'hello clean');
    expect(suffix).toBe('How are you?');
    expect(new DictationFormatter().update(suffix)).toBe('How are you?');
  });
  it('recognizes trailing action commands as whole words', () => {
    expect(trailingVoiceAction('hello there send')).toEqual({ action: 'send', text: 'hello there' });
    expect(trailingVoiceAction('Clean.')).toEqual({ action: 'clean', text: '' });
    expect(trailingVoiceAction('hello stop')).toEqual({ action: 'stop', text: 'hello' });
    expect(trailingVoiceAction('weekend')).toBeNull();
    expect(trailingVoiceAction('stop talking')).toBeNull();
  });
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
  it('preserves spoken punctuation when local recognition adds punctuation before send', () => {
    const formatter = new DictationFormatter();
    for (const [command, symbol] of [
      ['question mark', '?'], ['exclamation mark', '!'], ['comma', ','],
      ['colon', ':'], ['semicolon', ';'], ['ellipsis', '…'],
    ]) {
      const action = trailingVoiceAction('hello ' + command + '. send.');
      expect(action?.action).toBe('send');
      expect(formatter.update(action!.text)).toBe('Hello' + symbol);
    }
    expect(formatter.update('hello question mark. send.')).toBe('Hello? Send.');
  });
  it('keeps consecutive spoken punctuation and ignores automatic marks on commands', () => {
    const formatter = new DictationFormatter();
    expect(formatter.update('hello question mark. exclamation mark.'))
      .toBe('Hello?!');
    expect(formatter.update('hello comma. friend period.'))
      .toBe('Hello, friend.');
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
