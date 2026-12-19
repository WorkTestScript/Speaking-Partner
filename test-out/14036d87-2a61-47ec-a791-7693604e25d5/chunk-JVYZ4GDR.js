import {
  __esm
} from "./chunk-3FMBEB3S.js";

// src/app/speech-cache.ts
var SpeechCache;
var init_speech_cache = __esm({
  "src/app/speech-cache.ts"() {
    "use strict";
    SpeechCache = class {
      entries = /* @__PURE__ */ new Map();
      key(text, voice, speed, pitch) {
        return JSON.stringify([text, voice, speed, pitch]);
      }
      get(text, voice, speed, pitch) {
        return this.entries.get(this.key(text, voice, speed, pitch));
      }
      put(text, voice, speed, pitch, audio) {
        const key = this.key(text, voice, speed, pitch);
        if (this.entries.has(key))
          return;
        this.entries.set(key, audio);
        if (this.entries.size > 3)
          this.entries.delete(this.entries.keys().next().value);
      }
      clear() {
        this.entries.clear();
      }
    };
  }
});

export {
  SpeechCache,
  init_speech_cache
};
//# sourceMappingURL=chunk-JVYZ4GDR.js.map
