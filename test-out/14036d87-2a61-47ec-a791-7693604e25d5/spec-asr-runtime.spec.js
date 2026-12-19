import {
  __async
} from "./chunk-3FMBEB3S.js";

// src/app/asr-runtime.spec.ts
describe("Local speech runtime", () => {
  it("initializes the bundled WASM engine", () => __async(null, null, function* () {
    const worker = new Worker(new URL("worker-5FAZFVP4.js", import.meta.url), { type: "module" });
    try {
      const result = yield new Promise((resolve, reject) => {
        worker.onmessage = (event) => resolve(event.data);
        worker.onerror = () => reject(new Error("Speech runtime worker failed."));
        worker.postMessage("start");
      });
      expect(result).toBe("ready");
    } finally {
      worker.terminate();
    }
  }), 6e4);
});
//# sourceMappingURL=spec-asr-runtime.spec.js.map
