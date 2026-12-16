import {sendWalletPhoneCode,verifyWalletPhoneCode,type WalletPhoneChallenge} from '../../lib/walletPhoneChallenge';
import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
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
  closure_limit: 'A Wantiss ID can close its Wallet once. You have already used that closure.',
  phone_verification_required: 'Verify your phone number to manage your Wallet.',
  wallet_changed: 'Your Wallet has changed. Go back and reopen this page.',
};

type Props = {
  walletId?: string;
  opening: boolean;
  modal?: boolean;
  onBack: () => void;
  onComplete: () => void;
};

export default function WalletLifecycleScreen({ walletId, opening, modal, onBack, onComplete }: Props) {
  const { styles, dark } = useWalletTheme(lightStyles);
  const [reason, setReason] = useState<(typeof REASONS)[number]['key'] | null>(null);
  const [details, setDetails] = useState('');
  const [challenge,setChallenge]=useState<WalletPhoneChallenge|null>(null);
  const [otp,setOtp]=useState('');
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
      if(!challenge){
        setChallenge(await sendWalletPhoneCode());
        setOtp('');
        return;
      }
      await verifyWalletPhoneCode(challenge,otp);
      if(opening&&!walletId){
        const {error}=await supabase.rpc('ensure_my_wallet');
        if(error)throw error;
        onComplete();
        return;
      }
      const { data, error } = opening
        ? await supabase.rpc('open_new_wallet', { p_closed_wallet_id: walletId })
        : await supabase.rpc('close_my_wallet', {
          p_wallet_id: walletId,
          p_reason: reason,
          p_details: reason === 'other' ? details.trim() : null,
        });
      if (error) throw error;
      if (data?.status === (opening ? 'active' : 'closed')) onComplete();
      else {
        setChallenge(null);
        setErrorMessage(CLOSURE_ERRORS[data?.status] ?? 'This change could not be confirmed. Try again.');
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'This change could not be confirmed. Try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const title = opening ? (walletId ? 'Open a new Wallet' : 'Create Wallet') : 'Delete Wallet';
  const goBack = () => { if (!savingRef.current) onBack(); };
  const page = (
    <View style={styles.page}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <WalletPageHeader title={title} onBack={goBack} />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text style={styles.copy}>
            {opening
              ? 'Your new Wallet starts at zero with a new number, a new QR code and empty activity.'
              : 'You can close your Wallet once per Wantiss ID when the balance is zero and pending activity is resolved. Closing it disables its number and QR code.'}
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
          {challenge?<View style={styles.reasons}>
            <Text style={styles.copy}>Enter the six-digit code sent to your verified phone.</Text>
            <TextInput accessibilityLabel="Wallet SMS code" textContentType="oneTimeCode" keyboardType="number-pad" maxLength={6}
              editable={!saving} value={otp} onChangeText={value=>setOtp(value.replace(/\D/g,''))} style={styles.input}/>
            <Pressable accessibilityRole="button" disabled={saving} onPress={()=>{setChallenge(null);setOtp('');}} style={styles.reason}>
              <Text style={styles.copy}>Request another code</Text>
            </Pressable>
          </View>:null}
          {errorMessage ? <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text> : null}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: !enabled || saving || (!!challenge&&otp.length!==6), busy: saving }}
            disabled={!enabled || saving || (!!challenge&&otp.length!==6)} onPress={() => void submit()}
            style={[styles.button, { backgroundColor: opening ? '#385F30' : '#AE2439' }, (!enabled || saving) && styles.disabled]}>
            <Text style={styles.buttonText}>{saving ? 'Please wait…' : !challenge ? 'Send Wallet SMS code' : opening ? (walletId ? 'Open new Wallet' : 'Create Wallet') : 'Close Wallet'}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
  return modal ? <Modal animationType="slide" visible onRequestClose={goBack}>{page}</Modal> : page;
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
