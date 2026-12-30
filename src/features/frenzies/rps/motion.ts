export type Move = 'rock' | 'paper' | 'scissors';

// Frame zero is the closed fist. Only paper and scissors unfold.
const offsets = { paper: 0, scissors: 12 };
export function frameFor(move: Move | null, step: number) {
  return move && move !== 'rock' && step > 0 ? offsets[move] + step : 0;
}

const beat = 390;
const form = 300;
const settle = 160;
export const revealDuration = beat * 3 + form + settle;
export const returnDuration = form;

export function sampleMotion(ms: number, returning = false) {
  if (returning) {
    const progress = Math.min(1, ms / form);
    return { step: 12 - Math.round(progress * 12), count: '', travel: 0, tilt: 0 };
  }
  if (ms >= revealDuration) return { step: 12, count: '', travel: 0, tilt: 0 };
  const index = Math.floor(ms / beat);
  if (index < 3) {
    const t = (ms % beat) / beat;
    // Draw back, drive toward center, recoil. The last beat is strongest.
    const pump = Math.sin(Math.PI * t) ** 2 * (0.68 + index * 0.16);
    return { step: 0, count: String(3 - index), travel: pump * .21 - .065 * Math.sin(2 * Math.PI * t), tilt: pump * 10 - 4 * Math.sin(2 * Math.PI * t) };
  }
  const progress = Math.min(1, (ms - beat * 3) / form);
  const bounce = Math.sin(Math.PI * progress);
  return {
    step: Math.round(progress * 12),
    count: '',
    travel: .075 * bounce ** 2 - .025 * Math.sin(Math.PI * Math.min(1, Math.max(0, ms - beat * 3 - form) / settle)),
    tilt: 4 * bounce,
  };
}
