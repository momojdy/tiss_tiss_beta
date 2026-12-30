import React, { useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import FrenziesHeader, { FrenziesPage } from '../../../components/frenzies/FrenziesHeader';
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
  const { colors } = useFrenziesTheme();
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

  if (!stake) return <View style={{ flex: 1, backgroundColor: colors.pageBg }}>
    <FrenziesPage header={<FrenziesHeader title="Frenzies" onBack={onBack} demo showPoints={false} />}
      contentStyle={{ padding: 18, gap: 16, paddingBottom: 100 }}>
      <Text style={{ ...label, fontFamily: fonts.bold, fontSize: 22 }}>{tr('Choose your stake')}</Text>
      <Text style={muted}>{tr('Rock Paper Scissors') + ' · ' + opponent}</Text>
      <View style={{ backgroundColor: colors.flow.surface, borderRadius: 20, padding: 16, gap: 12 }}>
        <Text style={label}>{tr('Available {amount}', { amount: tr('{n} virtual credits', { n: format(balance) }) })}</Text>
        <Text style={muted}>{tr('Your stake')}</Text>
        <TextInput accessibilityLabel={tr('Your stake')} value={input} onChangeText={setInput} keyboardType="decimal-pad"
          placeholder={format(0)} placeholderTextColor={colors.textSecondary} maxLength={15}
          style={{ ...label, backgroundColor: colors.pageBg, fontSize: 24, borderRadius: 12, padding: 14 }} />
        {amount > 0 && terms(amount)}
        {!!input && !amount && <Text style={label}>{tr('Enter a positive stake with up to two decimal places.')}</Text>}
        {amount > balance && <Text style={label}>{tr('You need {amount} more.', { amount: format(amount - balance) })}</Text>}
        {balance < 100000 && <Pressable accessibilityRole="button" style={{ paddingVertical: 8 }}
          onPress={() => onCreditsChange(Math.min(balance + 1000, 100000) / 100)}>
          <Text style={{ ...label, fontFamily: fonts.bold }}>{tr('Add practice credits')}</Text>
        </Pressable>}
      </View>
      <Text style={muted}>{tr('Practice credits have no cash value.')}</Text>
      <Action title={tr('Confirm and play')} press={() => { if (valid) setStake(amount); }} disabled={!valid} />
      <Pressable accessibilityRole="button" onPress={onBack} style={{ padding: 10 }}>
        <Text style={{ ...label, textAlign: 'center' }}>{tr('Cancel')}</Text>
      </Pressable>
    </FrenziesPage>
  </View>;

  return <FrenziesRpsGameScreen onBack={onBack} practiceCredits={change === null ? (balance - stake) / 100 : credits}
    simulation={{
      computer: !simulated,
      name: simulated ? tr('Practice opponent') : opponent,
      summary: terms(stake),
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
    }} />;
}
