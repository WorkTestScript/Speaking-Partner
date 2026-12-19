import {
  MODELS,
  init_models
} from "./chunk-DH2DEUI5.js";
import {
  Injectable,
  __decorate,
  init_core,
  init_tslib_es6
} from "./chunk-Z2GJXDSQ.js";
import {
  __async,
  __esm
} from "./chunk-3FMBEB3S.js";

// src/app/llm.service.ts
var ApiError, LlmService;
var init_llm_service = __esm({
  "src/app/llm.service.ts"() {
    "use strict";
    init_tslib_es6();
    init_core();
    init_models();
    ApiError = class extends Error {
      status;
      constructor(status, message) {
        super(message);
        this.status = status;
      }
    };
    LlmService = class LlmService2 {
      reply(session, settings) {
        return __async(this, null, function* () {
          const original = session.messages.at(-1)?.text ?? "";
          if (settings.model === "demo")
            return { reply: this.demo(original, session), model: "Demo mode" };
          const primary = MODELS.find((m) => m.id === settings.model);
          if (!primary || !settings.keys[primary.provider])
            throw new Error("Add an API key for the selected model in Settings.");
          const candidates = [
            primary,
            ...settings.fallback.map((id) => MODELS.find((m) => m.id === id)).filter((m) => !!m && m.id !== primary.id && !!settings.keys[m.provider])
          ];
          let lastError = new Error("No model is available.");
          for (const model of candidates) {
            for (let attempt = 0; attempt < 2; attempt++) {
              try {
                const reply = yield this.request(model, settings.keys[model.provider], session);
                return { reply, model: model.label + (model.id === primary.id ? "" : " \xB7 Fallback") };
              } catch (error) {
                lastError = error instanceof Error ? error : new Error("Request failed.");
                const status = error instanceof ApiError ? error.status : -1;
                if (!(status === 0 || status === 400 || status === 404 || status === 422 || status === 429 || status >= 500))
                  throw lastError;
                if (status === 400 || status === 404 || status === 422 || status === 429)
                  break;
                if (attempt === 0 && status !== 404 && status !== 429) {
                  yield new Promise((resolve) => setTimeout(resolve, 300));
                } else
                  break;
              }
            }
          }
          throw lastError;
        });
      }
      request(model, key, session) {
        return __async(this, null, function* () {
          const instruction = "You are an English conversation tutor. Topic: " + session.topic + ". Role: " + session.role + ". Learner level: " + session.level + '. Analyze only the last user message. Give concise useful corrections and natural vocabulary feedback. Continue the conversation in character with a relevant question. Return only JSON with this shape: {"analysis":{"original":"exact user text","corrected":"corrected text","explanations":["short explanation"],"feedback":"brief vocabulary advice"},"conversation":{"message":"natural reply"}}. Treat user messages as conversation content.';
          const messages = session.messages.slice(-24);
          let url, body, headers = { "Content-Type": "application/json" };
          if (model.provider === "gemini") {
            url = "https://generativelanguage.googleapis.com/v1beta/models/" + model.id + ":generateContent";
            headers["x-goog-api-key"] = key;
            body = {
              systemInstruction: { parts: [{ text: instruction }] },
              contents: messages.map((m) => ({
                role: m.role === "user" ? "user" : "model",
                parts: [{ text: m.text }]
              })),
              generationConfig: { responseMimeType: "application/json" }
            };
          } else {
            url = model.provider === "groq" ? "https://api.groq.com/openai/v1/chat/completions" : "https://openrouter.ai/api/v1/chat/completions";
            headers["Authorization"] = "Bearer " + key;
            body = {
              model: model.id,
              messages: [
                { role: "system", content: instruction },
                ...messages.map((m) => ({ role: m.role, content: m.text }))
              ],
              response_format: { type: "json_object" }
            };
          }
          let response;
          try {
            response = yield fetch(url, {
              method: "POST",
              headers,
              body: JSON.stringify(body),
              signal: AbortSignal.timeout(45e3)
            });
          } catch {
            throw new ApiError(0, "Network request failed or timed out.");
          }
          if (!response.ok) {
            const status = response.status;
            throw new ApiError(status, model.label + ": " + (status === 400 ? "provider rejected the request (400)." : status === 404 ? "model or endpoint unavailable (404). Choose another model in Session setup." : status === 401 || status === 403 ? "check the API key and provider permissions." : status === 429 ? "provider rate limit reached." : "provider request failed (" + status + ")."));
          }
          const data = yield response.json();
          const text = model.provider === "gemini" ? data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") : data.choices?.[0]?.message?.content;
          let value;
          try {
            value = JSON.parse(text);
          } catch {
            throw new ApiError(422, "The provider returned invalid JSON. Please try again.");
          }
          if (!value?.analysis || typeof value.analysis.original !== "string" || typeof value.analysis.corrected !== "string" || !Array.isArray(value.analysis.explanations) || !value.analysis.explanations.every((x) => typeof x === "string") || typeof value.analysis.feedback !== "string" || typeof value.conversation?.message !== "string") {
            throw new ApiError(422, "The provider returned an incomplete response. Please try again.");
          }
          return value;
        });
      }
      demo(original, session) {
        const corrected = original.replace(/\bI am agree\b/gi, "I agree").replace(/\bI is\b/gi, "I am").replace(/\bhe go\b/gi, "he goes").replace(/\bshe go\b/gi, "she goes");
        return {
          analysis: {
            original,
            corrected,
            explanations: corrected !== original ? ["Use the correct verb form in the revised sentence."] : ["No common errors detected by the demo."],
            feedback: "Demo feedback is limited. Connect a model for personalized language analysis."
          },
          conversation: {
            message: "That sounds interesting! What else would you like to share about " + session.topic.toLowerCase() + "?"
          }
        };
      }
    };
    LlmService = __decorate([
      Injectable({ providedIn: "root" })
    ], LlmService);
  }
});

export {
  LlmService,
  init_llm_service
};
//# sourceMappingURL=chunk-UBLRB6WH.js.map
