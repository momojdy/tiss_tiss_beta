import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { prepareWalletAuthenticator, verifyWalletAuthenticator, type WalletAuthenticator } from '../../lib/walletAuthenticator';
import QRCode from 'react-native-qrcode-svg';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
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
  closed: 'This Wallet has already been permanently closed.',
  wallet_under_review: 'Wallet changes are paused while your Wallet is under review.',
  wallet_blocked: 'This Wallet is blocked. Contact Wantiss Support about your account.',
  authenticator_verification_required: 'Confirm with your authenticator app to manage your Wallet.',
  wallet_authenticator_verification_required: 'Confirm with your authenticator app to manage your Wallet.',
  wallet_changed: 'Your Wallet has changed. Go back and reopen this page.',
};

type Props = {
  walletId?: string;
  opening: boolean;
  modal?: boolean;
  onBack: () => void;
  onComplete: () => void;
  onSupport?: () => void;
};

export default function WalletLifecycleScreen({ walletId, opening, modal, onBack, onComplete, onSupport }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletlifecyclescreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [reason, setReason] = useState<(typeof REASONS)[number]['key'] | null>(null);
  const [details, setDetails] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [readiness, setReadiness] = useState<string | null>(null);
  const [readinessAttempt, setReadinessAttempt] = useState(0);
  const [challenge,setChallenge]=useState<WalletAuthenticator | null>(null);
  const [otp,setOtp]=useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const savingRef = useRef(false);
  const enabled = opening || (readiness === 'ready' && acknowledged && Boolean(reason && (reason !== 'other' || details.trim())));

  useEffect(() => {
    if (opening || !walletId) return;
    let active = true;
    void supabase.rpc('get_my_wallet_closure_readiness', { p_wallet_id: walletId }).then(({ data, error }) => {
      if (!active) return;
      if (error?.code === 'PGRST202' || error?.code === '42883') setReadiness('not_enabled');
      else if (error || typeof data !== 'string') setReadiness('check_failed');
      else setReadiness(data);
    }, () => {
      if (active) setReadiness('check_failed');
    });
    return () => { active = false; };
  }, [opening, walletId, readinessAttempt]);

  const submit = async () => {
    if (!enabled || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setErrorMessage('');
    try {
      if(!challenge){
        setChallenge(await prepareWalletAuthenticator());
        setOtp('');
        return;
      }
      await verifyWalletAuthenticator(challenge, otp);
      if(opening&&!walletId){
        const {error}=await supabase.rpc('ensure_my_wallet');
        if (error) {
          setChallenge(null);
          setErrorMessage(CLOSURE_ERRORS[error.message] ?? 'Wallet creation could not be confirmed. Check Wallet Account before retrying.');
          return;
        }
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
      if (error) {
        setChallenge(null);
        setErrorMessage(CLOSURE_ERRORS[error.message] ?? 'This change could not be confirmed. Try again.');
        return;
      }
      if (data?.status === (opening ? 'active' : 'closed')) onComplete();
      else {
        setChallenge(null);
        const statusMessage = CLOSURE_ERRORS[data?.status];
        if (!opening && statusMessage && data.status !== 'authenticator_verification_required' && data.status !== 'invalid_reason') {
          setReadiness(data.status);
        } else {
          setErrorMessage(statusMessage ?? 'This change could not be confirmed. Try again.');
        }
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'This change could not be confirmed. Try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const submitDisabled = !enabled || saving || (!!challenge && otp.length !== 6);
  const title = opening ? (walletId ? 'Open a new Wallet' : 'Create Wallet') : 'Delete Wallet';
  const goBack = () => { if (!savingRef.current) onBack(); };
  const page = (
    <View style={styles.page}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <WalletPageHeader title={title} onBack={goBack} />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {opening ? <Text style={styles.copy}>{accountCopy("copy_wallet_lifecycle_new_balance", "Your new Wallet starts with a zero balance.")}</Text> : <>
            <View style={styles.warningBlock}>
              <Text style={[styles.question, styles.warning]}>{accountCopy("copy_b76f555ca857", "Closing this Wallet is permanent")}</Text>
              <Text style={[styles.copy, styles.warning]}>{accountCopy("copy_wallet_lifecycle_replacement", "You can open one new Wallet after closing this one.")}</Text>
            </View>
            {readiness !== 'ready' ? (
              <Text accessibilityLiveRegion="polite" style={styles.copy}>
                {readiness === null ? accountCopy("copy_64689d41e426", "Checking your Wallet…")
                  : readiness === 'not_enabled' ? accountCopy("copy_wallet_lifecycle_unavailable", "Wallet closure is currently unavailable.")
                  : CLOSURE_ERRORS[readiness] ?? accountCopy("copy_wallet_lifecycle_check_failed", "Could not check your Wallet.")}
              </Text>
            ) : null}
            {readiness === 'not_enabled' && onSupport && <Pressable accessibilityRole="button" style={styles.retry} onPress={onSupport}>
              <Text style={styles.support}>{accountCopy("copy_wallet_lifecycle_support", "Contact Support")}</Text>
            </Pressable>}
            {readiness === 'check_failed'  && <Pressable accessibilityRole="button" style={styles.retry} onPress={() => {
              setReadiness(null);
              setReadinessAttempt(previous => previous + 1);
            }}>
              <Text style={styles.warning}>{accountCopy("copy_d8b8392e2c54", "Try again")}</Text>
            </Pressable>}
          </>}
          {!opening && readiness === 'ready' && (
            <View style={styles.reasons}>
              <Text accessibilityRole="header" style={styles.question}>{accountCopy("copy_375fc4b724b1", "Why are you closing your Wallet?")}</Text>
              {REASONS.map(option => (
                <Pressable key={option.key} accessibilityRole="radio" accessibilityState={{ checked: reason === option.key }}
                  accessibilityLabel={option.label} disabled={saving} onPress={() => { setReason(option.key); setErrorMessage(''); }} style={styles.reason}>
                  <Text style={styles.copy}>{option.label}</Text>
                  <WalletNavIcon name={reason === option.key ? 'check-circle' : 'circle'} size={19} color={walletForeground('#385F30', dark)} />
                </Pressable>
              ))}
              {reason === 'other' && (
                <TextInput accessibilityLabel={accountCopy("copy_23eff41321a4", "Your reason")} placeholder={accountCopy("copy_d01072610320", "Tell us why")} placeholderTextColor={walletForeground('#5F6B5A', dark)}
                  style={styles.input} multiline maxLength={300} editable={!saving} value={details} onChangeText={setDetails} />
              )}
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: acknowledged }} disabled={saving}
                onPress={() => setAcknowledged(value => !value)} style={styles.acknowledgment}>
                <WalletNavIcon name={acknowledged ? 'check-square' : 'square'} size={19} color={walletForeground('#385F30', dark)} />
                <Text style={[styles.copy, styles.acknowledgmentCopy]}>{accountCopy("copy_47e796497e14", "I understand that closing this Wallet cannot be undone.")}</Text>
              </Pressable>
            </View>
          )}
          {challenge?<View style={styles.reasons}>
            {challenge.setup ? <View style={styles.reasons}>
              <Text style={styles.copy}>{accountCopy("copy_55624e9e91d4", "Scan this code with your authenticator app or enter the setup key manually.")}</Text>
              <View style={styles.setupQr}><QRCode value={challenge.setup.uri} size={155} backgroundColor="#FFFFFF" /></View>
              <Text selectable accessibilityLabel={accountCopy("copy_a844c5e5cd31", "Authenticator setup key")} style={styles.copy}>{challenge.setup.secret}</Text>
            </View> : null}
            <Text style={styles.copy}>{accountCopy("copy_e20db213c296", "Enter the six-digit code from your authenticator app.")}</Text>
            <TextInput accessibilityLabel={accountCopy("copy_6c8a9c1f7c62", "Wallet authenticator code")} keyboardType="number-pad" maxLength={6}
              editable={!saving} value={otp} onChangeText={value=>setOtp(value.replace(/\D/g,''))} style={styles.input}/>
            <Pressable accessibilityRole="button" disabled={saving} onPress={()=>{setChallenge(null);setOtp('');}} style={styles.reason}>
              <Text style={styles.copy}>{accountCopy("copy_7951c77a35b4", "Back to verification setup")}</Text>
            </Pressable>
          </View>:null}
          {errorMessage ? <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text> : null}
        </ScrollView>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: submitDisabled, busy: saving }}
            disabled={submitDisabled} onPress={() => void submit()}
            style={[styles.button, { backgroundColor: opening ? '#385F30' : '#AE2439' }, submitDisabled && styles.disabled]}>
            <Text style={styles.buttonText}>{saving ? accountCopy("copy_4660a983366f", "Please wait…") : opening && !challenge ? accountCopy("copy_156725b90e15", "Continue with authenticator") : opening ? (walletId ? 'Open new Wallet' : 'Create Wallet') : challenge ? accountCopy("copy_0c3fbdd06ef4", "Close Wallet") : accountCopy("copy_0f660a06f09e", "Delete Wallet")}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
  return modal ? <Modal animationType="slide" visible onRequestClose={goBack}>{page}</Modal> : page;
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  body: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 20, gap: 18 },
  setupQr: { padding: 8, backgroundColor: '#FFFFFF', alignSelf: 'flex-start' },
  reasons: { gap: 4 },
  copy: { color: '#1A2517', fontSize: 15, lineHeight: 22 },
  question: { color: '#1A2517', fontSize: 16, fontWeight: '500', marginBottom: 6 },
  reason: { minHeight: 46, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, backgroundColor: '#FFFFFF', borderRadius: 9 },
  acknowledgment: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, marginTop: 8 },
  acknowledgmentCopy: { flex: 1 },
  input: { padding: 12, marginTop: 6, minHeight: 70, borderRadius: 9, color: '#1A2517', backgroundColor: '#FFFFFF', textAlignVertical: 'top' },
  actions: { paddingTop: 10, paddingHorizontal: 16, paddingBottom: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1' },
  support: { color: '#3F6B37', fontSize: 15, fontWeight: '500' },
  retry: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  warningBlock: { gap: 2 },
  warning: { color: '#B3261E' },
  error: { color: '#B3261E', fontSize: 14, lineHeight: 21 },
  button: { borderRadius: 12, padding: 14, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  disabled: { opacity: 0.55 },
});
