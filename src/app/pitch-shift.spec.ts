import { shiftPitch } from './pitch-shift';

describe('Pitch adjustment', () => {
  it('leaves neutral pitch unchanged', () => {
    const samples = new Float32Array([0, 0.5, 0, -0.5]);
    expect(shiftPitch(samples, 0)).toBe(samples);
  });
  it('keeps the audio duration when adjusting pitch', () => {
    const samples = Float32Array.from({ length: 24000 }, (_, i) =>
      Math.sin((2 * Math.PI * 220 * i) / 24000),
    );
    const shifted = shiftPitch(samples, 3);
    expect(shifted.length).toBe(samples.length);
    expect(shifted.every(Number.isFinite)).toBeTrue();
    expect(shifted).not.toEqual(samples);
  });
  it('raises the frequency by the requested number of semitones', () => {
    const rate = 24000;
    const samples = Float32Array.from({ length: rate }, (_, i) =>
      Math.sin((2 * Math.PI * 220 * i) / rate),
    );
    const shifted = shiftPitch(samples, 4);
    let crossings = 0;
    for (let i = 2401; i < 21600; i++) {
      if (shifted[i - 1] <= 0 && shifted[i] > 0) crossings++;
    }
    expect(Math.abs(crossings / (19200 / rate) - 220 * Math.pow(2, 4 / 12))).toBeLessThan(2);
  });
});
