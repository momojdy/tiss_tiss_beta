import { birthdayWheelColumns, type BirthdayWheelProps } from './birthdayDate';

export function BirthdayWheel({ value, onChange, c, disabled }: BirthdayWheelProps) {
  return <div data-testid="birthday-wheel" style={{ display: 'flex', gap: 8 }}>
    {birthdayWheelColumns(value, onChange).map(({ label, selected, values, update }) => (
      <label key={label} style={{ flex: 1, color: c.ink, fontSize: 14, display: 'grid', gap: 5 }}>
        {label}
        <select aria-label={label} size={5} value={selected} disabled={disabled} onChange={event => update(Number(event.target.value))}
          style={{ background: c.surface, color: c.ink, borderColor: c.line, borderRadius: 6, fontSize: 16 }}>
          {values.map(option => <option key={option} value={option}>{String(option).padStart(2, '0')}</option>)}
        </select>
      </label>
    ))}
  </div>;
}
