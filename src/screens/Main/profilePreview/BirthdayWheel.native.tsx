import { useState } from 'react';
import { Keyboard, Platform, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pill } from './profilePrimitives';
import { dateValue, localDate, wheelDate, type BirthdayWheelProps } from './birthdayDate';

export function BirthdayWheel({ value, onChange, c, dark, disabled }: BirthdayWheelProps) {
  const [date, setDate] = useState<Date>();
  function open() {
    if (disabled) return;
    Keyboard.dismiss();
    const seed = wheelDate(value);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: seed, mode: 'date', display: 'spinner', maximumDate: new Date(), minimumDate: localDate(1, 1, 1),
        onValueChange: (_, selected) => onChange(dateValue(selected)),
      });
      return;
    }
    setDate(seed);
  }
  if (date && !disabled) {
    return <View>
      <DateTimePicker value={date} mode="date" display="spinner" themeVariant={dark ? 'dark' : 'light'}
        maximumDate={new Date()} minimumDate={localDate(1, 1, 1)} onValueChange={(_, selected) => setDate(selected)} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill c={c} label="Use selected date" onPress={() => { onChange(dateValue(date)); setDate(undefined); }} />
        <Pill c={c} label="Cancel date wheel" onPress={() => setDate(undefined)} />
      </View>
    </View>;
  }
  return disabled ? null : <Pill c={c} label="Choose with date wheel" onPress={open} />;
}
