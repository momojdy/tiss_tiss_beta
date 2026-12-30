import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { quote, type PreviewMatch } from './model';
import { useFrenziesTheme } from './useTheme';

type Terms = { match: PreviewMatch; balance: number };

function useTerms(match: PreviewMatch) {
  const { tr, usd, number } = useFrenziesCopy();
  const { colors } = useFrenziesTheme();
  const demo = match.mode === 'demo';
  const { gross, commission } = quote(match.stake);
  const fee = demo ? 0 : commission;
  const format = (cents: number) => demo ? tr('{n} credits', { n: number(cents / 100, 2) }) : usd(cents / 100, 2);
  return { tr, colors, format, gross, fee, payout: gross - fee };
}

export function StakeSummary({ match, balance }: Terms) {
  const { tr, colors, format, gross, fee, payout } = useTerms(match);
  const muted = { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 11, textAlign: 'center' as const };
  return <View style={{ gap: 5, marginTop: 8 }}>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {([ [tr('Each player'), match.stake], [tr('Prize pool'), gross], [tr('Winner gets'), payout] ] as const).map(([label, amount]) =>
        <View key={label} style={{ flex: 1 }}>
          <Text style={muted}>{label}</Text>
          <Text style={{ color: colors.textPrimary, fontSize: 16, fontFamily: fonts.bold, textAlign: 'center' }}>{format(amount)}</Text>
        </View>)}
    </View>
    <Text style={muted}>{match.mode === 'live' ? tr('10% fee {fee}', { fee: format(fee) }) : tr('Virtual only')} · {tr('Profit {amount}', { amount: format(payout - match.stake) })} · {tr('Available {amount}', { amount: format(balance) })}</Text>
  </View>;
}

export function Rematch({ match, balance, onAdd, onConfirm }: Terms & { onAdd: () => void; onConfirm: () => void }) {
  const [step, setStep] = useState<'idle' | 'waiting' | 'accepted' | 'declined'>('idle');
  const { tr, colors, format, payout } = useTerms(match);
  const short = match.stake - balance;
  const line = (text: string) => <Text style={{ fontFamily: fonts.medium, fontSize: 13, color: colors.textPrimary, textAlign: 'center' }}>{text}</Text>;
  const button = (label: string, press: () => void, secondary = false) =>
    <Pressable accessibilityRole="button" onPress={press} style={{ padding: 12, borderRadius: 16, backgroundColor: secondary ? colors.flow.surface : '#173A12' }}>
      <Text style={{ textAlign: 'center', fontFamily: fonts.semibold, color: secondary ? colors.textPrimary : '#FFFFFF' }}>{label}</Text>
    </Pressable>;
  return <View style={{ width: '100%', marginTop: 14, gap: 8 }}>
    {line(match.mode === 'live' ? tr('Simulation only. No real money.') : tr('Virtual only'))}
    {match.status === 'complete' && match.stake > 0 && line(match.outcome === 'win'
      ? tr('Payout {amount}', { amount: format(payout) }) + ' · ' + tr('Profit {amount}', { amount: format(payout - match.stake) })
      : tr('Lost {amount}', { amount: format(match.stake) }))}
    {line(tr('Available {amount}', { amount: format(balance) }))}
    {match.status !== 'complete' ? line(tr('Settlement pending. Rematch unavailable.')) : <>
      {line(tr('Rematch {stake} · Winner gets {payout}', { stake: format(match.stake), payout: format(payout) }))}
      {short > 0 ? <>
        {line(tr('You need {amount} more.', { amount: format(short) }))}
        {button(match.mode === 'live' ? tr('Cash in (simulation)') + ' · ' + format(10000) : tr('Add demo funds') + ' · ' + format(1000), () => { setStep('idle'); onAdd(); })}
      </> : step === 'waiting' ? <>
        {line(tr('Waiting for {name}', { name: match.opponent }))}
        {button(tr('Simulate acceptance'), () => setStep('accepted'))}
        {button(tr('Simulate decline'), () => setStep('declined'), true)}
        {button(tr('Cancel request'), () => setStep('idle'), true)}
      </> : step === 'accepted' ? <>
        {line(tr('{name} accepted', { name: match.opponent }))}
        {button(tr('Confirm rematch · {stake}', { stake: format(match.stake) }), onConfirm)}
        {button(tr('Cancel'), () => setStep('idle'), true)}
      </> : step === 'declined' ? line(tr('{name} declined', { name: match.opponent })) :
        button(tr('Request rematch'), () => setStep('waiting'))}
    </>}
  </View>;
}
