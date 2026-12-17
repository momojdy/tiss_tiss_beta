import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { COUNTRIES } from '../../data/countries';
import { useManagedAccountCopy } from '../../lib/useManagedAccountCopy';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

export const remittanceProviders = {
  moneygram: { name: 'MoneyGram', digits: 8, badge: 'MG' },
  western_union: { name: 'Western Union', digits: 10, badge: 'WU' },
} as const;

export type RemittanceProvider = keyof typeof remittanceProviders;

export default function WalletRemittanceScreen({ provider, onBack }: { provider: RemittanceProvider; onBack: () => void }) {
  const copy = useManagedAccountCopy('dictionary.account.wallet.walletremittancescreen');
  const { styles } = useWalletTheme(lightStyles);
  const { bottom } = useSafeAreaInsets();
  const details = remittanceProviders[provider];
  const moneygram = provider === 'moneygram';
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [selection, setSelection] = useState('');
  const [picker, setPicker] = useState(false);
  const [query, setQuery] = useState('');
  const [review, setReview] = useState(false);
  const [validated, setValidated] = useState(false);

  const purposes = [
    { code: 'family', name: copy('remit_purpose_family', 'Family support') },
    { code: 'education', name: copy('remit_purpose_education', 'Education') },
    { code: 'medical', name: copy('remit_purpose_medical', 'Medical or emergency expenses') },
    { code: 'aid', name: copy('remit_purpose_aid', 'Charity or aid') },
    { code: 'other', name: copy('remit_purpose_other', 'Other') },
  ];
  const pickerLabel = moneygram ? copy('remit_purpose', 'Purpose of remittance') : copy('remit_birth_country', 'Country of birth');
  const referenceLabel = moneygram ? copy('remit_reference', 'Reference number') : copy('remit_mtcn', 'MTCN');
  const referenceHelp = moneygram ? copy('remit_reference_hint', 'Enter the 8-digit reference number.')
    : copy('remit_mtcn_hint', 'Enter the 10-digit Money Transfer Control Number.');
  const amountLabel = copy('remit_amount', 'Expected amount (USD)');
  const options = moneygram ? purposes : COUNTRIES;
  const selectedName = options.find(option => option.code === selection)?.name;

  const normalizedAmount = amount.trim().replace(',', '.');
  const cents = Math.round(Number(normalizedAmount) * 100);
  const validAmount = /^\d+(?:\.\d{1,2})?$/.test(normalizedAmount) && Number.isSafeInteger(cents) && cents > 0;
  const validReference = reference.length === details.digits && /^\d+$/.test(reference);
  const missingSelection = copy('remit_select_required', 'Choose an option to continue.');
  const selectPlaceholder = moneygram ? copy('remit_select_purpose', 'Select a purpose') : copy('remit_select_country', 'Select a country');
  const mask = '•'.repeat(details.digits - 4) + reference.slice(-4);

  function useSample() {
    setAmount('125.00');
    setReference('0'.repeat(details.digits));
    setSelection(moneygram ? 'family' : 'HT');
    setValidated(false);
  }

  function next() {
    setValidated(true);
    if (validAmount && validReference && selectedName) setReview(true);
  }

  if (picker) {
    const term = query.trim().toLocaleLowerCase();
    const visibleOptions = options.filter(option => option.name.toLocaleLowerCase().includes(term));
    const searchLabel = copy('remit_search_countries', 'Search countries');
    return <View style={styles.page}>
      <WalletPageHeader title={pickerLabel} onBack={() => setPicker(false)} />
      {!moneygram && <TextInput accessibilityLabel={searchLabel} placeholder={searchLabel} placeholderTextColor={styles.muted.color}
        autoCorrect={false} value={query} onChangeText={setQuery} style={[styles.input, styles.search]} />}
      <FlatList data={visibleOptions} keyExtractor={option => option.code} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        renderItem={({ item }) => <Pressable accessibilityRole="radio" aria-checked={item.code === selection}
          onPress={() => { setSelection(item.code); setPicker(false); }} style={styles.choice}>
          <Text style={[styles.value, styles.grow]}>{item.name}</Text>
          <WalletNavIcon name={item.code === selection ? 'check-circle' : 'circle'} size={19} color={styles.link.color} />
        </Pressable>}
        ListEmptyComponent={<Text style={styles.muted}>{copy('remit_country_no_results', 'No countries match your search.')}</Text>}
      />
    </View>;
  }

  function summary(label: string, value: string) {
    return <View style={styles.summary}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>;
  }

  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <WalletPageHeader title={review ? copy('remit_review_title', 'Review sample claim') : copy('remit_title', 'International remittance')}
      onBack={review ? () => setReview(false) : onBack} />
    <ScrollView style={styles.grow} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.identity}>
        <View style={styles.badge}><Text style={styles.link}>{details.badge}</Text></View>
        <Text accessibilityRole="header" style={styles.provider}>{details.name}</Text>
      </View>
      <View style={styles.notice}>
        <WalletNavIcon name="info" size={19} color={styles.link.color} />
        <Text style={[styles.value, styles.grow]}>{copy('remit_preview_notice', 'Preview only. Use sample details. Claims are currently unavailable.')}</Text>
      </View>
      {review ? (
        <View style={styles.form}>
          {summary(amountLabel, (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' }))}
          {summary(referenceLabel, mask)}
          {summary(pickerLabel, selectedName ?? '')}
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.value}>{amountLabel}</Text>
            <TextInput accessibilityLabel={amountLabel} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={styles.muted.color}
              value={amount} onChangeText={setAmount} style={styles.input} />
            {validated && !validAmount && <Text accessibilityRole="alert" style={styles.error}>{copy('remit_amount_error', 'Enter an amount greater than zero with up to two decimal places.')}</Text>}
          </View>
          <View style={styles.field}>
            <Text style={styles.value}>{referenceLabel}</Text>
            <TextInput accessibilityLabel={referenceLabel} keyboardType="number-pad" value={reference} maxLength={details.digits}
              onChangeText={value => setReference(value.replace(/[^0-9]/g, ''))} style={styles.input} />
            <Text accessibilityRole={validated && !validReference ? 'alert' : undefined}
              style={validated && !validReference ? styles.error : styles.muted}>{referenceHelp}</Text>
          </View>
          <View style={styles.field}>
            <Text style={styles.value}>{pickerLabel}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={pickerLabel + ', ' + (selectedName ?? selectPlaceholder)}
              onPress={() => { setQuery(''); setPicker(true); }} style={[styles.input, styles.selector]}>
              <Text style={[selectedName ? styles.value : styles.muted, styles.grow]}>{selectedName ?? selectPlaceholder}</Text>
              <WalletNavIcon name="chevron-right" size={17} color={styles.link.color} />
            </Pressable>
            {validated && !selectedName && <Text accessibilityRole="alert" style={styles.error}>{missingSelection}</Text>}
          </View>
          <Pressable accessibilityRole="button" onPress={useSample} style={styles.textButton}>
            <Text style={styles.link}>{copy('remit_sample', 'Use sample details')}</Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
    <View style={[styles.footer, { paddingBottom: Math.max(12, bottom) }]}>
      <Pressable accessibilityRole="button" onPress={review ? onBack : next} style={styles.primary}>
        <Text style={styles.primaryText}>{review ? copy('remit_done', 'Done') : copy('remit_next', 'Next')}</Text>
      </Pressable>
    </View>
  </KeyboardAvoidingView>;
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  grow: { flex: 1 },
  content: { padding: 18, gap: 14 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#DCE8D2', alignItems: 'center', justifyContent: 'center' },
  provider: { color: '#1A2517', fontSize: 22, fontWeight: '500', flexShrink: 1 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#E6EDE1', borderRadius: 13, padding: 12 },
  form: { padding: 16, gap: 14, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1' },
  field: { gap: 6 },
  value: { color: '#1A2517', fontSize: 15, lineHeight: 21, flexShrink: 1 },
  muted: { color: '#5F6B5A', fontSize: 13, lineHeight: 19 },
  input: { minHeight: 48, paddingHorizontal: 12, color: '#1A2517', fontSize: 16, backgroundColor: '#F5F8F3', borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: '#D3DECB' },
  selector: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  search: { marginTop: 14, marginHorizontal: 18, backgroundColor: '#FFFFFF' },
  choice: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 12, gap: 10, borderRadius: 10, backgroundColor: '#FFFFFF' },
  error: { color: '#B3261E', fontSize: 13, lineHeight: 19 },
  textButton: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  link: { color: '#3F6B37', fontSize: 15, fontWeight: '500' },
  summary: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, paddingVertical: 4 },
  footer: { paddingHorizontal: 18, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1' },
  primary: { minHeight: 48, borderRadius: 13, padding: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#3F6B37' },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
