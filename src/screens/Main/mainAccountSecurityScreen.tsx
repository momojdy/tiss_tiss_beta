import { useAccountText, useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {DIAL_CODES,dialCode,hasVerifiedPhone,normalizedPhone} from '../../lib/verifiedPhone';
import { MainSettingsHeader } from './MainSettingsHeader';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../../lib/supabase';
import { COUNTRIES } from '../../data/countries';
import { MAIN_DARK, useMainStyles } from '../../shared/appearance/mainStyles';
import { useMainAppearance } from '../../shared/appearance/useAppearance';

const StatusBarCompat: any = StatusBar;

type Props = { onBack: () => void; backLabel?: string };
type Action = 'password' | 'email' | 'phone' | 'verification' | 'devices' | 'linked' | 'account' | 'delete' | null;

const INK = '#1E1B3A';
const MUTED = '#8D8997';
const PINK = '#FCE4F1';



const SECTIONS = [
  { title: 'ACCOUNT INFORMATION', rows: [{ label: 'Account ID', action: 'account' as Action }, { label: 'Phone Number', action: 'phone' as Action }, { label: 'Email Address', action: 'email' as Action }] },
  { title: 'LOGIN & SECURITY', rows: [{ label: 'Login Password', action: 'password' as Action }, { label: 'Account Verification', action: 'verification' as Action }, { label: 'Login Devices', action: 'devices' as Action }] },
  { title: 'CONNECTED ACCOUNTS', rows: [{ label: 'Linked Accounts', action: 'linked' as Action }] },
  { title: 'ACCOUNT MANAGEMENT', rows: [{ label: 'Deactivate or Delete Account', action: 'delete' as Action }] },
];

export default function AccountSecurityScreen({ onBack, backLabel = 'Back to Settings' }: Props) {
  const tx = useAccountText();
  const accountCopy = useManagedAccountCopy("dictionary.account.me.mainaccountsecurityscreen");

  const insets = useSafeAreaInsets();
  const { dark } = useMainAppearance();
  const styles = useMainStyles(lightStyles);
  const muted = dark ? MAIN_DARK.muted : MUTED;
  const chevron = dark ? MAIN_DARK.muted : '#B8B4BD';
  const placeholder = dark ? MAIN_DARK.muted : '#A6A1AB';
  const [action, setAction] = useState<Action>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [userId, setUserId] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [identities, setIdentities] = useState<any[]>([]);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [savedPhoneCountryIso, setSavedPhoneCountryIso] = useState('HT');
  const [draftPhoneCountryIso, setDraftPhoneCountryIso] = useState<string | null>(null);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [phoneTarget, setPhoneTarget] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [phoneOtpRequested, setPhoneOtpRequested] = useState(false);
  const phoneCountryIso = draftPhoneCountryIso ?? savedPhoneCountryIso;
  const phoneCountry = COUNTRIES.find(country => country.code === phoneCountryIso);
  const countryQuery = countrySearch.trim().toLowerCase();
  const dialQuery = countryQuery.startsWith('+') ? countryQuery : `+${countryQuery}`;
  const countryOptions = COUNTRIES.filter(country => country.name.toLowerCase().includes(countryQuery)
    || country.code.toLowerCase() === countryQuery || dialCode(country.code).startsWith(dialQuery));

  const loadAccount = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      const user = data.user;
      if (!user) throw new Error(tx('Please sign in again to manage account security.'));
      const { data: profile } = await supabase.from('profiles')
        .select('email, phone_number')
        .eq('id', user.id)
        .maybeSingle();
      setUserId(user.id);
      setEmail(user.email ?? profile?.email ?? '');
      const storedPhone = normalizedPhone(user.phone) ?? profile?.phone_number ?? user.user_metadata?.phone_number ?? '';
      const detectedCountry = Object.keys(DIAL_CODES).filter(candidate => Boolean(DIAL_CODES[candidate]) && storedPhone.startsWith(DIAL_CODES[candidate])).sort((left, right) => DIAL_CODES[right].length - DIAL_CODES[left].length)[0] ?? 'HT';
      setPhone(storedPhone);
      setSavedPhoneCountryIso(String(user.user_metadata?.phone_country_iso ?? detectedCountry));
      setEmailVerified(Boolean(user.email_confirmed_at));
      setPhoneVerified(Boolean(user.phone_confirmed_at));
      setIdentities((user.identities ?? []).filter(identity => Boolean(identity.provider)));
    } catch (error) {
      Alert.alert(tx('Unable to load account'), error instanceof Error ? tx(error.message) : tx('Please try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAccount(); }, [loadAccount]);

  const closeCountryPicker = () => {
    setCountryPickerOpen(false);
    setCountrySearch('');
  };

  const closeModal = (force = false) => {
    if (saving && !force) return;
    setAction(null);
    setNewPassword('');
    setConfirmPassword('');
    setNewEmail('');
    setNewPhone('');
    setPhoneTarget('');
    setDraftPhoneCountryIso(null);
    closeCountryPicker();
    setPhoneOtp('');
    setPhoneOtpRequested(false);
  };

  const savePassword = async () => {
    if (newPassword.length < 8) {
      Alert.alert(tx('Password too short'), tx('Use at least 8 characters for your new password.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert(tx('Passwords do not match'), tx('Enter the same new password in both fields.'));
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      Alert.alert(tx('Password updated'), tx('Your login password has been changed.'));
      closeModal(true);
    } catch (error) {
      Alert.alert(tx('Could not update password'), error instanceof Error ? tx(error.message) : tx('Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const saveEmail = async () => {
    const value = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      Alert.alert(tx('Check your email'), tx('Enter a valid email address.'));
      return;
    }
    setSaving(true);
    try {
      const { data: quota, error: quotaError } = await supabase.rpc('request_account_security_action', { p_request_type: 'email_verification' });
      if (quotaError) throw quotaError;
      if (quota?.allowed !== true) throw new Error(tx('You have reached the limit of 5 email verification requests in 24 hours. Please try again later.'));
      const { error } = await supabase.auth.updateUser({ email: value });
      if (error) throw error;
      Alert.alert(tx('Check your inbox'), tx('Supabase has been asked to send a confirmation link. Your account email changes after you confirm it.'));
      closeModal(true);
    } catch (error) {
      Alert.alert(tx('Could not update email'), error instanceof Error ? tx(error.message) : tx('Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const requestPhoneChange = async () => {
    const digits = newPhone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) { Alert.alert(tx('Check your phone number'), tx('Enter a valid phone number with at least 7 digits.')); return; }
    const value = dialCode(phoneCountryIso) + digits;
    setSaving(true);
    try {
      const { data: quota, error: quotaError } = await supabase.rpc('request_account_security_action', { p_request_type: 'phone_change' });
      if (quotaError) throw quotaError;
      if (quota?.allowed !== true) throw new Error(tx('You have reached the limit of 3 phone verification requests in 24 hours. Please try again later.'));
      const { error } = await supabase.auth.updateUser({ phone: value }); if (error) throw error;
      setPhoneTarget(value); setPhoneOtpRequested(true);
      Alert.alert(tx('Verification code sent'), tx('Enter the SMS code to verify your new phone number.'));
    } catch (error) { Alert.alert(tx('Could not send code'), error instanceof Error ? tx(error.message) : tx('Please try again.')); }
    finally { setSaving(false); }
  };

  const verifyPhoneChange = async () => {
    if (!/^\d{6}$/.test(phoneOtp.trim())) {
      Alert.alert(tx('Invalid code'), tx('Enter the 6-digit code from the SMS.'));
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ phone: phoneTarget, token: phoneOtp.trim(), type: 'phone_change' });
      if (error) throw error;
      const { data: current } = await supabase.auth.getUser();
      if (!hasVerifiedPhone(current.user) || normalizedPhone(current.user?.phone) !== phoneTarget) throw new Error(tx('The verified number could not be confirmed.'));
      if (current.user) {
        const { error: metadataError } = await supabase.auth.updateUser({ data: { phone_country_code: dialCode(phoneCountryIso), phone_country_iso: phoneCountryIso, phone_number: phoneTarget } });
        if (metadataError) throw metadataError;
        const { error: profileError } = await supabase.rpc('update_my_personal_information', { p_full_name: null, p_phone_number: phoneTarget });
        if (profileError) throw profileError;
      }
      await loadAccount();
      Alert.alert(tx('Phone verified'), tx('Your phone number has been updated.'));
      closeModal(true);
    } catch (error) {
      Alert.alert(tx('Verification failed'), error instanceof Error ? tx(error.message) : tx('Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const openRow = (next: Action) => { setAction(next); };

  const signOutOtherDevices = () => {
    if (saving) return;
    const title = tx('Sign out other devices?');
    const message = tx('This will end your other active sessions. This device will stay signed in.');
    const showResult = (resultTitle: string, resultMessage: string) => {
      if (Platform.OS === 'web') window.alert(`${resultTitle}\n\n${resultMessage}`);
      else Alert.alert(resultTitle, resultMessage);
    };
    const revokeOtherSessions = async () => {
      setSaving(true);
      try {
        const { error } = await supabase.auth.signOut({ scope: 'others' });
        if (error) throw error;
        showResult(tx('Done'), tx('Other sessions have been signed out where supported by your authentication provider.'));
      } catch (error) {
        showResult(tx('Could not sign out other devices'), error instanceof Error ? tx(error.message) : tx('Please try again.'));
      } finally {
        setSaving(false);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) void revokeOtherSessions();
      return;
    }
    Alert.alert(title, message, [
      { text: tx('Cancel'), style: 'cancel' },
      { text: tx('Sign out other devices'), style: 'destructive', onPress: () => void revokeOtherSessions() },
    ]);
  };

  const linkProvider = async (provider: 'google' | 'apple') => {
    setSaving(true);
    try {
      const redirectTo = Linking.createURL('auth/callback');
      const { data, error } = await supabase.auth.linkIdentity({ provider, options: { redirectTo } });
      if (error) throw error;
      if (!data.url) throw new Error(tx('The identity provider did not return a sign-in URL.'));
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success' || !result.url) return;
      const parsed = Linking.parse(result.url);
      const code = typeof parsed.queryParams?.code === 'string' ? parsed.queryParams.code : null;
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
      }
      await loadAccount();
      Alert.alert(tx('Account connected'), tx('Your sign-in provider has been connected to Wantiss.'));
    } catch (error) {
      Alert.alert(tx('Could not connect account'), error instanceof Error ? tx(error.message) : tx('Check provider availability and try again.'));
    } finally {
      setSaving(false);
    }
  };

  const unlinkProvider = (identity: any) => {
    if (identities.length <= 1) {
      Alert.alert(tx('Keep one sign-in method'), tx('You must keep at least one sign-in method connected to your Wantiss account.'));
      return;
    }
    Alert.alert(tx('Disconnect sign-in provider?'), tx('You will no longer be able to sign in with this provider unless you connect it again.'), [
      { text: tx('Cancel'), style: 'cancel' },
      { text: tx('Disconnect'), style: 'destructive', onPress: () => {
        void (async () => {
          setSaving(true);
          try {
            const { error } = await supabase.auth.unlinkIdentity(identity);
            if (error) throw error;
            await loadAccount();
            Alert.alert(tx('Provider disconnected'), tx('The sign-in provider has been removed from your account.'));
          } catch (error) {
            Alert.alert(tx('Could not disconnect provider'), error instanceof Error ? tx(error.message) : tx('Please try again.'));
          } finally {
            setSaving(false);
          }
        })();
      } },
    ]);
  };

  const rowValue = (label: string) => {
    if (loading) return tx('Loading…');
    if (label === 'Account ID') return userId ? userId.slice(0, 8) + '…' : tx('Unavailable');
    if (label === 'Phone Number') return phone || tx('Add phone number');
    if (label === 'Email Address') return email || tx('Add email address');
    if (label === 'Login Password') return tx('Change password');
    if (label === 'Account Verification') return emailVerified ? tx('Email verified') : tx('Verification needed');
    if (label === 'Login Devices') return tx('Manage sessions');
    if (label === 'Linked Accounts') return identities.length ? identities.map(identity => identity.provider).join(', ') : tx('No linked accounts');
    return '';
  };

  return (
    <View style={styles.page}>
      <StatusBarCompat barStyle={dark ? 'light-content' : 'dark-content'} backgroundColor={dark ? MAIN_DARK.surface : '#FFFFFF'} />
      <MainSettingsHeader title={accountCopy("copy_4fc94a35be73", "Account & Security")} onBack={onBack} backLabel={tx(backLabel)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 28) }}>
        {SECTIONS.map((section, index) => (
          <React.Fragment key={section.title}>
            {index > 0 && <View style={styles.sectionStripe} />}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{tx(section.title)}</Text>
              {section.rows.map((row, rowIndex) => (
                <Pressable key={row.label} onPress={() => openRow(row.action)} style={[styles.row, rowIndex < section.rows.length - 1 && styles.rowDivider]} accessibilityRole="button">
                  <View style={styles.rowCopy}>
                    <Text style={styles.rowLabel}>{tx(row.label)}</Text>
                    {row.label !== 'Deactivate or Delete Account' && <Text style={styles.rowValue} numberOfLines={1}>{rowValue(row.label)}</Text>}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={chevron} />
                </Pressable>
              ))}
            </View>
          </React.Fragment>
        ))}
        <Text style={styles.note}>{accountCopy("copy_fd22b300ac6b", "Never share your password or verification codes with anyone.")}</Text>
      </ScrollView>

      <Modal visible={action !== null} transparent animationType="slide" onRequestClose={() => closeModal()}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => closeModal()} />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetPosition}>
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
              <View style={styles.sheetHandle} />
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>{action === 'password' ? accountCopy("copy_3f9c991f63a9", "Change password") : action === 'email' ? accountCopy("copy_f2488fd4ef4a", "Email address") : action === 'phone' ? accountCopy("copy_306f1bb20677", "Phone number") : action === 'verification' ? accountCopy("copy_ff3b2d76c401", "Account verification") : action === 'devices' ? accountCopy("copy_ec09ac84c4b6", "Login devices") : action === 'linked' ? accountCopy("copy_feda46a46abb", "Linked accounts") : action === 'delete' ? accountCopy("copy_f2a90e6c2fb2", "Account deletion") : accountCopy("copy_17be95e1a188", "Account details")}</Text>
                <Pressable onPress={() => closeModal()} hitSlop={10} disabled={saving} accessibilityRole="button" accessibilityLabel={accountCopy("copy_883d67d6530c", "Close account security sheet")}><Ionicons name="close" size={22} color={muted} /></Pressable>
              </View>

              {action === 'password' && <>
                <Text style={styles.helper}>{accountCopy("copy_13d3739b2578", "Use at least 8 characters. A strong, unique password helps protect your account.")}</Text>
                <TextInput value={newPassword} onChangeText={setNewPassword} placeholder={accountCopy("copy_3dd9df4441fb", "New password")} placeholderTextColor={placeholder} secureTextEntry autoCapitalize="none" style={styles.input} />
                <TextInput value={confirmPassword} onChangeText={setConfirmPassword} placeholder={accountCopy("copy_bf000421aeb3", "Confirm new password")} placeholderTextColor={placeholder} secureTextEntry autoCapitalize="none" style={styles.input} />
                <Pressable disabled={saving} onPress={savePassword} style={[styles.primaryButton, saving && styles.disabledButton]}><Text style={styles.primaryButtonText}>{saving ? accountCopy("copy_dfe40efe921f", "Updating…") : accountCopy("copy_fe45b4014135", "Update password")}</Text></Pressable>
              </>}

              {action === 'email' && <>
                <Text style={styles.helper}>{accountCopy("copy_92ed6effbde6", "Current email:") + " "}{email || tx('Not set')}{emailVerified ? accountCopy("copy_3bd65d5f7e27", " · verified") : accountCopy("copy_d522597b3d68", " · not verified")}</Text>
                <TextInput value={newEmail} onChangeText={setNewEmail} placeholder={accountCopy("copy_bb0d06f56708", "New email address")} placeholderTextColor={placeholder} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={styles.input} />
                <Pressable disabled={saving} onPress={saveEmail} style={[styles.primaryButton, saving && styles.disabledButton]}><Text style={styles.primaryButtonText}>{saving ? accountCopy("copy_b8ed5279e897", "Sending…") : accountCopy("copy_356b897bc857", "Send confirmation link")}</Text></Pressable>
              </>}

              {action === 'phone' && <>
                <Text style={styles.helper}>{accountCopy("copy_75c24339a921", "Current phone:") + " "}{phone || tx('Not set')}{phoneVerified ? accountCopy("copy_3bd65d5f7e27", " · verified") : accountCopy("copy_d522597b3d68", " · not verified")}{accountCopy("copy_3de1b007c4fa", ". Choose your country and enter your number.")}</Text>
                <View style={styles.phoneRow}>
                  <Pressable testID="main-security-phone-country" accessibilityRole="button" accessibilityLabel={`Phone country code, ${phoneCountry?.name ?? phoneCountryIso} ${dialCode(phoneCountryIso)}`.trim()} disabled={phoneOtpRequested} onPress={() => setCountryPickerOpen(true)} style={styles.countryCodeButton}>
                    <Text style={styles.countryCodeText}>{phoneCountry?.flag ?? '🌐'} {dialCode(phoneCountryIso)} ▾</Text>
                  </Pressable>
                  <TextInput value={newPhone} onChangeText={setNewPhone} placeholder={accountCopy("copy_306f1bb20677", "Phone number")} placeholderTextColor={placeholder} keyboardType="phone-pad" style={[styles.input, styles.phoneInput]} editable={!phoneOtpRequested} />
                </View>
                {phoneOtpRequested && <TextInput value={phoneOtp} onChangeText={setPhoneOtp} placeholder={accountCopy("copy_e1840dbe6c8c", "6-digit SMS code")} placeholderTextColor={placeholder} keyboardType="number-pad" maxLength={6} style={styles.input} />}
                <Pressable disabled={saving} onPress={phoneOtpRequested ? verifyPhoneChange : requestPhoneChange} style={[styles.primaryButton, saving && styles.disabledButton]}><Text style={styles.primaryButtonText}>{saving ? accountCopy("copy_4660a983366f", "Please wait…") : phoneOtpRequested ? accountCopy("copy_6bb265544d12", "Verify phone number") : accountCopy("copy_19e86d2b7055", "Send verification code")}</Text></Pressable>
              </>}

              {action === 'verification' && <>
                <View style={styles.verificationInfo}><View style={styles.verificationRow}><Text style={styles.verificationLabel}>{accountCopy("copy_f2488fd4ef4a", "Email address")}</Text><Text style={styles.verificationValue}>{email || tx('Not set')}</Text><Text style={[styles.statusPill, emailVerified ? lightStyles.verified : lightStyles.unverified]}>{emailVerified ? accountCopy("copy_4f7838402f37", "Verified") : accountCopy("copy_151339072593", "Not verified")}</Text></View><View style={styles.verificationRow}><Text style={styles.verificationLabel}>{accountCopy("copy_306f1bb20677", "Phone number")}</Text><Text style={styles.verificationValue}>{phone || tx('Not set')}</Text><Text style={[styles.statusPill, phoneVerified ? lightStyles.verified : lightStyles.unverified]}>{phoneVerified ? accountCopy("copy_4f7838402f37", "Verified") : accountCopy("copy_151339072593", "Not verified")}</Text></View></View>
                {!emailVerified && email.length > 0 && <Pressable disabled={saving} onPress={async () => { setSaving(true); try { const { data: quota, error: quotaError } = await supabase.rpc('request_account_security_action', { p_request_type: 'email_verification' }); if (quotaError) throw quotaError; if (quota?.allowed !== true) throw new Error(tx('You have reached the limit of 5 email verification requests in 24 hours. Please try again later.')); const { error } = await supabase.auth.resend({ type: 'signup', email }); if (error) throw error; Alert.alert(tx('Verification email sent'), tx('Check your inbox and spam folder.')); } catch (error) { Alert.alert(tx('Could not send email'), error instanceof Error ? tx(error.message) : tx('Please try again.')); } finally { setSaving(false); } }} style={[styles.primaryButton, saving && styles.disabledButton]}><Text style={styles.primaryButtonText}>{saving ? accountCopy("copy_b8ed5279e897", "Sending…") : accountCopy("copy_900852de7cb8", "Resend verification email")}</Text></Pressable>}
                {!phoneVerified && <Pressable onPress={() => setAction('phone')} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{accountCopy("copy_6bb265544d12", "Verify phone number")}</Text></Pressable>}
              </>}

              {action === 'devices' && <>
                <Text style={styles.helper}>{accountCopy("copy_7920f7cad9ef", "For security, this action signs out your other active sessions where supported. Your current device remains signed in.")}</Text>
                <Pressable testID="main-security-other-sessions" onPress={signOutOtherDevices} disabled={saving} accessibilityRole="button" style={[styles.primaryButton, saving && styles.disabledButton]}><Text style={styles.primaryButtonText}>{accountCopy("copy_2e75111bfa43", "Sign out other devices")}</Text></Pressable>
              </>}

              {action === 'linked' && <>
                <Text style={styles.helper}>{accountCopy("copy_50c681c40e57", "Manage the sign-in methods connected to your Wantiss account. Keep at least one provider connected so you can continue to sign in.")}</Text>
                {identities.map(identity => <View key={identity.id ?? identity.identity_id ?? identity.provider} style={styles.identityRow}><View><Text style={styles.rowLabel}>{String(identity.provider ?? tx('Sign-in provider'))}</Text><Text style={styles.rowValue}>{accountCopy("copy_22965568d22a", "Connected")}</Text></View><Pressable disabled={saving || identities.length <= 1} onPress={() => unlinkProvider(identity)} style={[styles.disconnectButton,(saving || identities.length <= 1)&&styles.disabledButton]}><Text style={styles.disconnectText}>{accountCopy("copy_acfc5be785a9", "Disconnect")}</Text></Pressable></View>)}
                {(['google','apple'] as const).filter(provider => !identities.some(identity => identity.provider === provider)).map(provider => <Pressable key={provider} disabled={saving} onPress={() => void linkProvider(provider)} style={[styles.secondaryButton,saving&&styles.disabledButton]}><Text style={styles.secondaryButtonText}>{saving?accountCopy("copy_4660a983366f", "Please wait…"):tx('Connect ')+(provider==='google'?'Google':'Apple')}</Text></Pressable>)}
                {identities.length === 0 && <Text style={styles.smallNote}>{accountCopy("copy_be76c8e799e6", "Connect a provider if it is enabled for Wantiss sign-in. If a provider is unavailable, use your current email and password to sign in.")}</Text>}
              </>}
              {action === 'account' && <>
                <Text style={styles.helper}>{accountCopy("copy_919bb4cb2182", "Account ID")}</Text>
                <Text selectable style={styles.accountId}>{userId || tx('Unavailable')}</Text>
              </>}

              {action === 'delete' && <>
                <Text style={styles.helper}>{accountCopy("copy_ab3c44be51b8", "You can submit a request to permanently delete your Wantiss account. Our team reviews deletion requests to protect your account and handle records that may need to be retained by law.")}</Text>
                <Pressable disabled={saving} onPress={() => Alert.alert(tx('Deactivate Wantiss account?'), tx('You will be signed out and will not be able to sign in again until Wantiss support restores access. Your account data will be retained.'), [{ text: tx('Cancel'), style: 'cancel' }, { text: tx('Deactivate account'), style: 'destructive', onPress: () => { void (async () => { setSaving(true); try { const { data, error } = await supabase.functions.invoke('deactivate-my-account', { body: { confirm: true } }); if (error) throw error; if (data?.success !== true) throw new Error(data?.error ?? tx('Account deactivation could not be confirmed.')); const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' }); if (signOutError) throw signOutError; setAction(null); Alert.alert(tx('Account deactivated'), tx('Your Wantiss account has been deactivated. Contact support if you need to restore access.')); } catch (error) { Alert.alert(tx('Could not deactivate account'), error instanceof Error ? tx(error.message) : tx('Please try again.')); } finally { setSaving(false); } })(); } }])} style={[styles.secondaryButton, saving && styles.disabledButton]}><Text style={styles.secondaryButtonText}>{saving ? accountCopy("copy_42074396a441", "Processing…") : accountCopy("copy_5e31b73d3d36", "Deactivate account")}</Text></Pressable>
                <Pressable disabled={saving} onPress={() => Alert.alert(tx('Request account deletion?'), tx('We will submit a secure deletion request for review. Some payment or legal records may need to be retained where required. Your account will remain active until the request is processed.'), [{ text: tx('Cancel'), style: 'cancel' }, { text: tx('Submit request'), style: 'destructive', onPress: () => { void (async () => { setSaving(true); try { const { data: { user }, error: userError } = await supabase.auth.getUser(); if (userError) throw userError; if (!user) throw new Error('Please sign in again.'); const { data: existing, error: checkError } = await supabase.from('account_deletion_requests').select('id').eq('user_id', user.id).in('status', ['requested','under_review']).maybeSingle(); if (checkError) throw checkError; if (existing) { Alert.alert(tx('Request already submitted'), tx('Your account deletion request is already awaiting review.')); setAction(null); return; } const { error } = await supabase.from('account_deletion_requests').insert({ user_id: user.id, email: user.email ?? '' }); if (error) throw error; Alert.alert(tx('Request submitted'), tx('Your account deletion request has been recorded. Our team will review it and contact you at your account email if further verification is needed.')); setAction(null); } catch (error) { Alert.alert(tx('Could not submit request'), error instanceof Error ? tx(error.message) : tx('Please try again.')); } finally { setSaving(false); } })(); } }])} style={[styles.primaryButton, styles.dangerButton, saving && styles.disabledButton]}><Text style={styles.primaryButtonText}>{saving ? accountCopy("copy_49195f559e4a", "Submitting…") : accountCopy("copy_6914ba38bf46", "Request account deletion")}</Text></Pressable>
              </>}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
      <Modal visible={countryPickerOpen} transparent animationType="slide" onRequestClose={closeCountryPicker}>
        <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS==='ios'?'padding':undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeCountryPicker} />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18), maxHeight: '72%' }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{accountCopy("copy_6f332ef5ed05", "Choose country code")}</Text>
              <Pressable testID="main-security-phone-country-close" accessibilityRole="button" accessibilityLabel={accountCopy("copy_f56257ad9851", "Close phone country picker")} onPress={closeCountryPicker}><Ionicons name="close" size={22} color={muted} /></Pressable>
            </View>
            <TextInput testID="main-security-phone-country-search" accessibilityLabel={accountCopy("copy_7aecd19f38dd", "Search country name or calling code")} value={countrySearch} onChangeText={setCountrySearch} placeholder={accountCopy("copy_ea1a9c787afc", "Search country")} placeholderTextColor={placeholder} style={styles.input} />
            <ScrollView keyboardShouldPersistTaps="handled">
              {countryOptions.length === 0 ? <Text accessibilityLiveRegion="polite" style={styles.helper}>{accountCopy("copy_5bf56eb88f7b", "No countries found.")}</Text> : null}
              {countryOptions.map(country => (
                <Pressable key={country.code} accessibilityRole="button" accessibilityLabel={`${country.name} ${dialCode(country.code)}`.trim()} onPress={() => { setDraftPhoneCountryIso(country.code); closeCountryPicker(); }} style={styles.countryOption}>
                  <Text style={styles.countryOptionName}>{country.flag}  {country.name}</Text>
                  <Text style={styles.countryOptionCode}>{dialCode(country.code)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF' },
  section: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8, backgroundColor: '#FFFFFF' },
  sectionTitle: { color: MUTED, fontSize: 11, lineHeight: 15, fontWeight: '500', letterSpacing: 0.45, marginBottom: 4 },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowCopy: { flex: 1, paddingRight: 12, gap: 3 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F2F0F2' },
  rowLabel: { color: '#262626', fontSize: 15, lineHeight: 21, fontWeight: '400' },
  rowValue: { color: MUTED, fontSize: 12, lineHeight: 17, fontWeight: '400' },
  sectionStripe: { height: 10, width: '100%', backgroundColor: PINK },
  note: { marginHorizontal: 18, marginTop: 12, color: MUTED, fontSize: 12, lineHeight: 18 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(30,27,58,0.28)', justifyContent: 'flex-end' },
  sheetPosition: { width: '100%' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingTop: 10 },
  sheetHandle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#E5E1E7', marginBottom: 16 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { color: INK, fontSize: 17, lineHeight: 24, fontWeight: '500' },
  helper: { color: MUTED, fontSize: 13, lineHeight: 20, marginBottom: 14 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#EAE5EB', borderRadius: 10, paddingHorizontal: 13, color: INK, fontSize: 15, marginBottom: 10, backgroundColor: '#FFFFFF' },
  primaryButton: { minHeight: 48, borderRadius: 10, backgroundColor: INK, alignItems: 'center', justifyContent: 'center', marginTop: 8, paddingHorizontal: 14 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '500' },
  disabledButton: { opacity: 0.55 },
  secondaryButton: { minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: PINK, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  secondaryButtonText: { color: INK, fontSize: 14, fontWeight: '500' },
  smallNote: { color: MUTED, fontSize: 12, lineHeight: 18, marginTop: 14 },
  accountId: { color: INK, fontSize: 14, lineHeight: 21, marginBottom: 10 },
  identityRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F2F0F2' },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'center' }, countryCodeButton: { minHeight: 48, paddingHorizontal: 10, borderWidth: 1, borderColor: '#EAE5EB', borderRadius: 10, justifyContent: 'center' }, countryCodeText: { fontSize: 13, color: INK, fontWeight: '500' }, phoneInput: { flex: 1 }, countryOption: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F2F0F2' }, countryOptionName: { fontSize: 14, color: INK }, countryOptionCode: { fontSize: 13, color: MUTED }, dangerButton: { backgroundColor: '#B3261E' },
  verificationInfo: { marginBottom: 10 }, verificationRow: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F2F0F2' }, verificationLabel: { fontSize: 12, color: MUTED, marginBottom: 4 }, verificationValue: { fontSize: 14, color: INK, marginBottom: 6 }, statusPill: { alignSelf: 'flex-start', fontSize: 11, fontWeight: '500', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' }, verified: { backgroundColor: '#E7F5EC', color: '#1B6A3A' }, unverified: { backgroundColor: '#FFF2E0', color: '#8A5200' }, disconnectButton: { paddingHorizontal: 10, paddingVertical: 8 }, disconnectText: { fontSize: 12, fontWeight: '500', color: '#B3261E' }
});
