// node_modules/@sherpaw/asr/dist/index.js
async function initASRModule() {
  const prebuiltASRModule = await import("./chunk-P4HTIGQW.js");
  const init = prebuiltASRModule.default ?? prebuiltASRModule;
  const wasmUrl = new URL("./prebuilt/asr.wasm", import.meta.url).toString();
  return await init({ locateFile: () => wasmUrl });
}

// src/testing/asr-runtime.worker.ts
var fetchAsset = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
  if (url.pathname.startsWith("/base/prebuilt/")) {
    url.pathname = url.pathname.replace("/base/prebuilt/", "/prebuilt/");
    return fetchAsset(url, init);
  }
  return fetchAsset(input, init);
};
addEventListener("message", async () => {
  try {
    await initASRModule();
    postMessage("ready");
  } catch {
    postMessage("failed");
  }
});
//# sourceMappingURL=worker-5FAZFVP4.js.map
