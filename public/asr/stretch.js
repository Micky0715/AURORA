// 16 kHz mono WSOLA. Align overlapping speech cycles to preserve pitch.
export function stretch(samples, ratio) {
  const hop = 320, radius = 160;
  const result = new Float32Array(Math.ceil(samples.length * ratio));
  result.set(samples.subarray(0, hop * 2));
  for (let offset = hop; offset + 2 * hop <= result.length; offset += hop) {
    const center = Math.round(offset / ratio);
    const last = Math.min(center + radius, samples.length - 2 * hop);
    if (last < 0) break;
    let best = Math.min(center, last), maximum = -Infinity;
    for (let start = Math.max(0, center - radius); start <= last; start++) {
      let dot = 0, power = 1e-8;
      for (let j = 0; j < hop; j += 2) {
        const sample = samples[start + j];
        dot += sample * result[offset + j];
        power += sample * sample;
      }
      const score = dot / Math.sqrt(power);
      if (score > maximum) { maximum = score; best = start; }
    }
    for (let j = 0; j < hop; j++) {
      const mix = j / hop;
      result[offset+j] = result[offset+j] * (1-mix) + samples[best+j] * mix;
      result[offset+hop+j] = samples[best+hop+j];
    }
  }
  return result;
}
