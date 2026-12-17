import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {RequiredPhoneVerification} from '../Main/RequiredPhoneVerification';
import {hasVerifiedPhone,normalizedPhone} from '../../lib/verifiedPhone';
import { changeProfilePhoto } from '../../lib/profilePhoto';
import { walletPhotoUrl } from '../../lib/walletPhoto';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

const BACKGROUND = '#F5F8F3';
const TEXT = '#1A2517';
const MUTED = '#5F6B5A';
const TINT = '#DCE8D2';
const SOFT = '#E6EDE1';

type Props = { onBack?: () => void };

export default function WalletPersonalInfoScreen({ onBack }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletpersonalinfoscreen");

  const {styles, dark}=useWalletTheme(lightStyles);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [phoneSheet,setPhoneSheet]=useState(false);
  const [ownerId,setOwnerId]=useState<string|null>(null);
  const [sharedAvatar, setSharedAvatar] = useState<string | null>(null);
  const [hiddenAvatar, setHiddenAvatar] = useState<unknown>(null);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoWrite = useRef(false);
  const avatarUrl = walletPhotoUrl(sharedAvatar, hiddenAvatar);
  const [initialName, setInitialName] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        const user = data.user;
        if (!user || !active) return;
        const { data: profile } = await supabase.from('profiles')
          .select('full_name, email, avatar_url')
          .eq('id', user.id).maybeSingle();
        const name = profile?.full_name ?? user.user_metadata?.full_name ?? '';
        const phone = hasVerifiedPhone(user)?normalizedPhone(user.phone)??'':'';
        const avatar = profile ? profile.avatar_url : user.user_metadata?.avatar_url ?? null;
        const userEmail = profile?.email ?? user.email ?? '';
        if (active) {
          setFullName(name); setInitialName(name);
          setPhoneNumber(phone);setOwnerId(user.id);
          setSharedAvatar(avatar?.trim() || null);
          setHiddenAvatar(user.user_metadata?.wallet_hidden_avatar_url);
          setEmail(userEmail);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const changePhoto = async (action: 'upload' | 'hide' | 'show') => {
    if (photoWrite.current || saving) return;
    photoWrite.current = true;
    setSaving(true);
    setPhotoError('');
    try {
      const { data, error } = await supabase.auth.getUser();
      const user = data.user;
      if (error || !user) throw new Error('Sign in again to change your photo.');

      if (action === 'upload') {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85,
        });
        if (result.canceled || !result.assets[0]) return;
        const { avatarUrl: updated } = await changeProfilePhoto(user.id, sharedAvatar, result.assets[0]);
        setSharedAvatar(updated);
      } else {
        const nextHidden = action === 'hide' ? sharedAvatar : null;
        const { error: preferenceError } = await supabase.auth.updateUser({ data: { wallet_hidden_avatar_url: nextHidden } });
        if (preferenceError) throw new Error('The Wallet photo preference could not be saved.');
        setHiddenAvatar(nextHidden);
      }

      setPhotoMenuOpen(false);
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Try again to change your Wallet photo.');
    } finally {
      photoWrite.current = false;
      setSaving(false);
    }
  };

  const save = async () => {
    const name = fullName.trim();
    if (!name) {
      Alert.alert('Legal name required', 'Enter your full name as it appears on your government-issued ID.');
      return;
    }
    setSaving(true);
    try {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) return;
      const { error } = await supabase.from('profiles').update({ full_name: name }).eq('id', user.id);
      if (error) throw error;
      const { error: authError } = await supabase.auth.updateUser({ data: { full_name: name } });
      if (authError) throw authError;
      setInitialName(name);
      Alert.alert('Saved', 'Your personal information has been updated.');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const dirty = fullName.trim() !== initialName.trim();

  return (
    <View style={styles.page}>
      <StatusBar barStyle={dark?'light-content':'dark-content'} />
      <WalletPageHeader title={accountCopy("copy_17be95e1a188", "Account details")} onBack={onBack} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Pressable onPress={() => { setPhotoError(''); setPhotoMenuOpen(true); }} disabled={loading || saving} style={styles.avatarWrap} accessibilityRole="button" accessibilityLabel={accountCopy("copy_7f6466c3fee0", "Wallet photo options")}>
            {avatarUrl ? <Image source={{ uri: avatarUrl }} style={styles.avatarImage} /> : (
              <View style={styles.avatarPlaceholder}>
                <Feather name="user" size={38} color={walletForeground(TEXT,dark)} />
              </View>
            )}
            <View style={styles.camera}>
              <Feather name="camera" size={16} color={walletForeground(TEXT,dark)} />
            </View>
          </Pressable>
          <Text style={styles.photoAction}>{avatarUrl ? accountCopy("copy_ec55182579cd", "Change profile photo") : accountCopy("copy_a155b7187dd6", "Add profile photo")}</Text>
          <Text style={styles.pageIntro}>{accountCopy("copy_15c43f6771f3", "Personal details")}</Text>
          <Text style={styles.pageHint}>{accountCopy("copy_ee3d0ac63405", "Keep your information up to date for your Wantiss wallet.")}</Text>

          <View style={styles.fieldGroup}>
            <Text nativeID="wallet-legal-name-label" style={styles.label}>{accountCopy("copy_a64f85ec302f", "Legal name (required)")}</Text>
            <View style={styles.nameNotice}>
              <Feather name="info" size={16} color={walletForeground(MUTED, dark)} />
              <Text style={styles.nameNoticeText}>{accountCopy("copy_ae969454b3fb", "Enter your full name exactly as shown on your government-issued ID. This name is linked to your Wallet and appears on your Wantiss Crédité card. Use the nickname field in your profile for a nickname.")}</Text>
            </View>
            <TextInput value={fullName} onChangeText={setFullName} accessibilityLabel={accountCopy("copy_a64f85ec302f", "Legal name (required)")} accessibilityLabelledBy="wallet-legal-name-label" placeholder={accountCopy("copy_d25010e82650", "Full legal name")} placeholderTextColor={MUTED} style={styles.input} editable={!loading && !saving} autoCapitalize="words" autoCorrect={false} />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{accountCopy("copy_306f1bb20677", "Phone number")}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_d8f39933ed73", "Verify or change linked phone number")}
              disabled={loading||saving||!ownerId} onPress={()=>setPhoneSheet(true)} style={styles.readOnlyInput}>
              <Text style={styles.readOnlyText}>{phoneNumber || 'Verify phone number'}</Text>
              <Feather name="chevron-right" size={18} color={walletForeground(MUTED,dark)}/>
            </Pressable>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>{accountCopy("copy_969ccbd3cf63", "Email")}</Text>
            <View style={styles.readOnlyInput}>
              <Text style={styles.readOnlyText} numberOfLines={1}>{email || 'Email not available'}</Text>
              <Feather name="lock" size={18} color={walletForeground(MUTED,dark)} />
            </View>
          </View>

          <Pressable onPress={save} disabled={!dirty || saving || loading} style={[styles.saveButton, (!dirty || saving || loading) && styles.saveButtonDisabled]}>
            <Text style={styles.saveText}>{saving ? accountCopy("copy_23e39291d613", "Saving…") : accountCopy("copy_dd0ae7a5cbcf", "Save changes")}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal visible={photoMenuOpen} transparent animationType="slide" onRequestClose={() => { if (!saving) setPhotoMenuOpen(false); }}>
        <View style={styles.countryScrim}>
          <View style={styles.photoSheet} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={styles.countryTitle}>{accountCopy("copy_03ba0a3ec46f", "Wallet photo")}</Text>
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => void changePhoto('upload')} style={styles.photoOption}>
              <Text style={styles.photoOptionText}>{accountCopy("copy_ec55182579cd", "Change profile photo")}</Text>
              <Text style={styles.photoOptionDetail}>{accountCopy("copy_f21367a50ecf", "This updates your photo across Wantiss.")}</Text>
            </Pressable>
            {avatarUrl ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void changePhoto('hide')} style={styles.photoOption}>
                <Text style={styles.photoOptionText}>{accountCopy("copy_d9ecc466f561", "Remove from Wallet")}</Text>
                <Text style={styles.photoOptionDetail}>{accountCopy("copy_cd1a09d2f438", "Your profile photo stays visible elsewhere on Wantiss.")}</Text>
              </Pressable>
            ) : sharedAvatar ? (
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => void changePhoto('show')} style={styles.photoOption}>
                <Text style={styles.photoOptionText}>{accountCopy("copy_36bb898db0d8", "Show profile photo in Wallet")}</Text>
              </Pressable>
            ) : null}
            {photoError ? <Text accessibilityRole="alert" style={styles.photoOptionDetail}>{photoError}</Text> : null}
            <Pressable accessibilityRole="button" disabled={saving} onPress={() => setPhotoMenuOpen(false)} style={styles.photoOption}>
              <Text style={styles.photoOptionText}>{saving ? accountCopy("copy_dfe40efe921f", "Updating…") : accountCopy("copy_19766ed6ccb2", "Cancel")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      {phoneSheet&&ownerId?<RequiredPhoneVerification userId={ownerId} onCancel={()=>setPhoneSheet(false)}
        onVerified={async()=>{
          const {data:{user},error}=await supabase.auth.getUser();
          if(error||user?.id!==ownerId||!hasVerifiedPhone(user))throw new Error('Could not confirm the verified phone.');
          setPhoneNumber(normalizedPhone(user.phone)??'');
          setPhoneSheet(false);
        }}/> :null}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BACKGROUND },
  content: { paddingHorizontal: 16, paddingTop: 24, paddingBottom: 28 },
  avatarWrap: { width: 92, height: 92, marginBottom: 7 },
  avatarImage: { width: 92, height: 92, borderRadius: 46 },
  avatarPlaceholder: { width: 92, height: 92, borderRadius: 46, backgroundColor: SOFT, alignItems: 'center', justifyContent: 'center' },
  camera: { position: 'absolute', right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center' },
  photoAction: { color: TEXT, fontSize: 13, fontFamily: 'Inter_500Medium', marginBottom: 22 },
  pageIntro: { color: TEXT, fontSize: 18, fontWeight: '500', marginBottom: 4 },
  pageHint: { color: MUTED, fontSize: 13, lineHeight: 19, fontFamily: 'Inter_400Regular', marginBottom: 22 },
  nameNotice: { backgroundColor: SOFT, borderRadius: 10, flexDirection: 'row', gap: 8, padding: 10, marginBottom: 9 },
  nameNoticeText: { flex: 1, color: MUTED, fontSize: 12, lineHeight: 18 },
  fieldGroup: { marginBottom: 16 },
  label: { color: MUTED, fontSize: 12, fontFamily: 'Inter_500Medium', marginBottom: 5 },
  input: { height: 50, paddingHorizontal: 14, borderRadius: 14, color: TEXT, backgroundColor: TINT, fontSize: 15, fontFamily: 'Inter_400Regular' },
  phoneRow: { height: 50, flexDirection: 'row', gap: 6 },
  countryCodeButton: { width: 104, height: 50, paddingHorizontal: 10, borderRadius: 14, backgroundColor: TINT, flexDirection: 'row', alignItems: 'center', gap: 5 },
  phoneInput: { flex: 1, height: 50, paddingHorizontal: 14, borderRadius: 14, color: TEXT, backgroundColor: TINT, fontSize: 15, fontFamily: 'Inter_400Regular' },
  countryFlag: { fontSize: 20 },
  countryCode: { color: TEXT, fontSize: 14, fontFamily: 'Inter_500Medium' },
  countryScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  photoSheet: { backgroundColor: BACKGROUND, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 27 },
  photoOption: { minHeight: 47, justifyContent: 'center', paddingVertical: 8, gap: 3 },
  photoOptionText: { color: TEXT, fontSize: 15, fontWeight: '500' },
  photoOptionDetail: { color: MUTED, fontSize: 13, lineHeight: 18 },
  countrySheet: { height: '78%', backgroundColor: BACKGROUND, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 },
  countryTitle: { color: TEXT, fontSize: 18, fontWeight: '500', marginBottom: 12 },
  countryList: { flex: 1 },
  countryListContent: { paddingBottom: 16 },
  countrySearchBox: { height: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginBottom: 10, borderRadius: 12, backgroundColor: TINT },
  countrySearchInput: { flex: 1, marginLeft: 8, paddingVertical: 0, color: TEXT, fontSize: 15, fontFamily: 'Inter_400Regular' },
  countryOption: { minHeight: 54, flexDirection: 'row', alignItems: 'center' },
  optionFlag: { fontSize: 28, width: 44 },
  countryName: { flex: 1, color: TEXT, fontSize: 15, fontFamily: 'Inter_500Medium' },
  readOnlyInput: { height: 50, paddingHorizontal: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: SOFT },
  readOnlyText: { flex: 1, color: TEXT, fontSize: 16, fontFamily: 'Inter_400Regular' },
  saveButton: { height: 50, borderRadius: 999, backgroundColor: TEXT, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  saveButtonDisabled: { opacity: 0.45 },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});