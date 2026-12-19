import {
  SpeechCache,
  init_speech_cache
} from "./chunk-JVYZ4GDR.js";
import "./chunk-3FMBEB3S.js";

// src/app/speech-cache.spec.ts
init_speech_cache();
describe("SpeechCache", () => {
  const audio = (value) => ({ samples: new Float32Array([value]), sampleRate: 24e3 });
  it("keeps the last three generated messages and evicts the oldest", () => {
    const cache = new SpeechCache();
    const first = audio(1);
    const second = audio(2);
    cache.put("first", "voice", 1, 0, first);
    cache.put("second", "voice", 1, 0, second);
    cache.put("third", "voice", 1, 0, audio(3));
    expect(cache.get("first", "voice", 1, 0)).toBe(first);
    cache.put("fourth", "voice", 1, 0, audio(4));
    expect(cache.get("first", "voice", 1, 0)).toBeUndefined();
    expect(cache.get("second", "voice", 1, 0)).toBe(second);
  });
  it("separates voice settings and clears stored audio", () => {
    const cache = new SpeechCache();
    cache.put("hello", "voice", 1, 0, audio(1));
    expect(cache.get("hello", "other", 1, 0)).toBeUndefined();
    expect(cache.get("hello", "voice", 1.1, 0)).toBeUndefined();
    expect(cache.get("hello", "voice", 1, 2)).toBeUndefined();
    cache.clear();
    expect(cache.get("hello", "voice", 1, 0)).toBeUndefined();
  });
});
//# sourceMappingURL=spec-speech-cache.spec.js.map
