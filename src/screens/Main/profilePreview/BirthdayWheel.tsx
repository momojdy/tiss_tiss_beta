import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { Pill } from './profilePrimitives';
import { dateValue, localDate, wheelDate, type BirthdayWheelProps } from './birthdayDate';

const range = (length: number, start = 1) => Array.from({ length }, (_, index) => start + index);

export function BirthdayWheel({ value, onChange, c, disabled }: BirthdayWheelProps) {
  const [date, setDate] = useState<Date>();
  if (disabled) return null;
  if (!date) return <Pill c={c} label="Choose with date wheel" onPress={() => { Keyboard.dismiss(); setDate(wheelDate(value)); }} />;

  const today = new Date();
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const days = (y: number, m: number) => localDate(y, m + 1, 0).getDate();
  function set(y: number, m: number, d: number) {
    const next = localDate(y, m, Math.min(d, days(y, m)));
    setDate(dateValue(next) > dateValue(today) ? today : next);
  }

  return <View style={{ gap: 10 }}>
    <div style={{ display: 'flex', gap: 8 }}>
      {([
        ['Year', year, range(today.getFullYear()).reverse(), (next: number) => set(next, month, day)],
        ['Month', month, range(year === today.getFullYear() ? today.getMonth() + 1 : 12), (next: number) => set(year, next, day)],
        ['Day', day, range(year === today.getFullYear() && month === today.getMonth() + 1 ? today.getDate() : days(year, month)), (next: number) => set(year, month, next)],
      ] as const).map(([label, selected, values, update]) => (
        <label key={label} style={{ flex: 1, color: c.ink, fontSize: 14, display: 'grid', gap: 5 }}>
          {label}
          <select aria-label={label} size={5} value={selected} onChange={event => update(Number(event.target.value))}
            style={{ background: c.surface, color: c.ink, borderColor: c.line, borderRadius: 6, fontSize: 16 }}>
            {values.map(option => <option key={option} value={option}>{String(option).padStart(2, '0')}</option>)}
          </select>
        </label>
      ))}
    </div>
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <Pill c={c} label="Use selected date" onPress={() => { onChange(dateValue(date)); setDate(undefined); }} />
      <Pill c={c} label="Cancel date wheel" onPress={() => setDate(undefined)} />
    </View>
  </View>;
}
