/// <reference lib="webworker" />
import { initASRModule } from '@sherpaw/asr';

// Karma serves Angular assets at /, while test bundles live under /base/.
const fetchAsset = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
  if (url.pathname.startsWith('/base/prebuilt/')) {
    url.pathname = url.pathname.replace('/base/prebuilt/', '/prebuilt/');
    return fetchAsset(url, init);
  }
  return fetchAsset(input, init);
};

addEventListener('message', async () => {
  try {
    await initASRModule();
    postMessage('ready');
  } catch {
    postMessage('failed');
  }
});
