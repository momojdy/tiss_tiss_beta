export type Move = 'rock' | 'paper' | 'scissors';

// Frame zero is the closed fist. Only paper and scissors unfold.
const offsets = { paper: 0, scissors: 12 };
export function frameFor(move: Move | null, step: number) {
  return move && move !== 'rock' && step > 0 ? offsets[move] + step : 0;
}

// All three strokes use one native value, in units of hand height.
export const beats = [
  { count: '3', peak: .09 },
  { count: '2', peak: .105 },
  { count: '1', peak: .12 },
] as const;

export const frameDelay = 30;
export const steps = 12;
