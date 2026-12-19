import {
  MicrophoneError,
  SpeechService,
  init_speech_service
} from "./chunk-N7LHPEID.js";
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
