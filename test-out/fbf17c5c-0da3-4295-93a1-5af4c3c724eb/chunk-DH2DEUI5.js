import {
  __esm,
  __spreadProps,
  __spreadValues
} from "./chunk-3FMBEB3S.js";

// src/app/models.ts
function hydrateCorrections(session) {
  const report = session.report;
  if (report) {
    const message = [...session.messages].reverse().find((item) => item.role === "user" && item.text === report.original);
    if (message && !message.correction)
      message.correction = report;
  }
  return session;
}
function migrateSettings(saved) {
  const replaceLegacyModel = (id) => id === "llama-3.3-70b-versatile" ? "openai/gpt-oss-20b" : id;
  return __spreadProps(__spreadValues(__spreadValues({}, structuredClone(DEFAULT_SETTINGS)), saved), {
    keys: __spreadValues(__spreadValues({}, DEFAULT_SETTINGS.keys), saved.keys),
    model: replaceLegacyModel(saved.model ?? DEFAULT_SETTINGS.model),
    fallback: [...new Set((saved.fallback ?? DEFAULT_SETTINGS.fallback).map(replaceLegacyModel))]
  });
}
var MODELS, VOICES, DEFAULT_SETTINGS, DEFAULT_SESSION;
var init_models = __esm({
  "src/app/models.ts"() {
    "use strict";
    MODELS = [
      { id: "gemini-3.1-flash-lite", provider: "gemini", label: "Gemini 3.1 Flash-Lite" },
      { id: "openai/gpt-oss-20b", provider: "groq", label: "Groq \xB7 GPT-OSS 20B" },
      { id: "openrouter/free", provider: "openrouter", label: "OpenRouter \xB7 Free router" }
    ];
    VOICES = [
      "af_heart",
      "af_bella",
      "af_sarah",
      "am_michael",
      "am_fenrir",
      "bf_emma",
      "bm_george"
    ];
    DEFAULT_SETTINGS = {
      keys: { gemini: "", groq: "", openrouter: "" },
      model: "demo",
      voice: "af_heart",
      autoSpeak: false,
      ttsSpeed: 1,
      ttsPitch: 0,
      fallback: ["gemini-3.1-flash-lite", "openai/gpt-oss-20b", "openrouter/free"]
    };
    DEFAULT_SESSION = {
      topic: "Travel and everyday adventures",
      role: "Friendly travel agent",
      level: "B2",
      messages: [],
      report: null
    };
  }
});

export {
  hydrateCorrections,
  MODELS,
  VOICES,
  DEFAULT_SETTINGS,
  migrateSettings,
  DEFAULT_SESSION,
  init_models
};
//# sourceMappingURL=chunk-DH2DEUI5.js.map
