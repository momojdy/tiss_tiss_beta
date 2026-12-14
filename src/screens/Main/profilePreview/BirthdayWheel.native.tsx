import { useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { birthdayWheelColumns, dateValue, localDate, wheelDate, type BirthdayWheelProps } from './birthdayDate';

const ITEM_HEIGHT = 40;
type Column = ReturnType<typeof birthdayWheelColumns>[number];

function WheelColumn({ column, c, disabled }: { column: Column; c: BirthdayWheelProps['c']; disabled: boolean }) {
  const { label, selected, values, update } = column;
  const list = useRef<ScrollView>(null);
  const active = useRef(false);
  const dragging = useRef(false);
  const offset = values.indexOf(selected) * ITEM_HEIGHT;
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    list.current?.scrollTo({ y: offset, animated: false });
  }, [offset]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  function queueSelection(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!active.current || dragging.current) return;
    const index = Math.round(event.nativeEvent.contentOffset.y / ITEM_HEIGHT);
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      active.current = false;
      const next = values[Math.max(0, Math.min(index, values.length - 1))];
      if (next !== selected) update(next);
    }, 130);
  }

  return <View style={{ flex: 1, gap: 4 }}>
    <Text style={{ textAlign: 'center', color: c.muted }}>{label}</Text>
    <ScrollView
      ref={list}
      style={{ height: ITEM_HEIGHT * 5, backgroundColor: c.surface, borderRadius: 10, borderColor: c.line, borderWidth: 1 }}
      contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
      onLayout={() => list.current?.scrollTo({ y: offset, animated: false })}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      scrollEnabled={!disabled}
      keyboardShouldPersistTaps="handled"
      snapToInterval={ITEM_HEIGHT}
      decelerationRate="fast"
      scrollEventThrottle={16}
      onScrollBeginDrag={() => { active.current = true; dragging.current = true; clearTimeout(settleTimer.current); }}
      onScrollEndDrag={event => { dragging.current = false; queueSelection(event); }}
      onMomentumScrollEnd={queueSelection}
      onScroll={queueSelection}
    >
      {values.map(option => <Pressable key={option}
        accessibilityRole="button" accessibilityLabel={label + ' ' + option} accessibilityState={{ selected: option === selected }}
        disabled={disabled} onPress={() => {
          active.current = false;
          clearTimeout(settleTimer.current);
          update(option);
        }}
        style={{ height: ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center', backgroundColor: selected === option ? c.pink : c.surface }}>
        <Text style={{ color: selected === option ? c.accent : c.ink }}>{String(option).padStart(2, '0')}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

export function BirthdayWheel(props: BirthdayWheelProps) {
  const { value, onChange, c, dark, disabled } = props;
  if (Platform.OS === 'ios') {
    return <View pointerEvents={disabled ? 'none' : 'auto'}>
      <DateTimePicker value={wheelDate(value)} mode="date" display="spinner" themeVariant={dark ? 'dark' : 'light'}
        maximumDate={new Date()} minimumDate={localDate(1, 1, 1)} onValueChange={(_, date) => onChange(dateValue(date))} />
    </View>;
  }
  return <View style={{ flexDirection: 'row', gap: 8 }}>
    {birthdayWheelColumns(value, onChange).map(column => <WheelColumn key={column.label} column={column} c={c} disabled={disabled} />)}
  </View>;
}
