import { AfterViewChecked, Component, ElementRef, inject, NgZone, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  DEFAULT_SESSION,
  DEFAULT_SETTINGS,
  hydrateCorrections,
  MODELS,
  Provider,
  Session,
  Settings,
  VOICES,
} from './models';
import { StorageService } from './storage.service';
import { LlmService } from './llm.service';
import { SpeechService } from './speech.service';
import { WordDiffPipe } from './word-diff.pipe';
import { DICTATION_HELP, DictationFormatter } from './dictation-formatter';

@Component({
  selector: 'app-root',
  imports: [FormsModule, WordDiffPipe],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit, AfterViewChecked {
  private storage = inject(StorageService);
  private llm = inject(LlmService);
  private zone = inject(NgZone);
  speech = inject(SpeechService);
  session: Session = structuredClone(DEFAULT_SESSION);
  settings: Settings = structuredClone(DEFAULT_SETTINGS);
  models = MODELS;
  voices = VOICES;
  dictationHelp = DICTATION_HELP;
  providers: { id: Provider; label: string; url: string }[] = [
    { id: 'gemini', label: 'Gemini', url: 'https://aistudio.google.com/app/apikey' },
    { id: 'groq', label: 'Groq', url: 'https://console.groq.com/keys' },
    { id: 'openrouter', label: 'OpenRouter', url: 'https://openrouter.ai/settings/keys' },
  ];
  input = '';
  modal = false;
  historyOpen = false;
  notice: { title: string; message: string; confirmLabel: string; cancelLabel?: string } | null = null;
  private noticeResolve?: (value: boolean) => void;
  private noticeFocus?: HTMLElement;
  @ViewChild('noticeDialog') set noticeDialog(element: ElementRef<HTMLElement> | undefined) {
    if (element) queueMicrotask(() => element.nativeElement.querySelector('button')?.focus());
  }
  history: Session[] = [];
  visibleKeys = new Set<Provider>();
  busy = false;
  recording = false;
  speechStatus = '';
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
  private speechAttempt = 0;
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
  private lastScrolledMessage?: Session['messages'][number];
  private lastScrolledList?: HTMLElement;

  ngAfterViewChecked() {
    const list = this.messageList?.nativeElement;
    const last = this.session.messages.at(-1);
    if (list && last && (last !== this.lastScrolledMessage || list !== this.lastScrolledList)) {
      list.scrollTop = list.scrollHeight;
    }
    this.lastScrolledMessage = last;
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
    hydrateCorrections(this.session);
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
  get availableModels() {
    return this.models.filter((m) => !!this.settings.keys[m.provider]);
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
        this.storage.write('settings', this.settings),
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
    if (!this.availableModels.some((m) => m.id === this.settings.model))
      this.settings.model = 'demo';
    try {
      await this.storage.write('settings', structuredClone(this.settings));
    } catch {
      this.error = 'Settings could not be saved in this browser.';
    }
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
  async send() {
    if (this.busy) return;
    if (this.recording) this.stopMicrophone();
    const text = this.input.trim();
    if (!text) return;
    this.error = '';
    this.status = '';
    this.busy = true;
    const request = structuredClone(this.session);
    request.messages.push({ role: 'user', text });
    try {
      const result = await this.llm.reply(request, this.settings);
      request.messages.push({ role: 'assistant', text: result.reply.conversation.message });
      request.report = { ...result.reply.analysis, original: text };
      request.messages[request.messages.length - 2].correction = request.report;
      this.session = request;
      this.input = '';
      this.status = result.model;
      await this.persist();
      if (this.settings.autoSpeak) void this.speak();
    } catch (e) {
      this.error = e instanceof Error ? e.message : 'Could not send message.';
    } finally {
      this.busy = false;
    }
  }
  async speak(index = this.session.messages.map((m) => m.role).lastIndexOf('assistant')) {
    const message = this.session.messages[index];
    if (!message || message.role !== 'assistant' || !message.text) return;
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
            if (attempt === this.speechAttempt) this.playingMessage = null;
          });
        },
      );
    } catch (e) {
      if (attempt === this.speechAttempt) this.playingMessage = null;
      if (attempt === this.speechAttempt && !(e instanceof DOMException && e.name === 'AbortError')) {
        this.error = 'Could not generate audio. Check your connection and try again.';
      }
    } finally {
      if (attempt === this.speechAttempt) this.speechStatus = '';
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
  }
  private stopMicrophone() {
    this.finishDictation();
    ++this.micAttempt;
    this.recording = false;
    this.speech.stopRecording();
    this.speechStatus = '';
  }
  private finishDictation() {
    if (this.dictation && this.dictationRaw) {
      this.input = [this.dictationPrefix, this.dictation.update(this.dictationRaw)].filter(Boolean).join(' ');
    }
    this.dictation = undefined;
    this.dictationRaw = '';
  }
  async toggleMic() {
    if (this.recording) {
      this.stopMicrophone();
      return;
    }
    this.error = '';
    const attempt = ++this.micAttempt;
    const prefix = this.input.trim();
    this.dictation = new DictationFormatter();
    this.dictationPrefix = prefix;
    this.dictationRaw = '';
    try {
      this.recording = true;
      await this.speech.record(
        (text) => {
          if (attempt !== this.micAttempt) return;
          this.zone.run(() => {
            if (!this.dictation || text === this.dictationRaw) return;
            this.dictationRaw = text;
            const formatted = this.dictation.update(text);
            this.input = [prefix, formatted].filter(Boolean).join(' ');
          });
        },
        (s) => {
          if (attempt === this.micAttempt) this.speechStatus = s;
        },
        (error) => {
          if (attempt !== this.micAttempt) return;
          this.finishDictation();
          this.recording = false;
          this.speechStatus = '';
          if (error) this.error = error.message;
        },
      );
    } catch (e) {
      if (attempt !== this.micAttempt) return;
      this.finishDictation();
      this.recording = false;
      this.speechStatus = '';
      this.error = e instanceof Error ? e.message : 'Could not start microphone input.';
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
    this.session = { ...this.session, messages: [], report: null };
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
      await this.storage.write('session', cleared);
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
    if (!await this.openNotice({
      title: 'Delete messages',
      message: 'Delete this message and all messages after it? This cannot be undone.',
      confirmLabel: 'Delete messages', cancelLabel: 'Cancel',
    })) return;
    const messages = this.session.messages.slice(0, index);
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    const updated = { ...this.session, messages, report: lastUser?.correction ?? null };
    this.busy = true;
    this.error = '';
    try {
      await this.storage.write('session', updated);
      this.stopAudio();
      this.speech.clearCache();
      this.session = updated;
      this.status = '';
      this.speechStatus = '';
    } catch {
      this.error = 'Could not delete the messages. Please try again.';
      this.showInformation('Could not delete messages', this.error);
    } finally {
      this.busy = false;
    }
  }
  async showHistory() {
    this.history = await this.storage.history();
    this.historyOpen = true;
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
