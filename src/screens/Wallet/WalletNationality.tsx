import {accountAccessText,regionLabel} from '../../lib/accountAccessText';
import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
import { supabase } from '../../lib/supabase';
import { useWantissLanguage } from '../../lib/wantissLanguage';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

type Country = { code: string; name: string; flag: string };
type Nationality = {
  primary_code: string | null;
  secondary_code: string | null;
  change_available_at: string | null;
  can_change: boolean;
};

function NationalityFlag({ countries }: { countries: Country[] }) {
  if (countries.length !== 2) return <Text allowFontScaling={false} style={lightStyles.flag}>{countries[0]?.flag}</Text>;
  return (
    <View testID="wallet-dual-nationality-flag" style={lightStyles.flagPair}>
      <Text testID="wallet-nationality-first-flag" allowFontScaling={false}
        style={[lightStyles.flag, lightStyles.flagTiltLeft]}>{countries[0].flag}</Text>
      <Text testID="wallet-nationality-second-flag" allowFontScaling={false}
        style={[lightStyles.flag, lightStyles.flagTiltRight]}>{countries[1].flag}</Text>
    </View>
  );
}

export function WalletNationality({ countries, legacyCode, loadingAccount }: {
  countries: readonly Country[];
  legacyCode: string | null;
  loadingAccount: boolean;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletnationality");

  const { styles } = useWalletTheme(lightStyles);
  const { t, locale } = useWantissLanguage();
  const label=(source:string)=>accountAccessText(locale,source);
  const nameOf=(region:Country)=>regionLabel(locale,region);
  const [choice, setChoice] = useState<Nationality | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [dual, setDual] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');
  const readId = useRef(0);
  const savingRef = useRef(false);

  const legacyCountry = countries.find(country => country.code === legacyCode);
  const getCountries = (codes: (string | null | undefined)[]) =>
    codes.flatMap(code => countries.filter(country => country.code === code));
  const displayed = choice?.primary_code
    ? getCountries([choice.primary_code, choice.secondary_code])
    : legacyCountry ? [legacyCountry] : [];

  const refresh = useCallback(async (loadDraft = false) => {
    const id = ++readId.current;
    setLoading(true);
    setLoadFailed(false);
    setError('');
    try {
      const { data, error: problem } = await supabase.rpc('get_my_wallet_nationality');
      if (id !== readId.current) return;
      if (problem || !data) throw problem;
      const next: Nationality = data;
      setChoice(next);
      if (loadDraft) {
        setDraft(next.primary_code
          ? [next.primary_code, ...(next.secondary_code ? [next.secondary_code] : [])]
          : legacyCountry ? [legacyCountry.code] : []);
        setDual(Boolean(next.secondary_code));
      }
    } catch {
      if (id === readId.current) setLoadFailed(true);
    } finally {
      if (id === readId.current) setLoading(false);
    }
  }, [legacyCountry]);

  useEffect(() => {
    if (!loadingAccount) void refresh();
    return () => { readId.current += 1; };
  }, [loadingAccount, refresh]);

  const close = () => {
    if (!savingRef.current) setOpen(false);
  };

  const show = () => {
    setSearch('');
    setOpen(true);
    void refresh(true);
  };

  const save = async () => {
    if (savingRef.current || !choice?.can_change || draft.length !== (dual ? 2 : 1)) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const { data, error: problem } = await supabase.rpc('set_my_wallet_nationality', {
        p_primary_code: draft[0],
        p_secondary_code: draft[1] ?? null,
      });
      if (problem || !data) throw problem;
      setChoice(data);
      if (data.saved) setOpen(false);
    } catch {
      setError('Could not save your nationality. Try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const setDualNationality = (value: boolean) => {
    setDual(value);
    if (!value) setDraft(current => current.slice(0, 1));
  };
  const select = (code: string) => {
    setDraft(current => {
      if (!dual) return [code];
      return current.includes(code) ? current.filter(item => item !== code) : [...current, code].slice(0, 2);
    });
  };

  const term = search.trim().toLowerCase();
  const visibleCountries = countries.filter(country => nameOf(country).toLowerCase().includes(term)||country.name.toLowerCase().includes(term));
  const lockedUntil = !loadFailed && choice && !choice.can_change && choice.change_available_at
    ? new Date(choice.change_available_at).toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })
    : null;
  const canSave = draft.length === (dual ? 2 : 1) && !saving;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={displayed.length ? label('Nationality: {names}').replace('{names}',displayed.map(nameOf).join(label(' and '))) : accountCopy("copy_73703ef1e478", "Choose nationality")}
        disabled={loadingAccount}
        onPress={show}
        style={[styles.flagButton, displayed.length === 2 && styles.dualFlagButton]}
      >
        {displayed.length ? <NationalityFlag countries={displayed} />
          : <WalletNavIcon name="flag" size={19} color={styles.title.color} />}
      </Pressable>

      <Modal transparent animationType="slide" visible={open} onRequestClose={close}>
        <KeyboardAvoidingView style={styles.scrim} behavior={Platform.OS==='ios'?'padding':undefined}>
          <View accessibilityViewIsModal style={styles.sheet}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.title}>{accountCopy("copy_9afc2b10ddf0", "What’s your nationality?")}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_e6968dbcaf3f", "Close nationality picker")} disabled={saving} onPress={close} style={styles.close}>
                <WalletNavIcon name="x" size={20} color={styles.title.color} />
              </Pressable>
            </View>
            {loading ? <ActivityIndicator color={styles.title.color} /> : lockedUntil ? (
              <View style={styles.locked}>
                <NationalityFlag countries={displayed} />
                <Text style={styles.title}>{displayed.map(nameOf).join(label(' and '))}</Text>
                <Text style={styles.muted}>{accountCopy("copy_5d6fd50a9852", "You can change your nationality on") + " "}{lockedUntil}.</Text>
              </View>
            ) : loadFailed || !choice || !choice.can_change ? (
              <View style={styles.locked}>
                <Text accessibilityRole="alert" style={styles.muted}>{accountCopy("copy_f450177cdb6b", "Could not load your nationality.")}</Text>
                <Pressable accessibilityRole="button" onPress={() => void refresh(true)} style={styles.retry}>
                  <Text style={styles.title}>{accountCopy("copy_942087cc2d41", "Retry")}</Text>
                </Pressable>
              </View>
            ) : (
              <>
                <View style={styles.dualRow}>
                  <Text style={styles.label}>{accountCopy("copy_ca990ed7bf7b", "Dual nationality")}</Text>
                  <Switch accessibilityLabel={accountCopy("copy_ca990ed7bf7b", "Dual nationality")} disabled={saving} value={dual} onValueChange={setDualNationality}
                    trackColor={{ false: '#C9D4C2', true: '#8FAF84' }} />
                </View>
                {dual && draft.length > 0 ? (
                  <View style={styles.selected}>
                    {getCountries(draft).map(country => (
                      <Pressable key={country.code} accessibilityRole="button" accessibilityLabel={label('Remove {country}').replace('{country}',nameOf(country))}
                        disabled={saving} onPress={() => select(country.code)} style={styles.chip}>
                        <Text style={styles.label}>{country.flag} {nameOf(country)}</Text>
                        <WalletNavIcon name="x" size={14} color={styles.title.color} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                <View style={styles.search}>
                  <WalletNavIcon name="search" size={19} color={styles.muted.color} />
                  <TextInput value={search} onChangeText={setSearch} placeholder={accountCopy("copy_ea1a9c787afc", "Search country")}
                    placeholderTextColor={styles.muted.color} autoCapitalize="none" autoCorrect={false} style={styles.input} />
                  {search ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_6b6ca2ae3e55", "Clear country search")} onPress={() => setSearch('')} hitSlop={8}>
                      <WalletNavIcon name="x" size={18} color={styles.muted.color} />
                    </Pressable>
                  ) : null}
                </View>
                <FlatList data={visibleCountries} keyExtractor={country => country.code} style={{flex:1,minHeight:0}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
                  ListEmptyComponent={<Text style={styles.muted}>{accountCopy("copy_66256f485199", "No countries match your search.")}</Text>}
                  renderItem={({ item }) => {
                    const selected = draft.includes(item.code);
                    const disabled = saving || (dual && draft.length === 2 && !selected);
                    return (
                      <Pressable accessibilityRole={dual ? 'checkbox' : 'radio'} accessibilityLabel={nameOf(item)}
                        accessibilityState={{ checked: selected, disabled }} disabled={disabled}
                        onPress={() => select(item.code)} style={[styles.option, disabled && styles.disabled]}>
                        <Text style={styles.countryFlag}>{item.flag}</Text>
                        <Text style={[styles.label, styles.countryName]}>{nameOf(item)}</Text>
                        {selected && <WalletNavIcon name="check" size={19} color={styles.title.color} />}
                      </Pressable>
                    );
                  }}
                />
                {error && <Text accessibilityRole="alert" style={styles.muted}>{label(error)}</Text>}
                <View style={styles.cooldown}>
                  <WalletNavIcon name="clock" size={16} color={styles.muted.color} />
                  <Text style={styles.cooldownCopy}>{accountCopy("copy_e31c78b50410", t('After you save, you’ll need to wait 120 days before you can change your nationality again.'))}</Text>
                </View>
                <Pressable accessibilityRole="button" disabled={!canSave} onPress={() => void save()}
                  style={[styles.save, !canSave && styles.disabled]}>
                  <Text style={styles.saveLabel}>{saving ? accountCopy("copy_23e39291d613", "Saving…") : accountCopy("copy_1509f561f241", "Save")}</Text>
                </Pressable>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const lightStyles = StyleSheet.create({
  flagButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#DCE8D2', alignItems: 'center', justifyContent: 'center' },
  dualFlagButton: { width: 72 },
  flag: { fontSize: 23, lineHeight: 26, width: 30, height: 26, textAlign: 'center', includeFontPadding: false },
  flagPair: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  flagTiltLeft: { transform: [{ rotate: '-12deg' }] },
  flagTiltRight: { transform: [{ rotate: '12deg' }] },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { height: '78%', backgroundColor: '#F5F8F3', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 17, fontWeight: '500', color: '#1A2517' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  muted: { fontSize: 13, lineHeight: 19, color: '#5F6B5A' },
  locked: { alignItems: 'center', gap: 12, paddingVertical: 24, paddingHorizontal: 10 },
  dualRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 8 },
  label: { fontSize: 15, color: '#1A2517' },
  selected: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 9 },
  chip: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 10, minHeight: 37, borderRadius: 10, backgroundColor: '#DCE8D2' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12, marginBottom: 7, backgroundColor: '#DCE8D2', borderRadius: 10 },
  input: { flex: 1, color: '#1A2517', minHeight: 44, fontSize: 15 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 47 },
  countryFlag: { fontSize: 23, width: 35 },
  countryName: { flex: 1 },
  disabled: { opacity: 0.5 },
  retry: { minHeight: 44, justifyContent: 'center' },
  cooldown: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 8, paddingVertical: 8 },
  cooldownCopy: { flex: 1, fontSize: 13, lineHeight: 19, color: '#5F6B5A' },
  save: { backgroundColor: '#1A2517', minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  saveLabel: { fontSize: 15, fontWeight: '500', color: '#FFFFFF' },
});
