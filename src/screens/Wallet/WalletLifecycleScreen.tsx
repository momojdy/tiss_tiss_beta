import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

const REASONS = [
  { key: 'no_longer_needed', label: 'I no longer need Wallet' },
  { key: 'prefer_other_payment', label: 'I prefer another payment method' },
  { key: 'hard_to_use', label: 'I had trouble using Wallet' },
  { key: 'privacy_or_security', label: 'Privacy or security concerns' },
  { key: 'other', label: 'Other' },
] as const;

const CLOSURE_ERRORS: Record<string, string> = {
  balance_remaining: 'Bring your Wallet balance to USD $0.00 before closing it.',
  pending_activity: 'Resolve your pending transactions, requests, and refunds before closing Wallet.',
  invalid_reason: 'Choose a reason. If you choose Other, enter your reason.',
  wallet_changed: 'Your Wallet has changed. Go back and reopen this page.',
};

type Props = {
  walletId: string;
  opening: boolean;
  onBack: () => void;
  onComplete: () => void;
};

export default function WalletLifecycleScreen({ walletId, opening, onBack, onComplete }: Props) {
  const { styles, dark } = useWalletTheme(lightStyles);
  const [reason, setReason] = useState<(typeof REASONS)[number]['key'] | null>(null);
  const [details, setDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const savingRef = useRef(false);
  const enabled = opening || Boolean(reason && (reason !== 'other' || details.trim()));

  const submit = async () => {
    if (!enabled || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setErrorMessage('');
    try {
      const { data, error } = opening
        ? await supabase.rpc('open_new_wallet', { p_closed_wallet_id: walletId })
        : await supabase.rpc('close_my_wallet', {
          p_wallet_id: walletId,
          p_reason: reason,
          p_details: reason === 'other' ? details.trim() : null,
        });
      if (error) throw error;
      if (data?.status === (opening ? 'active' : 'closed')) {
        onComplete();
      } else {
        setErrorMessage(CLOSURE_ERRORS[data?.status] ?? 'This change could not be confirmed. Try again.');
      }
    } catch {
      setErrorMessage('This change could not be confirmed. Try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const title = opening ? 'Open a new Wallet' : 'Delete Wallet';
  return (
    <View style={styles.page}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <WalletPageHeader title={title} onBack={() => { if (!savingRef.current) onBack(); }} />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text style={styles.copy}>
            {opening
              ? 'Your new Wallet will have a new number and QR code. You can still view your previous transaction history.'
              : 'You can close your Wallet when its balance is zero and all pending transactions are resolved. Your transaction history stays available, and your current Wallet number and QR code will stop working.'}
          </Text>
          {!opening && (
            <View style={styles.reasons}>
              <Text accessibilityRole="header" style={styles.question}>Why are you closing your Wallet?</Text>
              {REASONS.map(option => (
                <Pressable key={option.key} accessibilityRole="radio" accessibilityState={{ checked: reason === option.key }}
                  accessibilityLabel={option.label} disabled={saving} onPress={() => { setReason(option.key); setErrorMessage(''); }} style={styles.reason}>
                  <Text style={styles.copy}>{option.label}</Text>
                  <Feather name={reason === option.key ? 'check-circle' : 'circle'} size={19} color={walletForeground('#385F30', dark)} />
                </Pressable>
              ))}
              {reason === 'other' && (
                <TextInput accessibilityLabel="Your reason" placeholder="Tell us why" placeholderTextColor={walletForeground('#5F6B5A', dark)}
                  style={styles.input} multiline maxLength={300} editable={!saving} value={details} onChangeText={setDetails} />
              )}
            </View>
          )}
          {errorMessage ? <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text> : null}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: !enabled || saving, busy: saving }}
            disabled={!enabled || saving} onPress={() => void submit()}
            style={[styles.button, { backgroundColor: opening ? '#385F30' : '#AE2439' }, (!enabled || saving) && styles.disabled]}>
            <Text style={styles.buttonText}>{saving ? 'Saving…' : opening ? 'Open new Wallet' : 'Close Wallet'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  body: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 20, gap: 18 },
  reasons: { gap: 4 },
  copy: { color: '#1A2517', fontSize: 15, lineHeight: 22 },
  question: { color: '#1A2517', fontSize: 16, fontWeight: '500', marginBottom: 6 },
  reason: { minHeight: 46, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#FFFFFF', borderRadius: 9 },
  input: { padding: 12, marginTop: 6, minHeight: 70, borderRadius: 9, color: '#1A2517', backgroundColor: '#FFFFFF', textAlignVertical: 'top' },
  error: { color: '#AE2439', fontSize: 14, lineHeight: 21 },
  button: { borderRadius: 12, padding: 14, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  disabled: { opacity: 0.55 },
});
