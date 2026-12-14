import { Text } from 'react-native';

export function PublicBirthday({ monthDay, color }: { monthDay?: string | null; color: string }) {
  if (!monthDay || !/^\d{2}-\d{2}$/.test(monthDay)) return null;
  const date = new Date('2000-' + monthDay + 'T12:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(5, 10) !== monthDay) return null;

  const label = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
  return <Text testID="public-profile-birthday" style={{ color }}>Birthday · {label}</Text>;
}
