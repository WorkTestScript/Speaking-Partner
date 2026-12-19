// node_modules/@sherpaw/asr/dist/index.js
function freeConfig(config, Module) {
  if ("buffer" in config) Module._free(config.buffer);
  if ("config" in config) freeConfig(config.config, Module);
  if ("transducer" in config) freeConfig(config.transducer, Module);
  if ("paraformer" in config) freeConfig(config.paraformer, Module);
  if ("zipformer2Ctc" in config) freeConfig(config.zipformer2Ctc, Module);
  if ("feat" in config) freeConfig(config.feat, Module);
  if ("model" in config) freeConfig(config.model, Module);
  if ("nemoCtc" in config) freeConfig(config.nemoCtc, Module);
  if ("toneCtc" in config) freeConfig(config.toneCtc, Module);
  if ("whisper" in config) freeConfig(config.whisper, Module);
  if ("fireRedAsr" in config) freeConfig(config.fireRedAsr, Module);
  if ("dolphin" in config) freeConfig(config.dolphin, Module);
  if ("zipformerCtc" in config) freeConfig(config.zipformerCtc, Module);
  if ("wenetCtc" in config) freeConfig(config.wenetCtc, Module);
  if ("omnilingual" in config) freeConfig(config.omnilingual, Module);
  if ("medasr" in config) freeConfig(config.medasr, Module);
  if ("fireRedAsrCtc" in config) freeConfig(config.fireRedAsrCtc, Module);
  if ("qwen3Asr" in config) freeConfig(config.qwen3Asr, Module);
  if ("cohereTranscribe" in config) freeConfig(config.cohereTranscribe, Module);
  if ("funasrNano" in config) freeConfig(config.funasrNano, Module);
  if ("moonshine" in config) freeConfig(config.moonshine, Module);
  if ("tdnn" in config) freeConfig(config.tdnn, Module);
  if ("senseVoice" in config) freeConfig(config.senseVoice, Module);
  if ("canary" in config) freeConfig(config.canary, Module);
  if ("lm" in config) freeConfig(config.lm, Module);
  if ("ctcFstDecoder" in config) freeConfig(config.ctcFstDecoder, Module);
  if ("hr" in config) freeConfig(config.hr, Module);
  Module._free(config.ptr);
}
function initSherpaOnnxOnlineTransducerModelConfig(config, Module) {
  const encoderLen = Module.lengthBytesUTF8(config.encoder || "") + 1;
  const decoderLen = Module.lengthBytesUTF8(config.decoder || "") + 1;
  const joinerLen = Module.lengthBytesUTF8(config.joiner || "") + 1;
  const n = encoderLen + decoderLen + joinerLen;
  const buffer = Module._malloc(n);
  const len = 12;
  const ptr = Module._malloc(len);
  let offset = 0;
  Module.stringToUTF8(config.encoder || "", buffer + offset, encoderLen);
  offset += encoderLen;
  Module.stringToUTF8(config.decoder || "", buffer + offset, decoderLen);
  offset += decoderLen;
  Module.stringToUTF8(config.joiner || "", buffer + offset, joinerLen);
  offset = 0;
  Module.setValue(ptr, buffer + offset, "i8*");
  offset += encoderLen;
  Module.setValue(ptr + 4, buffer + offset, "i8*");
  offset += decoderLen;
  Module.setValue(ptr + 8, buffer + offset, "i8*");
  return {
    buffer,
    ptr,
    len
  };
}
function initSherpaOnnxOnlineParaformerModelConfig(config, Module) {
  const encoderLen = Module.lengthBytesUTF8(config.encoder || "") + 1;
  const decoderLen = Module.lengthBytesUTF8(config.decoder || "") + 1;
  const n = encoderLen + decoderLen;
  const buffer = Module._malloc(n);
  const len = 8;
  const ptr = Module._malloc(len);
  let offset = 0;
  Module.stringToUTF8(config.encoder || "", buffer + offset, encoderLen);
  offset += encoderLen;
  Module.stringToUTF8(config.decoder || "", buffer + offset, decoderLen);
  offset = 0;
  Module.setValue(ptr, buffer + offset, "i8*");
  offset += encoderLen;
  Module.setValue(ptr + 4, buffer + offset, "i8*");
  return {
    buffer,
    ptr,
    len
  };
}
function initSherpaOnnxOnlineZipformer2CtcModelConfig(config, Module) {
  const n = Module.lengthBytesUTF8(config.model || "") + 1;
  const buffer = Module._malloc(n);
  const len = 4;
  const ptr = Module._malloc(len);
  Module.stringToUTF8(config.model || "", buffer, n);
  Module.setValue(ptr, buffer, "i8*");
  return {
    buffer,
    ptr,
    len
  };
}
function initSherpaOnnxOnlineNemoCtcModelConfig(config, Module) {
  const n = Module.lengthBytesUTF8(config.model || "") + 1;
  const buffer = Module._malloc(n);
  const len = 4;
  const ptr = Module._malloc(len);
  Module.stringToUTF8(config.model || "", buffer, n);
  Module.setValue(ptr, buffer, "i8*");
  return {
    buffer,
    ptr,
    len
  };
}
function initSherpaOnnxOnlineToneCtcModelConfig(config, Module) {
  const n = Module.lengthBytesUTF8(config.model || "") + 1;
  const buffer = Module._malloc(n);
  const len = 4;
  const ptr = Module._malloc(len);
  Module.stringToUTF8(config.model || "", buffer, n);
  Module.setValue(ptr, buffer, "i8*");
  return {
    buffer,
    ptr,
    len
  };
}
function initSherpaOnnxOnlineModelConfig(config, Module) {
  if (!("transducer" in config)) config.transducer = {
    encoder: "",
    decoder: "",
    joiner: ""
  };
  if (!("paraformer" in config)) config.paraformer = {
    encoder: "",
    decoder: ""
  };
  if (!("zipformer2Ctc" in config)) config.zipformer2Ctc = { model: "" };
  if (!("nemoCtc" in config)) config.nemoCtc = { model: "" };
  if (!("toneCtc" in config)) config.toneCtc = { model: "" };
  if (!("tokensBuf" in config)) config.tokensBuf = "";
  if (!("tokensBufSize" in config)) config.tokensBufSize = 0;
  const transducer = initSherpaOnnxOnlineTransducerModelConfig(config.transducer, Module);
  const paraformer = initSherpaOnnxOnlineParaformerModelConfig(config.paraformer, Module);
  const zipformer2Ctc = initSherpaOnnxOnlineZipformer2CtcModelConfig(config.zipformer2Ctc, Module);
  const nemoCtc = initSherpaOnnxOnlineNemoCtcModelConfig(config.nemoCtc, Module);
  const toneCtc = initSherpaOnnxOnlineToneCtcModelConfig(config.toneCtc, Module);
  const len = transducer.len + paraformer.len + zipformer2Ctc.len + 36 + nemoCtc.len + toneCtc.len;
  const ptr = Module._malloc(len);
  let offset = 0;
  Module._CopyHeap(transducer.ptr, transducer.len, ptr + offset);
  offset += transducer.len;
  Module._CopyHeap(paraformer.ptr, paraformer.len, ptr + offset);
  offset += paraformer.len;
  Module._CopyHeap(zipformer2Ctc.ptr, zipformer2Ctc.len, ptr + offset);
  offset += zipformer2Ctc.len;
  const tokensLen = Module.lengthBytesUTF8(config.tokens || "") + 1;
  const providerLen = Module.lengthBytesUTF8(config.provider || "cpu") + 1;
  const modelTypeLen = Module.lengthBytesUTF8(config.modelType || "") + 1;
  const modelingUnitLen = Module.lengthBytesUTF8(config.modelingUnit || "") + 1;
  const bpeVocabLen = Module.lengthBytesUTF8(config.bpeVocab || "") + 1;
  const tokensBufLen = Module.lengthBytesUTF8(config.tokensBuf || "") + 1;
  const bufferLen = tokensLen + providerLen + modelTypeLen + modelingUnitLen + bpeVocabLen + tokensBufLen;
  const buffer = Module._malloc(bufferLen);
  offset = 0;
  Module.stringToUTF8(config.tokens || "", buffer, tokensLen);
  offset += tokensLen;
  Module.stringToUTF8(config.provider || "cpu", buffer + offset, providerLen);
  offset += providerLen;
  Module.stringToUTF8(config.modelType || "", buffer + offset, modelTypeLen);
  offset += modelTypeLen;
  Module.stringToUTF8(config.modelingUnit || "", buffer + offset, modelingUnitLen);
  offset += modelingUnitLen;
  Module.stringToUTF8(config.bpeVocab || "", buffer + offset, bpeVocabLen);
  offset += bpeVocabLen;
  Module.stringToUTF8(config.tokensBuf || "", buffer + offset, tokensBufLen);
  offset += tokensBufLen;
  offset = transducer.len + paraformer.len + zipformer2Ctc.len;
  Module.setValue(ptr + offset, buffer, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.numThreads || 1, "i32");
  offset += 4;
  Module.setValue(ptr + offset, buffer + tokensLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.debug ?? 1, "i32");
  offset += 4;
  Module.setValue(ptr + offset, buffer + tokensLen + providerLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, buffer + tokensLen + providerLen + modelTypeLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, buffer + tokensLen + providerLen + modelTypeLen + modelingUnitLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, buffer + tokensLen + providerLen + modelTypeLen + modelingUnitLen + bpeVocabLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.tokensBufSize || 0, "i32");
  offset += 4;
  Module._CopyHeap(nemoCtc.ptr, nemoCtc.len, ptr + offset);
  offset += nemoCtc.len;
  Module._CopyHeap(toneCtc.ptr, toneCtc.len, ptr + offset);
  offset += toneCtc.len;
  return {
    buffer,
    ptr,
    len,
    transducer,
    paraformer,
    zipformer2Ctc,
    nemoCtc,
    toneCtc
  };
}
function initSherpaOnnxFeatureConfig(config, Module) {
  const len = 8;
  const ptr = Module._malloc(len);
  Module.setValue(ptr, config.sampleRate || 16e3, "i32");
  Module.setValue(ptr + 4, config.featureDim || 80, "i32");
  return {
    ptr,
    len
  };
}
function initSherpaOnnxHomophoneReplacerConfig(config, Module) {
  const len = 12;
  const ptr = Module._malloc(len);
  const dictDir = "";
  const dictDirLen = Module.lengthBytesUTF8(dictDir) + 1;
  const lexiconLen = Module.lengthBytesUTF8(config.lexicon || "") + 1;
  const ruleFstsLen = Module.lengthBytesUTF8(config.ruleFsts || "") + 1;
  const bufferLen = dictDirLen + lexiconLen + ruleFstsLen;
  const buffer = Module._malloc(bufferLen);
  let offset = 0;
  Module.stringToUTF8(dictDir, buffer + offset, dictDirLen);
  offset += dictDirLen;
  Module.stringToUTF8(config.lexicon || "", buffer + offset, lexiconLen);
  offset += lexiconLen;
  Module.stringToUTF8(config.ruleFsts || "", buffer + offset, ruleFstsLen);
  offset += ruleFstsLen;
  Module.setValue(ptr, buffer, "i8*");
  Module.setValue(ptr + 4, buffer + dictDirLen, "i8*");
  Module.setValue(ptr + 8, buffer + dictDirLen + lexiconLen, "i8*");
  return {
    ptr,
    len,
    buffer
  };
}
function initSherpaOnnxOnlineCtcFstDecoderConfig(config, Module) {
  const len = 8;
  const ptr = Module._malloc(len);
  const graphLen = Module.lengthBytesUTF8(config.graph || "") + 1;
  const buffer = Module._malloc(graphLen);
  Module.stringToUTF8(config.graph, buffer, graphLen);
  Module.setValue(ptr, buffer, "i8*");
  Module.setValue(ptr + 4, config.maxActive || 3e3, "i32");
  return {
    ptr,
    len,
    buffer
  };
}
function initSherpaOnnxOnlineRecognizerConfig(config, Module) {
  if (!("featConfig" in config)) config.featConfig = {
    sampleRate: 16e3,
    featureDim: 80
  };
  if (!("ctcFstDecoderConfig" in config)) config.ctcFstDecoderConfig = {
    graph: "",
    maxActive: 3e3
  };
  if (!("hotwordsBuf" in config)) config.hotwordsBuf = "";
  if (!("hotwordsBufSize" in config)) config.hotwordsBufSize = 0;
  if (!("hr" in config)) config.hr = {
    lexicon: "",
    ruleFsts: ""
  };
  const feat = initSherpaOnnxFeatureConfig(config.featConfig, Module);
  const model = initSherpaOnnxOnlineModelConfig(config.modelConfig, Module);
  const ctcFstDecoder = initSherpaOnnxOnlineCtcFstDecoderConfig(config.ctcFstDecoderConfig, Module);
  const hr = initSherpaOnnxHomophoneReplacerConfig(config.hr, Module);
  const len = feat.len + model.len + 32 + ctcFstDecoder.len + 20 + hr.len;
  const ptr = Module._malloc(len);
  let offset = 0;
  Module._CopyHeap(feat.ptr, feat.len, ptr + offset);
  offset += feat.len;
  Module._CopyHeap(model.ptr, model.len, ptr + offset);
  offset += model.len;
  const decodingMethodLen = Module.lengthBytesUTF8(config.decodingMethod || "greedy_search") + 1;
  const hotwordsFileLen = Module.lengthBytesUTF8(config.hotwordsFile || "") + 1;
  const ruleFstsFileLen = Module.lengthBytesUTF8(config.ruleFsts || "") + 1;
  const ruleFarsFileLen = Module.lengthBytesUTF8(config.ruleFars || "") + 1;
  const hotwordsBufLen = Module.lengthBytesUTF8(config.hotwordsBuf || "") + 1;
  const bufferLen = decodingMethodLen + hotwordsFileLen + ruleFstsFileLen + ruleFarsFileLen + hotwordsBufLen;
  const buffer = Module._malloc(bufferLen);
  offset = 0;
  Module.stringToUTF8(config.decodingMethod || "greedy_search", buffer, decodingMethodLen);
  offset += decodingMethodLen;
  Module.stringToUTF8(config.hotwordsFile || "", buffer + offset, hotwordsFileLen);
  offset += hotwordsFileLen;
  Module.stringToUTF8(config.ruleFsts || "", buffer + offset, ruleFstsFileLen);
  offset += ruleFstsFileLen;
  Module.stringToUTF8(config.ruleFars || "", buffer + offset, ruleFarsFileLen);
  offset += ruleFarsFileLen;
  Module.stringToUTF8(config.hotwordsBuf || "", buffer + offset, hotwordsBufLen);
  offset += hotwordsBufLen;
  offset = feat.len + model.len;
  Module.setValue(ptr + offset, buffer, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.maxActivePaths || 4, "i32");
  offset += 4;
  Module.setValue(ptr + offset, config.enableEndpoint || 0, "i32");
  offset += 4;
  Module.setValue(ptr + offset, config.rule1MinTrailingSilence || 2.4, "float");
  offset += 4;
  Module.setValue(ptr + offset, config.rule2MinTrailingSilence || 1.2, "float");
  offset += 4;
  Module.setValue(ptr + offset, config.rule3MinUtteranceLength || 20, "float");
  offset += 4;
  Module.setValue(ptr + offset, buffer + decodingMethodLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.hotwordsScore || 1.5, "float");
  offset += 4;
  Module._CopyHeap(ctcFstDecoder.ptr, ctcFstDecoder.len, ptr + offset);
  offset += ctcFstDecoder.len;
  Module.setValue(ptr + offset, buffer + decodingMethodLen + hotwordsFileLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, buffer + decodingMethodLen + hotwordsFileLen + ruleFstsFileLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.blankPenalty || 0, "float");
  offset += 4;
  Module.setValue(ptr + offset, buffer + decodingMethodLen + hotwordsFileLen + ruleFstsFileLen + ruleFarsFileLen, "i8*");
  offset += 4;
  Module.setValue(ptr + offset, config.hotwordsBufSize || 0, "i32");
  offset += 4;
  Module._CopyHeap(hr.ptr, hr.len, ptr + offset);
  offset += hr.len;
  return {
    buffer,
    ptr,
    len,
    feat,
    model,
    ctcFstDecoder,
    hr
  };
}
var OnlineRecognizerTypes = {
  Transducer: 0,
  Paraformer: 1,
  Zipformer2CTC: 2,
  NemoCTC: 3,
  ToneCTC: 4
};
function createOnlineRecognizerConfig(type = OnlineRecognizerTypes.Transducer, overrides) {
  const onlineTransducerModelConfig = {
    encoder: "",
    decoder: "",
    joiner: ""
  };
  const onlineParaformerModelConfig = {
    encoder: "",
    decoder: ""
  };
  const onlineZipformer2CtcModelConfig = { model: "" };
  const onlineNemoCtcModelConfig = { model: "" };
  const onlineToneCtcModelConfig = { model: "" };
  switch (type) {
    case 0:
      onlineTransducerModelConfig.encoder = "./encoder.onnx";
      onlineTransducerModelConfig.decoder = "./decoder.onnx";
      onlineTransducerModelConfig.joiner = "./joiner.onnx";
      break;
    case 1:
      onlineParaformerModelConfig.encoder = "./encoder.onnx";
      onlineParaformerModelConfig.decoder = "./decoder.onnx";
      break;
    case 2:
      onlineZipformer2CtcModelConfig.model = "./encoder.onnx";
      break;
    case 3:
      onlineNemoCtcModelConfig.model = "./nemo-ctc.onnx";
      break;
    case 4:
      onlineToneCtcModelConfig.model = "./tone-ctc.onnx";
      break;
  }
  const recognizerConfig = {
    type,
    featConfig: {
      sampleRate: 16e3,
      featureDim: 80
    },
    modelConfig: {
      transducer: onlineTransducerModelConfig,
      paraformer: onlineParaformerModelConfig,
      zipformer2Ctc: onlineZipformer2CtcModelConfig,
      nemoCtc: onlineNemoCtcModelConfig,
      toneCtc: onlineToneCtcModelConfig,
      tokens: "./tokens.txt",
      numThreads: 1,
      provider: "cpu",
      debug: 1,
      modelType: "",
      modelingUnit: "cjkchar",
      bpeVocab: ""
    },
    decodingMethod: "greedy_search",
    maxActivePaths: 4,
    enableEndpoint: 1,
    rule1MinTrailingSilence: 2.4,
    rule2MinTrailingSilence: 1.2,
    rule3MinUtteranceLength: 20,
    hotwordsFile: "",
    hotwordsScore: 1.5,
    ctcFstDecoderConfig: {
      graph: "",
      maxActive: 3e3
    },
    ruleFsts: "",
    ruleFars: ""
  };
  return {
    ...recognizerConfig,
    ...overrides,
    type,
    featConfig: {
      ...recognizerConfig.featConfig,
      ...overrides?.featConfig
    },
    modelConfig: {
      ...recognizerConfig.modelConfig,
      ...overrides?.modelConfig,
      transducer: {
        ...recognizerConfig.modelConfig.transducer,
        ...overrides?.modelConfig?.transducer
      },
      paraformer: {
        ...recognizerConfig.modelConfig.paraformer,
        ...overrides?.modelConfig?.paraformer
      },
      zipformer2Ctc: {
        ...recognizerConfig.modelConfig.zipformer2Ctc,
        ...overrides?.modelConfig?.zipformer2Ctc
      },
      nemoCtc: {
        ...recognizerConfig.modelConfig.nemoCtc,
        ...overrides?.modelConfig?.nemoCtc
      },
      toneCtc: {
        ...recognizerConfig.modelConfig.toneCtc,
        ...overrides?.modelConfig?.toneCtc
      }
    },
    ctcFstDecoderConfig: {
      ...recognizerConfig.ctcFstDecoderConfig,
      ...overrides?.ctcFstDecoderConfig
    }
  };
}
function createOnlineRecognizer(Module, myConfig) {
  return new OnlineRecognizer(myConfig ? createOnlineRecognizerConfig(myConfig.type ?? OnlineRecognizerTypes.Transducer, myConfig) : createOnlineRecognizerConfig(), Module);
}
var OnlineStream = class {
  constructor(handle, Module) {
    this.handle = handle;
    this.pointer = null;
    this.n = 0;
    this.Module = Module;
  }
  free() {
    if (this.handle) {
      this.Module._SherpaOnnxDestroyOnlineStream(this.handle);
      this.handle = null;
      this.Module._free(this.pointer);
      this.pointer = null;
      this.n = 0;
    }
  }
  /**
  * @param sampleRate {Number}
  * @param samples {Float32Array} Containing samples in the range [-1, 1]
  */
  acceptWaveform(sampleRate, samples) {
    if (this.n < samples.length) {
      this.Module._free(this.pointer);
      this.pointer = this.Module._malloc(samples.length * samples.BYTES_PER_ELEMENT);
      this.n = samples.length;
    }
    this.Module.HEAPF32.set(samples, this.pointer / samples.BYTES_PER_ELEMENT);
    this.Module._SherpaOnnxOnlineStreamAcceptWaveform(this.handle, sampleRate, this.pointer, samples.length);
  }
  inputFinished() {
    this.Module._SherpaOnnxOnlineStreamInputFinished(this.handle);
  }
  /**
  * @param key {String} The option name
  * @param value {String} The option value
  */
  setOption(key, value) {
    const keyLen = this.Module.lengthBytesUTF8(key) + 1;
    const valueLen = this.Module.lengthBytesUTF8(value) + 1;
    const pKey = this.Module._malloc(keyLen);
    const pValue = this.Module._malloc(valueLen);
    this.Module.stringToUTF8(key, pKey, keyLen);
    this.Module.stringToUTF8(value, pValue, valueLen);
    this.Module._SherpaOnnxOnlineStreamSetOption(this.handle, pKey, pValue);
    this.Module._free(pKey);
    this.Module._free(pValue);
  }
  /**
  * @param key {string} The option name
  * @returns {string} The option value, or empty string if not set
  */
  getOption(key) {
    const keyLen = this.Module.lengthBytesUTF8(key) + 1;
    const pKey = this.Module._malloc(keyLen);
    this.Module.stringToUTF8(key, pKey, keyLen);
    const pValue = this.Module._SherpaOnnxOnlineStreamGetOption(this.handle, pKey);
    const value = this.Module.UTF8ToString(pValue);
    this.Module._free(pKey);
    return value;
  }
};
var OnlineRecognizer = class {
  constructor(configObj, Module) {
    this.config = configObj;
    const config = initSherpaOnnxOnlineRecognizerConfig(configObj, Module);
    const handle = Module._SherpaOnnxCreateOnlineRecognizer(config.ptr);
    freeConfig(config, Module);
    if (!handle) throw new Error("Failed to create the online recognizer. Check the model files and recognizer type.");
    this.handle = handle;
    this.Module = Module;
  }
  free() {
    this.Module._SherpaOnnxDestroyOnlineRecognizer(this.handle);
    this.handle = 0;
  }
  createStream() {
    return new OnlineStream(this.Module._SherpaOnnxCreateOnlineStream(this.handle), this.Module);
  }
  isReady(stream2) {
    return this.Module._SherpaOnnxIsOnlineStreamReady(this.handle, stream2.handle) === 1;
  }
  decode(stream2) {
    this.Module._SherpaOnnxDecodeOnlineStream(this.handle, stream2.handle);
  }
  isEndpoint(stream2) {
    return this.Module._SherpaOnnxOnlineStreamIsEndpoint(this.handle, stream2.handle) === 1;
  }
  reset(stream2) {
    this.Module._SherpaOnnxOnlineStreamReset(this.handle, stream2.handle);
  }
  getResult(stream2) {
    const r = this.Module._SherpaOnnxGetOnlineStreamResultAsJson(this.handle, stream2.handle);
    const jsonStr = this.Module.UTF8ToString(r);
    const ans = JSON.parse(jsonStr);
    this.Module._SherpaOnnxDestroyOnlineStreamResultJson(r);
    return ans;
  }
};
async function initASRModule() {
  const prebuiltASRModule = await import("./chunk-P4HTIGQW.js");
  const init2 = prebuiltASRModule.default ?? prebuiltASRModule;
  const wasmUrl = new URL("./prebuilt/asr.wasm", import.meta.url).toString();
  return await init2({ locateFile: () => wasmUrl });
}

