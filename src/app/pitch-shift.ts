// Resample for pitch, then restore duration using waveform-aligned overlap/add.
export function shiftPitch(samples: Float32Array, semitones: number): Float32Array {
  if (!semitones || samples.length < 2048) return samples;
  const ratio = Math.pow(2, semitones / 12);
  const resampled = new Float32Array(Math.round(samples.length / ratio));
  for (let i = 0; i < resampled.length; i++) {
    const position = i * ratio;
    const low = Math.floor(position);
    const fraction = position - low;
    resampled[i] = (samples[low] ?? 0) * (1 - fraction) + (samples[low + 1] ?? 0) * fraction;
  }
  const grain = 1024;
  const hop = grain / 2;
  if (resampled.length < grain) return samples;
  const output = new Float32Array(samples.length);
  output.set(resampled.subarray(0, grain));
  const fade = Float32Array.from({ length: hop }, (_, i) =>
    0.5 - 0.5 * Math.cos(Math.PI * i / hop),
  );
  let previous = 0;
  const lastStart = resampled.length - grain;
  for (let out = hop; out < output.length; out += hop) {
    const expected = Math.round(out / ratio);
    const center = Math.max(0, Math.min(expected, lastStart));
    let best = center;
    let bestScore = -Infinity;
    const score = (candidate: number) => {
      let cross = 0, a = 0, b = 0;
      for (let i = 0; i < hop; i += 4) {
        const x = resampled[previous + hop + i] || 0;
        const y = resampled[candidate + i] || 0;
        cross += x * y;
        a += x * x;
        b += y * y;
      }
      return cross / Math.sqrt(a * b + 1e-12);
    };
    const start = Math.max(0, center - 160);
    const end = Math.min(lastStart, center + 160);
    for (let candidate = start; candidate <= end; candidate += 4) {
      const value = score(candidate);
      if (value > bestScore) { best = candidate; bestScore = value; }
    }
    const coarse = best;
    for (let candidate = Math.max(start, coarse - 3); candidate <= Math.min(end, coarse + 3); candidate++) {
      const value = score(candidate);
      if (value > bestScore) { best = candidate; bestScore = value; }
    }
    for (let i = 0; i < grain && out + i < output.length; i++) {
      const sample = resampled[best + i] || 0;
      if (i < hop) output[out + i] = output[out + i] * (1 - fade[i]) + sample * fade[i];
      else output[out + i] = sample;
    }
    previous = best;
  }
  return output;
}
