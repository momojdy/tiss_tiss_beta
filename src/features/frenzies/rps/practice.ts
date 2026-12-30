// Practice amounts stay in hundredths until the session balance is displayed.
export function practiceStake(input: string) {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) return 0;
  const amount = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return Number.isSafeInteger(amount * 2) ? amount : 0;
}

export function practiceChange(outcome: 'win' | 'tie' | 'loss' | 'forfeit', stake: number) {
  return outcome === 'tie' ? 0 : outcome === 'win' ? stake : -stake;
}
