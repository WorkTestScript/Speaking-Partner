import { fakeAsync, flushMicrotasks, TestBed, tick } from '@angular/core/testing';
import { NgZone } from '@angular/core';
import { App } from './app';
import { StorageService } from './storage.service';
import { DEFAULT_SESSION, DEFAULT_SETTINGS } from './models';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        {
          provide: StorageService,
          useValue: {
            settings: async () => structuredClone(DEFAULT_SETTINGS),
            session: async () => structuredClone(DEFAULT_SESSION),
            write: async () => {},
            archive: async () => {},
            addReport: async () => {},
            reportHistory: async () => [],
          },
        },
      ],
    }).compileComponents();
  });
  it('renders the studio and settings', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('h1')).toBeNull();
    expect(fixture.nativeElement.querySelector('header .heading-actions')).toBeNull();
    expect(fixture.nativeElement.querySelector('#session-setup')).toBeTruthy();
    fixture.componentInstance.openSettings();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeTruthy();
  });
  it('keeps listening after voice clean and manual edits', fakeAsync(() => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushMicrotasks();
    const app = fixture.componentInstance;
    let transcript!: (text: string) => void;
    spyOn(app.speech, 'record').and.callFake(async (onText) => { transcript = onText; });
    const stop = spyOn(app.speech, 'stopRecording');
    void app.toggleMic();
    flushMicrotasks();
    transcript('hello clean');
    tick(1000);
    expect(app.input).toBe('');
    expect(app.recording).toBeTrue();
    expect(stop).not.toHaveBeenCalled();
    transcript('hello clean new words');
    app.editDraft('Corrected words');
    transcript('hello clean new words and more');
    expect(app.input).toBe('Corrected words and more');
    expect(app.recording).toBeTrue();
    void app.toggleMic();
    expect(app.input).toBe('Corrected words and more');
  }));
  it('always applies local model punctuation after a pause', fakeAsync(() => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushMicrotasks();
    const app = fixture.componentInstance;
    app.settings.asrEngine = 'local';
    let transcript!: (text: string) => void;
    spyOn(app.speech, 'record').and.callFake(async (onText) => { transcript = onText; });
    spyOn(app.speech, 'stopRecording');
    void app.toggleMic();
    flushMicrotasks();
    transcript('How are you?');
    expect(app.input).toBe('How are you');
    tick(1000);
    expect(app.input).toBe('How are you?');
    transcript('How are you? I am fine.');
    expect(app.input).toBe('How are you? I am fine');
    tick(1000);
    expect(app.input).toBe('How are you? I am fine.');
    void app.toggleMic();
  }));
  it('resumes the microphone after playback in continuous mode', fakeAsync(() => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    flushMicrotasks();
    const app = fixture.componentInstance;
    const record = spyOn(app.speech, 'record').and.resolveTo();
    spyOn(app.speech, 'stopRecording');
    let playbackEnded!: () => void;
    spyOn(app.speech, 'speak').and.callFake(async (_text, _voice, _status, _speed, _pitch, ended) => {
      playbackEnded = ended!;
    });
    app.toggleHandsFree();
    flushMicrotasks();
    expect(record).toHaveBeenCalledTimes(1);
    app.session.messages = [{ role: 'assistant', text: 'Hello.' }];
    void app.speak(0);
    flushMicrotasks();
    expect(app.recording).toBeFalse();
    tick(500);
    expect(record).toHaveBeenCalledTimes(1);
    playbackEnded();
    tick(350);
    flushMicrotasks();
    expect(record).toHaveBeenCalledTimes(2);
    void app.toggleMic();
    expect(app.handsFree()).toBeFalse();
  }));
  it('switches local speech engines and enables Kokoro controls', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.openSettings();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('input[min="-4"]')).toBeNull();
    const selects = fixture.nativeElement.querySelectorAll('.dialog select') as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'local';
    selects[0].dispatchEvent(new Event('change'));
    selects[1].value = 'kokoro';
    selects[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(app.settings.asrEngine).toBe('local');
    expect(app.settings.ttsEngine).toBe('kokoro');
    const kokoroVoice = fixture.nativeElement.querySelectorAll('.dialog select')[2] as HTMLSelectElement;
    expect(kokoroVoice.disabled).toBeFalse();
    expect((fixture.nativeElement.querySelector('input[type="range"][min="-4"]') as HTMLInputElement).disabled).toBeFalse();
    kokoroVoice.value = 'af_bella';
    kokoroVoice.dispatchEvent(new Event('change'));
    expect(app.settings.voice).toBe('af_bella');
    app.session.messages = [{ role: 'assistant', text: 'Hello there.' }];
    const speak = spyOn(app.speech, 'speak').and.resolveTo();
    await app.speak(0);
    expect(speak).toHaveBeenCalledWith('Hello there.', 'af_bella', jasmine.any(Function),
      app.settings.ttsSpeed, app.settings.ttsPitch, jasmine.any(Function), 'kokoro');
    selects[1].value = 'google';
    selects[1].dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('input[min="-4"]')).toBeNull();
  });
  it('adds a demo turn and report', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.input = 'I am agree.';
    await fixture.componentInstance.send();
    expect(fixture.componentInstance.session.messages.length).toBe(2);
    expect(fixture.componentInstance.session.report?.corrected).toBe('I agree.');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.message.user .changed-original')?.textContent).toContain('am');
    expect(fixture.nativeElement.querySelector('.report .small-label')?.textContent).toContain('Suggested correction');
    expect(fixture.nativeElement.querySelector('.report-body')?.textContent).not.toContain('I am agree.');
  });
  it('saves a report and opens report history from the report panel', async () => {
    const storage = TestBed.inject(StorageService);
    const save = spyOn(storage, 'addReport').and.resolveTo();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.input = 'I am agree.';
    await fixture.componentInstance.send();
    expect(save).toHaveBeenCalledWith(jasmine.objectContaining({
      report: jasmine.objectContaining({ original: 'I am agree.' }),
    }));
    spyOn(storage, 'reportHistory').and.resolveTo([{
      report: fixture.componentInstance.session.report!, topic: 'Travel', createdAt: 1,
    }]);
    await fixture.componentInstance.showReportHistory();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.report-history-dialog')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('.report-history-item').length).toBe(1);
  });
  it('remembers whether session setup is visible', async () => {
    spyOn(Storage.prototype, 'getItem').and.returnValue(null);
    const save = spyOn(Storage.prototype, 'setItem');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.setupVisible).toBeTrue();
    fixture.componentInstance.toggleSetup();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#session-setup').hidden).toBeTrue();
    expect(save).toHaveBeenCalledWith('speaking-partner-setup-visible', 'false');
  });
  it('saves API keys as they are entered', async () => {
    const storage = TestBed.inject(StorageService);
    const write = spyOn(storage, 'write').and.resolveTo();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.openSettings();
    fixture.detectChanges();
    await fixture.whenStable();
    const key = fixture.nativeElement.querySelector('#gemini') as HTMLInputElement;
    key.value = 'test-key';
    key.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(write).toHaveBeenCalledWith('settings', jasmine.objectContaining({
      keys: jasmine.objectContaining({ gemini: 'test-key' }),
    }));
  });
  it('persists the TTS toggle and stops playback when switched off', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const write = spyOn(TestBed.inject(StorageService), 'write').and.resolveTo();
    const stop = spyOn(app.speech, 'stop');
    app.toggleTts();
    expect(app.settings.autoSpeak).toBeTrue();
    expect(write).toHaveBeenCalledWith('settings', jasmine.objectContaining({ autoSpeak: true }));
    app.toggleTts();
    expect(app.settings.autoSpeak).toBeFalse();
    expect(stop).toHaveBeenCalled();
    expect(write).toHaveBeenCalledWith('settings', jasmine.objectContaining({ autoSpeak: false }));
  });
  it('speaks new replies when automatic TTS is enabled', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const speak = spyOn(app.speech, 'speak').and.resolveTo();
    app.settings.autoSpeak = true;
    app.input = 'Hello';
    await app.send();
    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.calls.mostRecent().args[0]).toBe(app.latestReply);
  });
  it('plays and stops individual AI messages with automatic TTS off', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [
      { role: 'assistant', text: 'First reply' },
      { role: 'user', text: 'Hello' },
      { role: 'assistant', text: 'Second reply' },
    ];
    const speak = spyOn(app.speech, 'speak').and.resolveTo();
    const stop = spyOn(app.speech, 'stop');
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('.message-tts') as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(2);
    buttons[0].click();
    expect(speak.calls.mostRecent().args[0]).toBe('First reply');
    expect(app.playingMessage).toBe(0);
    buttons[0].click();
    expect(stop).toHaveBeenCalled();
    expect(app.playingMessage).toBeNull();
    buttons[1].click();
    expect(speak.calls.mostRecent().args[0]).toBe('Second reply');
    speak.calls.mostRecent().args[5]?.();
    expect(app.playingMessage).toBeNull();
  });
  it('resets the message icon when audio ends outside Angular', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [{ role: 'assistant', text: 'Hello' }];
    const speak = spyOn(app.speech, 'speak').and.resolveTo();
    fixture.detectChanges();
    await app.speak(0);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.message-tts') as HTMLButtonElement;
    expect(button.getAttribute('aria-label')).toBe('Stop playback');
    const zone = TestBed.inject(NgZone);
    zone.runOutsideAngular(() => speak.calls.mostRecent().args[5]?.());
    await fixture.whenStable();
    expect(app.playingMessage).toBeNull();
    expect(button.getAttribute('aria-label')).toBe('Listen to this message');
  });
  it('scrolls to new messages without resetting the scroll on unrelated updates', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [{ role: 'user', text: 'Hello' }];
    fixture.detectChanges();
    const list = fixture.nativeElement.querySelector('.messages') as HTMLElement;
    Object.defineProperty(list, 'scrollHeight', { configurable: true, value: 500 });
    Object.defineProperty(list, 'scrollTop', { configurable: true, writable: true, value: 20 });
    fixture.detectChanges();
    expect(list.scrollTop).toBe(20);
    app.session.messages.push({ role: 'assistant', text: 'Hi!' });
    fixture.detectChanges();
    expect(list.scrollTop).toBe(500);
  });
  it('clears only the draft with Clean', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [{ role: 'user', text: 'Saved message' }];
    app.input = 'Draft';
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.clean-draft') as HTMLButtonElement).click();
    expect(app.input).toBe('');
    expect(app.session.messages.length).toBe(1);
  });
  it('stops recording and sends the current transcript in one action', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const stop = spyOn(app.speech, 'stopRecording');
    app.recording = true;
    app.input = 'Hello from the microphone';
    fixture.detectChanges();
    const send = fixture.nativeElement.querySelector('.composer-actions .primary') as HTMLButtonElement;
    expect(send.disabled).toBeFalse();
    await app.send();
    expect(stop).toHaveBeenCalled();
    expect(app.recording).toBeFalse();
    expect(app.session.messages[0].text).toBe('Hello from the microphone');
  });
  it('stops an empty recording without sending an empty message', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const stop = spyOn(app.speech, 'stopRecording');
    app.recording = true;
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.composer-actions .primary') as HTMLButtonElement).disabled).toBeFalse();
    await app.send();
    expect(stop).toHaveBeenCalled();
    expect(app.session.messages).toEqual([]);
  });
  it('clears the current chat without archiving or changing session setup', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [{ role: 'user', text: 'Hello' }, { role: 'assistant', text: 'Hi' }];
    app.session.topic = 'Travel';
    app.input = 'Draft';
    const storage = TestBed.inject(StorageService);
    const write = spyOn(storage, 'write').and.resolveTo();
    const archive = spyOn(storage, 'archive');
    const clearing = app.clearConversation();
    expect(app.notice?.title).toBe('Clear chat');
    app.closeNotice(true);
    await clearing;
    expect(app.session.messages).toEqual([]);
    expect(app.session.report).toBeNull();
    expect(app.session.topic).toBe('Travel');
    expect(app.input).toBe('');
    expect(write).toHaveBeenCalledWith('session', jasmine.objectContaining({ messages: [], report: null }));
    expect(archive).not.toHaveBeenCalled();
  });
  it('keeps the chat when clearing is cancelled or saving fails', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [{ role: 'user', text: 'Hello' }];
    const cancelled = app.clearConversation();
    app.closeNotice(false);
    await cancelled;
    expect(app.session.messages.length).toBe(1);
    spyOn(TestBed.inject(StorageService), 'write').and.rejectWith(new Error('Storage unavailable'));
    const failed = app.clearConversation();
    app.closeNotice(true);
    await failed;
    expect(app.session.messages.length).toBe(1);
    expect(app.error).toContain('Could not clear');
  });
  it('deletes a user message and everything after it, restoring the previous report', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    const report = { original: 'First', corrected: 'First.', explanations: [], feedback: '' };
    app.session.messages = [
      { role: 'user', text: 'First', correction: report },
      { role: 'assistant', text: 'Reply' },
      { role: 'user', text: 'Second' },
      { role: 'assistant', text: 'Later reply' },
    ];
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.message-delete').length).toBe(2);
    const write = spyOn(TestBed.inject(StorageService), 'write').and.resolveTo();
    const deleting = app.deleteFromMessage(2);
    expect(app.notice).toBeNull();
    await deleting;
    expect(app.session.messages.length).toBe(2);
    expect(app.session.report).toEqual(report);
    expect(write).toHaveBeenCalledWith('session', jasmine.objectContaining({ report }));
    const deletingAll = app.deleteFromMessage(0);
    await deletingAll;
    expect(app.session.messages).toEqual([]);
    expect(app.session.report).toBeNull();
  });
  it('keeps messages when deletion cannot be saved', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const app = fixture.componentInstance;
    app.session.messages = [{ role: 'user', text: 'Hello' }];
    spyOn(TestBed.inject(StorageService), 'write').and.rejectWith(new Error('Storage unavailable'));
    const failed = app.deleteFromMessage(0);
    await failed;
    expect(app.notice).toBeNull();
    expect(app.session.messages.length).toBe(1);
    expect(app.error).toContain('Could not delete');
  });
});
