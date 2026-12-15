const millisecondsPerDay = 24 * 60 * 60 * 1000;
export const memberDaysRoute = 'journey-days';

export function readMemberTenure(createdAt?: string | null, now = Date.now()) {
  const joinedAt = createdAt ? new Date(createdAt) : undefined;
  const started = joinedAt?.getTime();
  if (!joinedAt || started === undefined || !Number.isFinite(started) || started > now) return null;
  return { joinedAt, days: Math.floor((now - started) / millisecondsPerDay) };
}
