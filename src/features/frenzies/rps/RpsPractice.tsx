import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '../../../components/frenzies/FrenziesLineIcon';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import FrenziesRpsGameScreen from '../../../screens/Frenzies/FrenziesRpsGameScreen';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesTheme } from '../flow/useTheme';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { practiceChange, practiceStake } from './practice';

type Props = {
  credits: number;
  onCreditsChange: (next: number) => void;
  simulated: boolean;
  onBack: () => void;
};

function Action({ title, press, disabled = false }: { title: string; press: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={press}
      style={{ backgroundColor: '#173A12', borderRadius: 16, padding: 15, opacity: disabled ? .45 : 1 }}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 14, textAlign: 'center', color: '#FFFFFF' }}>{title}</Text>
    </Pressable>
  );
}


export default function RpsPractice({ credits, onCreditsChange, simulated, onBack }: Props) {
  const { tr, number } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const [stake, setStake] = useState(0);
  const settled = useRef(false);
  const [change, setChange] = useState<number | null>(null);
  const balance = Math.round(credits * 100);
  const amount = practiceStake(input);
  const valid = amount > 0 && amount <= balance;
  const format = (value: number) => number(value / 100, 2);
  const opponent = simulated ? tr('Simulated opponent') : tr('Computer');
  const label = { fontFamily: fonts.medium, color: colors.textPrimary, fontSize: 14 };
  const muted = { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 13 };
  const terms = (value: number) => <View style={{ flexDirection: 'row', marginVertical: 10 }}>
    {[[tr('Each player'), format(value)], [tr('Winner gets'), format(value * 2)], [tr('Profit'), format(value)]].map(([title, total]) =>
      <View key={title} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
        <Text style={{ ...muted, textAlign: 'center' }}>{title}</Text>
        <Text style={{ ...label, fontFamily: fonts.bold, fontSize: 17 }}>{total}</Text>
      </View>)}
  </View>;

  const surface = dark ? '#26352B' : '#F4F6F1';
  const accent = dark ? '#C9F24B' : '#173A12';
  const ink = dark ? '#173A12' : '#FFFFFF';
  const error = amount > balance ? tr('You need {amount} more.', { amount: format(amount - balance) })
    : input && !amount ? tr('Enter a positive stake with up to two decimal places.') : '';
  const preset = (value: number) => setInput(number(value, value % 1 ? 2 : 0));

  return <View style={{ flex: 1 }}>
    <FrenziesRpsGameScreen key={stake ? 'round' : 'setup'} awaitingStake={!stake}
      onBack={onBack} practiceCredits={change === null ? (balance - stake) / 100 : credits}
    simulation={{
      computer: !simulated,
      name: simulated ? tr('Practice opponent') : opponent,
      summary: stake ? terms(stake) : null,
      onResult: outcome => {
        if (settled.current) return;
        settled.current = true;
        const delta = practiceChange(outcome, stake);
        setChange(delta);
        onCreditsChange((balance + delta) / 100);
      },
      replay: <View style={{ width: '100%', marginTop: 12, gap: 10 }}>
        <Text style={{ ...label, textAlign: 'center' }}>{tr('{n} virtual credits', { n: (change && change > 0 ? '+' : '') + format(change ?? 0) })}</Text>
        <Text style={{ ...muted, textAlign: 'center' }}>{tr('Available {amount}', { amount: format(balance) })}</Text>
        {stake > balance && <Text style={label}>{tr('You need {amount} more.', { amount: format(stake - balance) })}</Text>}
        <Action title={tr('Play again')} press={() => { settled.current = false; setChange(null); setStake(0); }} />
      </View>,
    }} />
    {!stake && <Modal transparent visible animationType="fade" onRequestClose={onBack}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: dark ? '#00000066' : '#0A200F4D' }}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onBack} />
        <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center',
          paddingHorizontal: 12, paddingTop: insets.top + 10, paddingBottom: Math.max(14, insets.bottom) }}>
          <ScrollView testID="stake-popup" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
            style={{ flexGrow: 0, width: '100%', maxWidth: 410, backgroundColor: dark ? '#18231C' : '#FFFFFF', borderRadius: 26 }}
            contentContainerStyle={{ padding: 20, gap: 14 }}>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ ...label, fontFamily: fonts.bold, fontSize: 20 }}>{tr('Choose your stake')}</Text>
                <Text style={muted}>{tr('Available {amount}', { amount: tr('{n} virtual credits', { n: format(balance) }) })}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Cancel')} hitSlop={6} onPress={onBack}
                style={[styles.circle, { backgroundColor: surface }]}>
                <MaterialIcons name="close" color={colors.textPrimary} size={19} />
              </Pressable>
            </View>
            <View style={[styles.row, { backgroundColor: surface, borderRadius: 18, padding: 10 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Decrease stake')} disabled={amount < 100}
                onPress={() => preset((amount - 100) / 100)} style={[styles.circle, { backgroundColor: colors.pageBg }]}>
                <MaterialIcons name="remove" color={amount < 100 ? colors.textSecondary : colors.textPrimary} size={22} />
              </Pressable>
              <TextInput accessibilityLabel={tr('Your stake')} value={input} onChangeText={setInput} keyboardType="decimal-pad"
                placeholder={format(0)} placeholderTextColor={colors.textSecondary} maxLength={15} selectTextOnFocus
                style={{ ...label, flex: 1, minWidth: 0, width: 0, fontFamily: fonts.bold, fontSize: 28, textAlign: 'center', padding: 0 }} />
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Increase stake')}
                onPress={() => preset((amount + 100) / 100)} style={[styles.circle, { backgroundColor: '#C9F24B' }]}>
                <Text style={{ fontSize: 23, color: '#173A12', fontFamily: fonts.medium }}>+</Text>
              </Pressable>
            </View>
            <View style={styles.row}>
              {[1, 2, 5, 10].map(value => {
                const active = value * 100 === amount;
                return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: active }}
                  onPress={() => preset(value)} style={{ flex: 1, alignItems: 'center', borderRadius: 13, paddingVertical: 11,
                    backgroundColor: active ? '#C9F24B' : surface }}>
                  <Text style={{ ...label, color: active ? '#173A12' : colors.textPrimary }}>{number(value)}</Text>
                </Pressable>;
              })}
            </View>
            <View style={[styles.row, { paddingHorizontal: 4 }]}>
              <View style={{ flex: 1 }}>
                <Text style={muted}>{tr('Winner gets')}</Text>
                <Text style={{ ...label, fontFamily: fonts.bold, fontSize: 19 }}>{amount ? format(amount * 2) : '—'}</Text>
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={muted}>{tr('Profit')}</Text>
                <Text style={{ ...label, fontFamily: fonts.bold, color: accent, fontSize: 19 }}>{amount ? '+' + format(amount) : '—'}</Text>
              </View>
            </View>
            {!!error && <Text accessibilityLiveRegion="polite" style={label}>{error}</Text>}
            {(amount > balance || balance === 0) && balance < 100000 && <Pressable accessibilityRole="button"
              onPress={() => onCreditsChange(Math.min(balance + 1000, 100000) / 100)}>
              <Text style={{ ...label, textAlign: 'center', color: accent, fontFamily: fonts.bold }}>{tr('Add practice credits')}</Text>
            </Pressable>}
            <Pressable accessibilityRole="button" disabled={!valid} accessibilityState={{ disabled: !valid }}
              onPress={() => { if (valid) setStake(amount); }}
              style={{ backgroundColor: accent, borderRadius: 16, padding: 15, opacity: valid ? 1 : .65 }}>
              <Text style={{ ...label, fontFamily: fonts.semibold, textAlign: 'center', color: ink }}>{tr('Confirm and play')}</Text>
            </Pressable>
            <Text style={{ ...muted, fontSize: 11, textAlign: 'center' }}>{tr('Practice credits have no cash value.')}</Text>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>}
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
