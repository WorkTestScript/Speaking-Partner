import {
  LlmService,
  init_llm_service
} from "./chunk-UBLRB6WH.js";
import {
  DEFAULT_SESSION,
  DEFAULT_SETTINGS,
  init_models
} from "./chunk-DH2DEUI5.js";
import "./chunk-Z2GJXDSQ.js";
import {
  __async,
  __commonJS,
  __spreadProps,
  __spreadValues
} from "./chunk-3FMBEB3S.js";

// src/app/llm.service.spec.ts
var require_llm_service_spec = __commonJS({
  "src/app/llm.service.spec.ts"(exports) {
    init_llm_service();
    init_models();
    describe("LlmService", () => {
      const service = new LlmService();
      const session = __spreadProps(__spreadValues({}, structuredClone(DEFAULT_SESSION)), {
        messages: [{ role: "user", text: "I am agree." }]
      });
      it("returns a separate demo report and conversation", () => __async(null, null, function* () {
        const result = yield service.reply(session, structuredClone(DEFAULT_SETTINGS));
        expect(result.reply.analysis.corrected).toBe("I agree.");
        expect(result.reply.conversation.message.length).toBeGreaterThan(0);
        expect(result.model).toBe("Demo mode");
      }));
      it("uses a configured fallback after a rate limit", () => __async(null, null, function* () {
        const settings = structuredClone(DEFAULT_SETTINGS);
        settings.model = "gemini-3.1-flash-lite";
        settings.keys.gemini = "test";
        settings.keys.groq = "test";
        const reply = {
          analysis: { original: "I am agree.", corrected: "I agree.", explanations: [], feedback: "" },
          conversation: { message: "Why do you agree?" }
        };
        const request = spyOn(window, "fetch").and.returnValues(Promise.resolve(new Response("", { status: 429 })), Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }), { status: 200 })));
        const result = yield service.reply(session, settings);
        expect(request).toHaveBeenCalledTimes(2);
        expect(result.model).toContain("Fallback");
        expect(result.reply.conversation.message).toBe("Why do you agree?");
      }));
      it("reports malformed responses", () => __async(null, null, function* () {
        const settings = structuredClone(DEFAULT_SETTINGS);
        settings.model = "openai/gpt-oss-20b";
        settings.keys.groq = "test";
        spyOn(window, "fetch").and.resolveTo(new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] })));
        yield expectAsync(service.reply(session, settings)).toBeRejectedWithError("The provider returned an incomplete response. Please try again.");
      }));
      it("uses the next configured model when the primary returns 404", () => __async(null, null, function* () {
        const settings = structuredClone(DEFAULT_SETTINGS);
        settings.model = "gemini-3.1-flash-lite";
        settings.keys.gemini = "test";
        settings.keys.groq = "test";
        const reply = {
          analysis: { original: "I am agree.", corrected: "I agree.", explanations: [], feedback: "" },
          conversation: { message: "Why do you agree?" }
        };
        const request = spyOn(window, "fetch").and.returnValues(Promise.resolve(new Response("", { status: 404 })), Promise.resolve(new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify(reply) } }]
        }))));
        const result = yield service.reply(session, settings);
        expect(request).toHaveBeenCalledTimes(2);
        expect(result.model).toContain("GPT-OSS 20B");
        expect(result.model).toContain("Fallback");
      }));
      it("continues through configured models after a 400 response", () => __async(null, null, function* () {
        const settings = structuredClone(DEFAULT_SETTINGS);
        settings.model = "openai/gpt-oss-20b";
        settings.fallback = ["openai/gpt-oss-20b", "gemini-3.1-flash-lite", "openrouter/free"];
        settings.keys = { groq: "test", gemini: "test", openrouter: "test" };
        const reply = {
          analysis: { original: "I am agree.", corrected: "I agree.", explanations: [], feedback: "" },
          conversation: { message: "Why do you agree?" }
        };
        const request = spyOn(window, "fetch").and.returnValues(Promise.resolve(new Response("", { status: 400 })), Promise.resolve(new Response("", { status: 400 })), Promise.resolve(new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify(reply) } }]
        }))));
        const result = yield service.reply(session, settings);
        expect(request).toHaveBeenCalledTimes(3);
        expect(result.model).toContain("OpenRouter");
        expect(result.model).toContain("Fallback");
      }));
      it("uses a fallback when the model returns an incomplete response", () => __async(null, null, function* () {
        const settings = structuredClone(DEFAULT_SETTINGS);
        settings.model = "openai/gpt-oss-20b";
        settings.keys.groq = "test";
        settings.keys.openrouter = "test";
        const reply = {
          analysis: { original: "Hello", corrected: "Hello", explanations: [], feedback: "" },
          conversation: { message: "Hi!" }
        };
        const request = spyOn(window, "fetch").and.returnValues(Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] }))), Promise.resolve(new Response(JSON.stringify({
          choices: [{ message: { content: JSON.stringify(reply) } }]
        }))));
        const result = yield service.reply(session, settings);
        expect(request).toHaveBeenCalledTimes(2);
        expect(result.model).toContain("OpenRouter");
      }));
      it("identifies the unavailable model if no fallback is configured", () => __async(null, null, function* () {
        const settings = structuredClone(DEFAULT_SETTINGS);
        settings.model = "openrouter/free";
        settings.keys.openrouter = "test";
        spyOn(window, "fetch").and.resolveTo(new Response("", { status: 404 }));
        yield expectAsync(service.reply(session, settings)).toBeRejectedWithError(/OpenRouter.*unavailable \(404\)/);
      }));
    });
  }
});
export default require_llm_service_spec();
//# sourceMappingURL=spec-llm.service.spec.js.map
