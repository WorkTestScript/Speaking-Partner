import {
  init_word_diff_pipe,
  wordDiff
} from "./chunk-BN7YGP6F.js";
import {
  DEFAULT_SESSION,
  hydrateCorrections,
  init_models
} from "./chunk-DH2DEUI5.js";
import "./chunk-Z2GJXDSQ.js";
import "./chunk-3FMBEB3S.js";

// src/app/word-diff.pipe.spec.ts
init_models();
init_word_diff_pipe();
describe("wordDiff", () => {
  it("marks removed words and preserves the corrected sentence", () => {
    const diff = wordDiff("I am agree.", "I agree.");
    expect(diff.original.filter((p) => p.kind === "changed").map((p) => p.text).join("")).toContain("am");
    expect(diff.corrected.map((p) => p.text).join("")).toBe("I agree.");
  });
  it("marks insertion locations", () => {
    const diff = wordDiff("I went shop.", "I went to the shop.");
    expect(diff.original.some((p) => p.kind === "missing")).toBeTrue();
    expect(diff.corrected.filter((p) => p.kind === "changed").map((p) => p.text).join("")).toContain("to");
  });
  it("preserves unchanged Unicode text and punctuation", () => {
    const diff = wordDiff("Caf\xE9 \u2014 d\xE9j\xE0 vu!", "Caf\xE9 \u2014 d\xE9j\xE0 vu!");
    expect(diff.original).toEqual([{ text: "Caf\xE9 \u2014 d\xE9j\xE0 vu!", kind: "same" }]);
    expect(diff.corrected).toEqual(diff.original);
  });
  it("restores the latest correction for older sessions", () => {
    const session = structuredClone(DEFAULT_SESSION);
    session.messages = [{ role: "user", text: "I am agree." }, { role: "assistant", text: "Hello!" }];
    session.report = { original: "I am agree.", corrected: "I agree.", explanations: [], feedback: "" };
    expect(hydrateCorrections(session).messages[0].correction).toEqual(session.report);
  });
});
//# sourceMappingURL=spec-word-diff.pipe.spec.js.map
