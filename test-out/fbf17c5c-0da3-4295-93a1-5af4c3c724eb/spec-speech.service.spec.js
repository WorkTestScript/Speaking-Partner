import {
  MicrophoneError,
  SpeechService,
  init_speech_service
} from "./chunk-UQL2KGK3.js";
import {
  fakeAsync,
  flushMicrotasks,
  init_testing,
  tick
} from "./chunk-I3T2HMWT.js";
import "./chunk-JVYZ4GDR.js";
import "./chunk-Z2GJXDSQ.js";
import {
  __async,
  __commonJS
} from "./chunk-3FMBEB3S.js";

// src/app/speech.service.spec.ts
var require_speech_service_spec = __commonJS({
  "src/app/speech.service.spec.ts"(exports) {
    init_speech_service();
    init_testing();
    describe("Speech playback completion", () => {
      it("finishes on the ended event or the audio clock fallback", fakeAsync(() => {
        const descriptor = Object.getOwnPropertyDescriptor(window, "AudioContext");
        const sources = [];
        const contexts = [];
        class TestAudioContext {
          currentTime = 0;
          state = "running";
          destination = {};
          constructor() {
            contexts.push(this);
          }
          resume() {
            return Promise.resolve();
          }
          close() {
            this.state = "closed";
            return Promise.resolve();
          }
          createBuffer() {
            return { duration: 0.1, copyToChannel() {
            } };
          }
          createBufferSource() {
            const source = {
              onended: null,
              buffer: null,
              connect() {
              },
              disconnect() {
              },
              start() {
              },
              stop() {
              }
            };
            sources.push(source);
            return source;
          }
        }
        Object.defineProperty(window, "AudioContext", { configurable: true, value: TestAudioContext });
        try {
          const speech = new SpeechService();
          const cache = speech.cache;
          cache.put("Hello", "voice", 1, 0, { samples: new Float32Array(2400), sampleRate: 24e3 });
          const ended = jasmine.createSpy("ended");
          void speech.speak("Hello", "voice", () => {
          }, 1, 0, ended);
          flushMicrotasks();
          sources[0].onended?.();
          expect(ended).toHaveBeenCalledTimes(1);
          void speech.speak("Hello", "voice", () => {
          }, 1, 0, ended);
          flushMicrotasks();
          contexts[1].currentTime = 0.2;
          tick(250);
          expect(ended).toHaveBeenCalledTimes(2);
          expect(sources[1].onended).toBeNull();
        } finally {
          Object.defineProperty(window, "AudioContext", descriptor);
        }
      }));
    });
    describe("Microphone input", () => {
      it("requests permission before starting speech recognition and reports denial", () => __async(null, null, function* () {
        const speech = new SpeechService();
        const permission = spyOn(navigator.mediaDevices, "getUserMedia").and.rejectWith(new DOMException("Denied", "NotAllowedError"));
        const status = jasmine.createSpy("status");
        yield expectAsync(speech.record(() => {
        }, status, () => {
        })).toBeRejectedWithError(MicrophoneError, /denied or blocked/);
        expect(permission).toHaveBeenCalledOnceWith({ audio: true });
        expect(status).toHaveBeenCalledWith("Waiting for microphone permission\u2026");
      }));
      it("reports a missing microphone separately", () => __async(null, null, function* () {
        const speech = new SpeechService();
        spyOn(navigator.mediaDevices, "getUserMedia").and.rejectWith(new DOMException("Missing", "NotFoundError"));
        yield expectAsync(speech.record(() => {
        }, () => {
        }, () => {
        })).toBeRejectedWithError(MicrophoneError, /No microphone/);
      }));
      it("releases a stream if recording is cancelled while permission is pending", () => __async(null, null, function* () {
        const speech = new SpeechService();
        let grant;
        spyOn(navigator.mediaDevices, "getUserMedia").and.returnValue(new Promise((resolve) => {
          grant = resolve;
        }));
        const stop = jasmine.createSpy("stop");
        const pending = speech.record(() => {
        }, () => {
        }, () => {
        });
        speech.stopRecording();
        grant({ getTracks: () => [{ stop }] });
        yield pending;
        expect(stop).toHaveBeenCalledTimes(1);
      }));
    });
  }
});
export default require_speech_service_spec();
//# sourceMappingURL=spec-speech.service.spec.js.map
