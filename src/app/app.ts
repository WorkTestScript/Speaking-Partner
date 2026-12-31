import { AfterViewChecked, Component, ElementRef, inject, NgZone, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  DEFAULT_SESSION,
  DEFAULT_SETTINGS,
  createSessionId,
  ensureSessionId,
  hydrateCorrections,
  MODELS,
  Provider,
  ReportHistoryItem,
  Session,
  Settings,
  VOICES,
} from './models';
import { StorageService } from './storage.service';
import { LlmService } from './llm.service';
import { SpeechService } from './speech.service';
import { WordDiffPipe } from './word-diff.pipe';
import { TranslatePipe } from './i18n';
import { addMissingPunctuation, DictationFormatter, localPunctuationSuffix, localSpeechWords, PUNCTUATION_COMMANDS, trailingVoiceAction, transcriptAfterAnchor, undoLastDictationUnit } from './dictation-formatter';

@Component({
  selector: 'app-root',
  imports: [FormsModule, WordDiffPipe, TranslatePipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit, AfterViewChecked, OnDestroy {
  private storage = inject(StorageService);
  private llm = inject(LlmService);
  private zone = inject(NgZone);
  speech = inject(SpeechService);
  session: Session = structuredClone(DEFAULT_SESSION);
  settings: Settings = structuredClone(DEFAULT_SETTINGS);
  models = MODELS;
  voices = VOICES;
  get punctuationCommands() {
    return this.settings.language === 'uk' ? [
      { label: 'Punctuation', items: [['.', 'крапка'], [',', 'кома'], ['?', 'знак питання'],
        ['!', 'знак оклику'], [':', 'двокрапка'], [';', 'крапка з комою'], ['…', 'три крапки']] },
      { label: 'Symbols', items: [["'", 'апостроф'], ['-', 'дефіс'], ['—', 'тире'], ['/', 'скісна риска'],
        ['( )', 'відкрити дужки / закрити дужки'], ['“ ”', 'відкрити лапки / закрити лапки']] },
    ] : PUNCTUATION_COMMANDS;
  }
  get actionCommands() { return this.settings.language === 'uk' ? [
    { command: 'надіслати', description: 'Send your message' },
    { command: 'очистити', description: 'Clear the input' },
    { command: 'стоп', description: 'Stop the microphone' },
    { command: 'видалити', description: 'Undo the last word or punctuation mark' },
    { command: 'знову', description: 'Replay the last AI message' },
  ] : [
    { command: 'send', description: 'Send your message' },
    { command: 'clean', description: 'Clear the input' },
    { command: 'stop', description: 'Stop the microphone' },
    { command: 'delete', description: 'Undo the last word or punctuation mark' },
    { command: 'again', description: 'Replay the last AI message' },
  ]; }
  setLanguage(language: Settings['language']) {
    if (language === this.settings.language || this.busy) return;
    this.handsFree.set(false);
    clearTimeout(this.resumeMicTimer);
    if (this.recording) this.stopMicrophone();
    this.stopAudio();
    this.settings.language = language;
    document.documentElement.lang = language;
    void this.updateSettings();
  }
  toggleReports() {
    if (this.busy) return;
    this.settings.reportsEnabled = !this.settings.reportsEnabled;
    void this.updateSettings();
  }
  providers: { id: Provider; label: string; url: string }[] = [
    { id: 'gemini', label: 'Gemini', url: 'https://aistudio.google.com/app/apikey' },
    { id: 'groq', label: 'Groq', url: 'https://console.groq.com/keys' },
    { id: 'openrouter', label: 'OpenRouter', url: 'https://openrouter.ai/settings/keys' },
  ];
  private inputState = signal('');
  get input() { return this.inputState(); }
  set input(value: string) { this.inputState.set(value); }
  modal = false;
  historyOpen = false;
  reportHistoryOpen = false;
  reportHistory: ReportHistoryItem[] = [];
  notice: { title: string; message: string; confirmLabel: string; cancelLabel?: string } | null = null;
  private noticeResolve?: (value: boolean) => void;
  private noticeFocus?: HTMLElement;
  @ViewChild('noticeDialog') set noticeDialog(element: ElementRef<HTMLElement> | undefined) {
    if (element) queueMicrotask(() => element.nativeElement.querySelector('button')?.focus());
  }
  history: Session[] = [];
  visibleKeys = new Set<Provider>();
  busy = false;
  private recordingState = signal(false);
  micReady = signal(false);
  handsFree = signal(false);
  private resumeMicTimer?: ReturnType<typeof setTimeout>;
  get recording() { return this.recordingState(); }
  set recording(value: boolean) { this.recordingState.set(value); }
  private speechStatusState = signal('');
  speechError = signal('');
  get speechStatus() { return this.speechStatusState(); }
  set speechStatus(value: string) { this.speechStatusState.set(value); }
  private playingMessageState = signal<number | null>(null);
  get playingMessage() { return this.playingMessageState(); }
  set playingMessage(value: number | null) { this.playingMessageState.set(value); }
  error = '';
  status = '';
  ready = false;
  setupVisible = true;
  levels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  private micAttempt = 0;
  private dictation?: DictationFormatter;
  private dictationPrefix = '';
  private dictationRaw = '';
  private dictationAnchor = '';
  private localTranscript = '';
  private punctuationTimer?: ReturnType<typeof setTimeout>;
  private punctuationAnchor = '';
  private punctuationDraft = '';
  private commandTimer?: ReturnType<typeof setTimeout>;
  private speechAttempt = 0;
  private settingsWrite: Promise<void> = Promise.resolve();
  private openNotice(notice: NonNullable<App['notice']>): Promise<boolean> {
    if (this.notice) return Promise.resolve(false);
    this.noticeFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
    this.notice = notice;
    return new Promise((resolve) => { this.noticeResolve = resolve; });
  }
  showInformation(title: string, message: string) {
    void this.openNotice({ title, message, confirmLabel: 'OK' });
  }
  closeNotice(accepted: boolean) {
    const resolve = this.noticeResolve;
    this.notice = null;
    this.noticeResolve = undefined;
    this.noticeFocus?.focus();
    this.noticeFocus = undefined;
    resolve?.(accepted);
  }
  trapNoticeFocus(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    const buttons = Array.from((event.currentTarget as HTMLElement).querySelectorAll('button'));
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (event.shiftKey && index <= 0) {
      event.preventDefault();
      buttons.at(-1)?.focus();
    } else if (!event.shiftKey && index === buttons.length - 1) {
      event.preventDefault();
      buttons[0]?.focus();
    }
  }
  @ViewChild('messageList') private messageList?: ElementRef<HTMLElement>;
  @ViewChild('composerInput') private composerInput?: ElementRef<HTMLTextAreaElement>;
  @ViewChild('sendButton') private sendButton?: ElementRef<HTMLButtonElement>;
  @ViewChild('conversationPanel') private conversationPanel?: ElementRef<HTMLElement>;
  private lastScrolledList?: HTMLElement;
  private lastMessageCount = 0;
  private stickToLatest = true;

  trackMessageScroll(event: Event) {
    const list = event.currentTarget as HTMLElement;
    this.stickToLatest = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
  }

  ngAfterViewChecked() {
    const list = this.messageList?.nativeElement;
    const count = this.session.messages.length;
    if (list && (list !== this.lastScrolledList || (count > this.lastMessageCount && this.stickToLatest))) {
      list.scrollTop = list.scrollHeight;
    }
    if (!list) this.stickToLatest = true;
    this.lastMessageCount = count;
    this.lastScrolledList = list;
  }
  async ngOnInit() {
    try {
      this.setupVisible = localStorage.getItem('speaking-partner-setup-visible') !== 'false';
    } catch {
      this.setupVisible = true;
    }
    [this.settings, this.session] = await Promise.all([
      this.storage.settings(),
      this.storage.session(),
    ]);
    ensureSessionId(this.session);
    hydrateCorrections(this.session);
    document.documentElement.lang = this.settings.language;
    this.ready = true;
  }
  toggleSetup() {
    this.setupVisible = !this.setupVisible;
    try {
      localStorage.setItem('speaking-partner-setup-visible', String(this.setupVisible));
    } catch {
      this.error = 'The session setup visibility could not be saved.';
    }
  }
  get latestReply() {
    return this.session.messages.filter((m) => m.role === 'assistant').at(-1)?.text ?? '';
  }
  get turns() {
    return this.session.messages.filter((m) => m.role === 'user').length;
  }
  async persist() {
    if (!this.ready) return;
    try {
      await Promise.all([
        this.storage.write('session', this.session),
        ...(this.session.messages.length ? [this.storage.archive(this.session)] : []),
        this.saveSettings(),
      ]);
    } catch {
      this.error = 'Local storage is unavailable. Changes may not be saved.';
    }
  }
  openSettings() {
    this.visibleKeys.clear();
    this.modal = true;
  }
  closeSettings() {
    this.modal = false;
    this.visibleKeys.clear();
  }
  async updateSettings() {
    await this.saveSettings();
  }
  private saveSettings() {
    const snapshot = structuredClone(this.settings);
    this.settingsWrite = this.settingsWrite
      .catch(() => {})
      .then(() => this.storage.write('settings', snapshot))
      .catch(() => { this.error = 'Settings could not be saved in this browser.'; });
    return this.settingsWrite;
  }
  changeTtsEngine(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (value === 'kokoro' || value === 'google') this.setTtsEngine(value);
  }
  changeKokoroVoice(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    if (this.voices.includes(value)) {
      this.settings.voice = value;
      void this.updateSettings();
    }
  }
  setAsrEngine(engine: Settings['asrEngine']) {
    if (engine !== 'local' && engine !== 'browser') return;
    if (this.recording && this.settings.asrEngine !== engine) this.stopMicrophone();
    this.settings.asrEngine = engine;
    void this.updateSettings();
    this.resumeHandsFree();
  }
  setTtsEngine(engine: Settings['ttsEngine']) {
    if (engine !== 'kokoro' && engine !== 'google') return;
    if (this.settings.ttsEngine !== engine) this.stopAudio();
    this.settings.ttsEngine = engine;
    void this.updateSettings();
  }
  toggleKey(id: Provider) {
    if (this.visibleKeys.has(id)) this.visibleKeys.delete(id);
    else this.visibleKeys.add(id);
  }
  modelLabel(id: string) {
    return this.models.find((m) => m.id === id)?.label ?? id;
  }
  moveFallback(index: number, direction: number) {
    const target = index + direction;
    if (target < 0 || target >= this.settings.fallback.length) return;
    [this.settings.fallback[index], this.settings.fallback[target]] = [
      this.settings.fallback[target],
      this.settings.fallback[index],
    ];
    void this.updateSettings();
  }
  onComposerEnter(event: Event) {
    if (!(event instanceof KeyboardEvent)) return;
    if (event.shiftKey || event.isComposing) return;
    event.preventDefault();
    if (!this.busy && this.input.trim()) void this.send();
  }
  async send() {
    if (this.busy) return;
    if (this.recording) this.stopMicrophone();
    const text = this.input.trim();
    if (!text) { this.resumeHandsFree(); return; }
    this.error = '';
    this.status = '';
    this.busy = true;
    const request = structuredClone(this.session);
    request.messages.push({ role: 'user', text });
    try {
      const result = await this.llm.reply(request, this.settings);
      request.messages.push({ role: 'assistant', text: result.reply.conversation.message });
      request.report = this.settings.reportsEnabled ? { ...result.reply.analysis, original: text } : null;
      if (request.report) request.messages[request.messages.length - 2].correction = request.report;
      this.session = request;
      this.input = '';
      this.status = result.model;
      try {
        if (request.report) await this.storage.addReport({ report: request.report, topic: request.topic, createdAt: Date.now() });
      } catch {
        this.error = 'The report could not be saved to report history.';
      }
      await this.persist();
      if (this.settings.autoSpeak) void this.speak();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Could not send message.';
    } finally {
      this.busy = false;
      this.resumeHandsFree();
      requestAnimationFrame(() => {
        const current = document.activeElement;
        if (!this.busy && !this.modal && !this.notice && !this.historyOpen && !this.reportHistoryOpen &&
          (current === document.body || current === this.sendButton?.nativeElement ||
            current === this.composerInput?.nativeElement)) {
          this.composerInput?.nativeElement.focus({ preventScroll: true });
        }
      });
    }
  }
  async speak(index = this.session.messages.map((m) => m.role).lastIndexOf('assistant')) {
    const message = this.session.messages[index];
    if (!message || message.role !== 'assistant' || !message.text) return;
    if (this.recording) this.stopMicrophone();
    this.speechError.set('');
    const attempt = ++this.speechAttempt;
    this.playingMessage = index;
    try {
      await this.speech.speak(
        message.text,
        this.settings.voice,
        (s) => { if (attempt === this.speechAttempt) this.speechStatus = s; },
        this.settings.ttsSpeed,
        this.settings.ttsPitch,
        () => {
          this.zone.run(() => {
            if (attempt === this.speechAttempt) {
              this.playingMessage = null;
              this.resumeHandsFree();
            }
          });
        },
        this.settings.ttsEngine,
        this.settings.language,
      );
    } catch (e) {
      if (attempt === this.speechAttempt) this.playingMessage = null;
      if (attempt === this.speechAttempt && !(e instanceof DOMException && e.name === 'AbortError')) {
        this.speechError.set(e instanceof Error ? e.message : 'Could not generate audio. Please try again.');
      }
    } finally {
      if (attempt === this.speechAttempt) {
        this.speechStatus = '';
        if (this.playingMessage === null) this.resumeHandsFree();
      }
    }
  }
  toggleMessageSpeech(index: number) {
    if (this.playingMessage === index) this.stopAudio();
    else void this.speak(index);
  }
  toggleTts() {
    this.settings.autoSpeak = !this.settings.autoSpeak;
    void this.updateSettings();
    if (this.settings.autoSpeak) {
      if (this.latestReply) void this.speak();
    } else {
      this.stopAudio();
    }
  }
  stopAudio() {
    ++this.speechAttempt;
    this.playingMessage = null;
    this.speech.stop();
    this.speechStatus = '';
    this.resumeHandsFree();
  }
  toggleHandsFree() {
    this.handsFree.update(value => !value);
    clearTimeout(this.resumeMicTimer);
    if (!this.handsFree()) return;
    if (!this.busy && !this.recording && this.playingMessage === null) void this.toggleMic();
    else this.resumeHandsFree();
  }
  private resumeHandsFree() {
    clearTimeout(this.resumeMicTimer);
    if (!this.handsFree() || this.busy || this.recording || this.playingMessage !== null) return;
    this.resumeMicTimer = setTimeout(() => {
      if (this.handsFree() && !this.busy && !this.recording && this.playingMessage === null) {
        void this.toggleMic();
      }
    }, 350);
  }
  ngOnDestroy() {
    this.handsFree.set(false);
    clearTimeout(this.resumeMicTimer);
    this.stopMicrophone();
    this.stopAudio();
  }
  private stopMicrophone() {
    clearTimeout(this.commandTimer);
    clearTimeout(this.punctuationTimer);
    this.commandTimer = undefined;
    this.finishDictation();
    ++this.micAttempt;
    this.recording = false;
    this.micReady.set(false);
    this.speech.stopRecording();
    this.speechStatus = '';
  }
  cleanDraft() {
    this.handsFree.set(false);
    clearTimeout(this.resumeMicTimer);
    if (this.recording) this.stopMicrophone();
    this.input = '';
  }
  editDraft(value: string) {
    this.input = value;
    if (!this.recording) return;
    clearTimeout(this.commandTimer);
    clearTimeout(this.punctuationTimer);
    this.punctuationAnchor = '';
    this.punctuationDraft = '';
    this.dictationPrefix = value;
    this.dictationAnchor = this.dictationRaw;
  }
  private checkVoiceCommand(attempt: number, raw: string) {
    clearTimeout(this.commandTimer);
    const command = trailingVoiceAction(transcriptAfterAnchor(raw, this.dictationAnchor), this.settings.language);
    if (!command) return;
    this.commandTimer = setTimeout(() => {
      if (!this.recording || attempt !== this.micAttempt || this.dictationRaw !== raw) return;
      this.zone.run(() => {
        clearTimeout(this.punctuationTimer);
        const localSuffix = localPunctuationSuffix(this.localTranscript, this.dictationAnchor);
        const punctuated = this.settings.asrEngine === 'local'
          ? trailingVoiceAction(localSuffix)?.text ?? command.text
          : command.text;
        const text = this.dictation?.update(punctuated, this.dictationPrefix) ?? this.dictationPrefix;
        if (command.action === 'clean') {
          this.input = '';
          this.dictationPrefix = '';
          this.dictationAnchor = raw;
          this.punctuationAnchor = '';
          this.punctuationDraft = '';
          return;
        }
        if (command.action === 'undo') {
          this.input = undoLastDictationUnit(text);
          this.dictationPrefix = this.input;
          this.dictationAnchor = raw;
          this.punctuationAnchor = '';
          this.punctuationDraft = '';
          return;
        }
        if (command.action === 'again') {
          this.stopMicrophone();
          this.input = text;
          void this.speak();
          return;
        }
        if (command.action === 'stop') this.handsFree.set(false);
        this.stopMicrophone();
        this.input = text;
        if (command.action === 'send') void this.send();
      });
    }, 1000);
  }
  private finishDictation() {
    this.dictation = undefined;
    this.dictationRaw = '';
    this.dictationAnchor = '';
    this.localTranscript = '';
    this.punctuationAnchor = '';
    this.punctuationDraft = '';
    clearTimeout(this.punctuationTimer);
  }
  private scheduleLocalPunctuation(attempt: number, raw: string, words: string) {
    clearTimeout(this.punctuationTimer);
    if (trailingVoiceAction(transcriptAfterAnchor(words, this.dictationAnchor), this.settings.language)) return;
    this.punctuationTimer = setTimeout(() => {
      if (!this.recording || attempt !== this.micAttempt || this.localTranscript !== raw || !this.dictation) return;
      const suffix = localPunctuationSuffix(raw, this.dictationAnchor);
      if (suffix) this.zone.run(() => {
        const suggested = this.dictation!.update(suffix, this.dictationPrefix);
        this.input = addMissingPunctuation(this.input, suggested);
        this.punctuationDraft = this.input;
        this.punctuationAnchor = localSpeechWords(raw);
      });
    }, 1000);
  }
  async toggleMic() {
    if (this.recording) {
      this.handsFree.set(false);
      clearTimeout(this.resumeMicTimer);
      this.stopMicrophone();
      return;
    }
    if (this.playingMessage !== null) this.stopAudio();
    this.error = '';
    this.speechError.set('');
    const attempt = ++this.micAttempt;
    const engine = this.settings.language === 'uk' ? 'browser' : this.settings.asrEngine;
    const prefix = this.input.trim();
    this.dictation = new DictationFormatter(this.settings.language);
    this.dictationPrefix = prefix;
    this.dictationRaw = '';
    this.dictationAnchor = '';
    this.localTranscript = '';
    this.punctuationAnchor = '';
    this.punctuationDraft = '';
    try {
      this.recording = true;
      await this.speech.record(
        (text) => {
          if (attempt !== this.micAttempt) return;
          this.zone.run(() => {
            if (engine === 'local') {
              if (text === this.localTranscript) return;
              this.localTranscript = text;
              text = localSpeechWords(text);
              this.scheduleLocalPunctuation(attempt, this.localTranscript, text);
            }
            if (!this.dictation || text === this.dictationRaw) return;
            this.dictationRaw = text;
            const suffix = transcriptAfterAnchor(text, this.dictationAnchor);
            if (suffix) {
              if (engine === 'local' && this.punctuationAnchor) {
                const fresh = transcriptAfterAnchor(text, this.punctuationAnchor);
                this.input = fresh ? this.dictation.update(fresh, this.punctuationDraft) : this.punctuationDraft;
              } else {
                this.input = this.dictation.update(suffix, this.dictationPrefix);
              }
            }
            this.checkVoiceCommand(attempt, text);
          });
        },
        (s) => {
          this.zone.run(() => {
            if (attempt === this.micAttempt) this.speechStatus = s;
          });
        },
        (error) => {
          this.zone.run(() => {
            if (attempt !== this.micAttempt) return;
            clearTimeout(this.commandTimer);
            this.finishDictation();
            this.recording = false;
            this.micReady.set(false);
            this.speechStatus = '';
            if (error) {
              this.handsFree.set(false);
              this.speechError.set(error.message);
            } else this.resumeHandsFree();
          });
        },
        engine,
        () => {
          if (attempt === this.micAttempt && this.recording) this.micReady.set(true);
        },
        this.settings.language,
      );
    } catch (e) {
      if (attempt !== this.micAttempt) return;
      clearTimeout(this.commandTimer);
      this.finishDictation();
      this.recording = false;
      this.micReady.set(false);
      this.handsFree.set(false);
      this.speechStatus = '';
      this.speechError.set(e instanceof Error ? e.message : 'Could not start microphone input.');
    }
  }
  async newConversation() {
    if (this.busy || this.recording) return;
    if (this.session.messages.length && !await this.openNotice({
      title: 'New session',
      message: 'The current conversation will be saved to history.',
      confirmLabel: 'Start new session', cancelLabel: 'Cancel',
    })) return;
    if (this.session.messages.length) await this.storage.archive(this.session);
    this.session = { ...this.session, id: createSessionId(), messages: [], report: null };
    this.input = '';
    this.error = '';
    this.status = '';
    this.stopAudio();
    await this.persist();
  }
  async clearConversation() {
    if (this.busy || this.recording || !this.ready || (!this.session.messages.length && !this.input)) return;
    if (!await this.openNotice({
      title: 'Clear chat',
      message: 'Clear this chat and its context? It will not be saved to history.',
      confirmLabel: 'Clear chat', cancelLabel: 'Cancel',
    })) return;
    this.busy = true;
    this.error = '';
    const cleared = { ...this.session, messages: [], report: null };
    try {
      await Promise.all([
        this.storage.write('session', cleared),
        this.session.id ? this.storage.removeFromHistory(this.session.id) : Promise.resolve(),
      ]);
      this.stopAudio();
      this.speech.clearCache();
      this.session = cleared;
      this.input = '';
      this.status = '';
      this.speechStatus = '';
    } catch {
      this.error = 'Could not clear the saved chat. Please try again.';
      this.showInformation('Could not clear chat', this.error);
    } finally {
      this.busy = false;
    }
  }
  async deleteFromMessage(index: number) {
    if (this.busy || this.recording || !this.ready || this.session.messages[index]?.role !== 'user') return;
    const messages = this.session.messages.slice(0, index);
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    const updated = { ...this.session, messages, report: lastUser?.correction ?? null };
    const previous = this.session;
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.classList.contains('message-delete')) {
      this.conversationPanel?.nativeElement.focus({ preventScroll: true });
    }
    this.busy = true;
    this.error = '';
    this.stopAudio();
    this.session = updated;
    try {
      await this.storage.write('session', updated);
      if (updated.messages.length) await this.storage.archive(updated);
      else if (updated.id) await this.storage.removeFromHistory(updated.id);
      this.speech.clearCache();
      this.status = '';
      this.speechStatus = '';
    } catch {
      this.session = previous;
      this.error = 'Could not delete the messages. Please try again.';
    } finally {
      this.busy = false;
    }
  }
  async showHistory() {
    this.history = await this.storage.history();
    this.historyOpen = true;
  }
  historyPreview(item: Session) {
    const message = item.messages.find(entry => entry.role === 'user')?.text?.trim();
    if (!message) return this.settings.language === 'uk' ? 'Порожній чат' : 'Empty conversation';
    return message.length > 96 ? message.slice(0, 93).trimEnd() + '…' : message;
  }
  async deleteHistorySession(session: Session) {
    if (!session.id || session.id === this.session.id) return;
    if (!await this.openNotice({
      title: 'Delete saved chat',
      message: 'Delete this chat from session history?',
      confirmLabel: 'Delete chat',
      cancelLabel: 'Cancel',
    })) return;
    try {
      await this.storage.removeFromHistory(session.id);
      this.history = this.history.filter(item => item.id !== session.id);
    } catch {
      this.showInformation('Could not delete saved chat', 'The chat could not be removed from history. Please try again.');
    }
  }
  async showReportHistory() {
    this.reportHistory = await this.storage.reportHistory();
    this.reportHistoryOpen = true;
  }
  async clearReportHistory() {
    if (this.busy) return;
    const confirmed = await this.openNotice({
      title: 'Clear report history',
      message: 'All saved reports will be permanently removed from the report archive. The current chat will remain.',
      confirmLabel: 'Clear archive',
      cancelLabel: 'Cancel',
    });
    if (!confirmed) return;
    try {
      await this.storage.clearReportHistory();
      this.reportHistory = [];
    } catch {
      this.showInformation('Could not clear report history', 'The report archive could not be cleared. Please try again.');
    }
  }
  reportDate(timestamp: number | null) {
    return timestamp === null ? 'Earlier session' : new Date(timestamp).toLocaleString();
  }
  async restore(item: Session) {
    this.stopAudio();
    if (this.session.messages.length) await this.storage.archive(this.session);
    this.session = hydrateCorrections(structuredClone(item));
    this.historyOpen = false;
    this.error = '';
    this.input = '';
    await this.persist();
  }
}
