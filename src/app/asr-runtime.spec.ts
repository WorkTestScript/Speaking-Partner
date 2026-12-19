describe('Local speech runtime', () => {
  it('initializes the bundled WASM engine', async () => {
    const worker = new Worker(new URL('../testing/asr-runtime.worker', import.meta.url), { type: 'module' });
    try {
      const result = await new Promise<string>((resolve, reject) => {
        worker.onmessage = event => resolve(event.data);
        worker.onerror = () => reject(new Error('Speech runtime worker failed.'));
        worker.postMessage('start');
      });
      expect(result).toBe('ready');
    } finally {
      worker.terminate();
    }
  }, 60000);
});