// node_modules/@sherpaw/preloader/dist/index.js
var urlAlphabet = "useandom-26T198340PX75pxJACKVERYMINDBUSHWOLF_GQZbfghjklqvwyzrict";
var nanoid = (size = 21) => {
  let id = "";
  let i = size | 0;
  while (i--) id += urlAlphabet[Math.random() * 64 | 0];
  return id;
};
function dataToBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  return new TextEncoder().encode(String(data));
}
function loadData(options) {
  const { module, metadata, data, parent = "/", dependencyId = `load_data_${nanoid()}` } = options;
  function createDataFiles() {
    const bytes = dataToBytes(data);
    for (const { filename, start, end } of metadata.files) {
      const data$1 = bytes.subarray(start, end);
      module.FS_createDataFile(parent, filename, data$1, true, true, true);
    }
    module.removeRunDependency(dependencyId);
  }
  module.addRunDependency(dependencyId);
  if (module.calledRun) createDataFiles();
  else {
    if (!module.preRun) module.preRun = [];
    module.preRun.push(createDataFiles);
  }
}

// src/app/asr.worker.ts
var base = "https://huggingface.co/moeru-ai/sherpaw-x-asr-zh-en-480ms-int8/resolve/d9ab70a45493b97ae76e08574fcbc5ad0c5d0039/install/bin/wasm/";
var recognizer;
var stream;
var lines = [];
async function modelData() {
  const url = base + "preload.data";
  let cache;
  try {
    cache = await caches.open("speaking-partner-asr-v1");
  } catch {
  }
  const cached = await cache?.match(url);
  if (cached) {
    postMessage({ type: "progress", text: "Loading cached speech model\u2026" });
    return cached.arrayBuffer();
  }
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error("Speech model download failed.");
  const reader = response.body.getReader();
  const total = 169227953;
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (; ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    if (offset + value.length > total) throw new Error("Unexpected model size.");
    bytes.set(value, offset);
    offset += value.length;
    postMessage({
      type: "progress",
      text: "Downloading speech model " + Math.round(offset / total * 100) + "%"
    });
  }
  if (offset !== total) throw new Error("Incomplete speech model.");
  if (cache) {
    try {
      await cache.put(url, new Response(bytes.buffer));
    } catch {
    }
  }
  return bytes.buffer;
}
async function init() {
  if (!recognizer) {
    const [module, metadataResponse, data] = await Promise.all([
      initASRModule().catch(() => {
        throw new Error("The local speech engine could not load. Reload the page and try again.");
      }),
      fetch(base + "preload.js.metadata").catch(() => {
        throw new Error("Could not reach the speech model host. Check your connection and try again.");
      }),
      modelData().catch(() => {
        throw new Error("Could not download or read the speech model. Check your connection and available browser storage, then retry.");
      })
    ]);
    if (!metadataResponse.ok) throw new Error("Speech model metadata is unavailable. Please try again.");
    try {
      const metadata = await metadataResponse.json();
      loadData({ module, metadata, data });
      recognizer = createOnlineRecognizer(module, {
        modelConfig: {
          transducer: {
            encoder: "./encoder.onnx",
            decoder: "./decoder.onnx",
            joiner: "./joiner.onnx"
          },
          tokens: "./tokens.txt",
          numThreads: 1,
          debug: 0,
          modelType: "zipformer2"
        },
        featConfig: { sampleRate: 16e3, featureDim: 80 },
        enableEndpoint: 1
      });
    } catch {
      throw new Error("The speech model could not initialize in this browser. Reload the page and try again.");
    }
  }
  stream?.free();
  stream = recognizer.createStream();
  lines = [];
  postMessage({ type: "ready" });
}
addEventListener("message", async ({ data }) => {
  try {
    if (data.type === "init") await init();
    if (data.type === "samples" && recognizer && stream) {
      stream.acceptWaveform(16e3, data.samples);
      while (recognizer.isReady(stream)) recognizer.decode(stream);
      const text = recognizer.getResult(stream).text || "";
      postMessage({ type: "text", text: [...lines, text].filter(Boolean).join(" ") });
      if (recognizer.isEndpoint(stream)) {
        if (text) lines.push(text);
        recognizer.reset(stream);
      }
    }
    if (data.type === "stop" && stream) {
      stream.free();
      stream = void 0;
    }
  } catch (error) {
    postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Speech recognition failed. Please try again."
    });
  }
});
//# sourceMappingURL=worker-IOA6FSUG.js.map
