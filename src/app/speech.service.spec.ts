import { MicrophoneError, SpeechService } from './speech.service';
import { fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { SpeechCache } from './speech-cache';

describe('Speech playback completion', () => {
  it('finishes on the ended event or the audio clock fallback', fakeAsync(() => {
    const descriptor = Object.getOwnPropertyDescriptor(window, 'AudioContext')!;
    const sources: { onended: (() => void) | null }[] = [];
    const contexts: { currentTime: number }[] = [];
    class TestAudioContext {
      currentTime = 0;
      state = 'running';
      destination = {};
      constructor() { contexts.push(this); }
      resume() { return Promise.resolve(); }
      close() { this.state = 'closed'; return Promise.resolve(); }
      createBuffer() { return { duration: 0.1, copyToChannel() {} }; }
      createBufferSource() {
        const source = { onended: null as (() => void) | null, buffer: null,
          connect() {}, disconnect() {}, start() {}, stop() {} };
        sources.push(source);
        return source;
      }
    }
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: TestAudioContext });
    try {
      const speech = new SpeechService();
      const cache = (speech as unknown as { cache: SpeechCache }).cache;
      cache.put('Hello', 'voice', 1, 0, { samples: new Float32Array(2400), sampleRate: 24000 });
      const ended = jasmine.createSpy('ended');
      void speech.speak('Hello', 'voice', () => {}, 1, 0, ended);
      flushMicrotasks();
      sources[0].onended?.();
      expect(ended).toHaveBeenCalledTimes(1);
      void speech.speak('Hello', 'voice', () => {}, 1, 0, ended);
      flushMicrotasks();
      contexts[1].currentTime = 0.2;
      tick(250);
      expect(ended).toHaveBeenCalledTimes(2);
      expect(sources[1].onended).toBeNull();
    } finally {
      Object.defineProperty(window, 'AudioContext', descriptor);
    }
  }));
});

describe('Microphone input', () => {
  it('delivers interim browser transcripts and reports an empty session', async () => {
    const original = Object.getOwnPropertyDescriptor(window, 'SpeechRecognition');
    let instance!: {
      lang: string;
      onstart: (() => void) | null;
      onresult: ((event: { results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null;
      onend: (() => void) | null;
    };
    class FakeRecognition {
      lang = '';
      continuous = false;
      interimResults = false;
      onstart = null;
      onresult = null;
      onerror = null;
      onend = null;
      constructor() { instance = this; }
      start() {}
      stop() {}
      abort() {}
    }
    Object.defineProperty(window, 'SpeechRecognition', { configurable: true, value: FakeRecognition });
    try {
      const speech = new SpeechService();
      const text = jasmine.createSpy('text');
      const ended = jasmine.createSpy('ended');
      const status = jasmine.createSpy('status');
      await speech.record(text, status, ended, 'browser');
      expect(instance.lang).toBe('en-US');
      instance.onstart?.();
      expect(status).toHaveBeenCalledWith(jasmine.stringContaining('Listening'));
      instance.onresult?.({ results: [{ isFinal: false, 0: { transcript: 'Hello there' } }] });
      expect(text).toHaveBeenCalledWith('Hello there');
      instance.onend?.();
      expect(ended).toHaveBeenCalledOnceWith();
      await speech.record(text, status, ended, 'browser');
      instance.onend?.();
      expect(ended).toHaveBeenCalledWith(jasmine.any(MicrophoneError));
    } finally {
      if (original) Object.defineProperty(window, 'SpeechRecognition', original);
      else Reflect.deleteProperty(window, 'SpeechRecognition');
    }
  });

  it('requests permission before starting speech recognition and reports denial', async () => {
    const speech = new SpeechService();
    const permission = spyOn(navigator.mediaDevices, 'getUserMedia')
      .and.rejectWith(new DOMException('Denied', 'NotAllowedError'));
    const status = jasmine.createSpy('status');
    await expectAsync(speech.record(() => {}, status, () => {}))
      .toBeRejectedWithError(MicrophoneError, /denied or blocked/);
    expect(permission).toHaveBeenCalledOnceWith({ audio: true });
    expect(status).toHaveBeenCalledWith('Waiting for microphone permission…');
  });

  it('reports a missing microphone separately', async () => {
    const speech = new SpeechService();
    spyOn(navigator.mediaDevices, 'getUserMedia')
      .and.rejectWith(new DOMException('Missing', 'NotFoundError'));
    await expectAsync(speech.record(() => {}, () => {}, () => {}))
      .toBeRejectedWithError(MicrophoneError, /No microphone/);
  });

  it('releases a stream if recording is cancelled while permission is pending', async () => {
    const speech = new SpeechService();
    let grant!: (stream: MediaStream) => void;
    spyOn(navigator.mediaDevices, 'getUserMedia')
      .and.returnValue(new Promise(resolve => { grant = resolve; }));
    const stop = jasmine.createSpy('stop');
    const pending = speech.record(() => {}, () => {}, () => {});
    speech.stopRecording();
    grant({ getTracks: () => [{ stop }] } as unknown as MediaStream);
    await pending;
    expect(stop).toHaveBeenCalledTimes(1);
  });
});
