import type { WalletPricing } from '../../lib/walletPricingPolicy';
import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { supabase } from '../../lib/supabase';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

type Review = {
  id: string | null;
  status: 'none' | 'draft' | 'submitted' | 'approved' | 'rejected';
  limit_htg: number;
  enhanced_approved: boolean;
  identity_approved: boolean;
  has_document: boolean;
};
const mimeTypes = ['application/pdf', 'image/jpeg', 'image/png'];
const maximumSize = 8 * 1024 * 1024;

export default function WalletWithdrawalLimit({ pricing }: { pricing: WalletPricing | null }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletwithdrawallimit");

  const { styles } = useWalletTheme(lightStyles);
  const [review, setReview] = useState<Review | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const submitting = useRef(false);
  const mounted = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc('get_my_wallet_withdrawal_review');
      if (error || !data || !Number.isSafeInteger(data.limit_htg)) throw error;
      if (mounted.current) { setReview(data); setMessage(''); }
    } catch {
      if (mounted.current) setMessage('Higher-limit reviews are currently unavailable.');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    return () => { mounted.current = false; };
  }, [refresh]);

  async function action(work: () => Promise<Review>) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      const current = await work();
      if (mounted.current) setReview(current);
    } catch {
      if (mounted.current) setMessage('This update could not be confirmed. Please try again.');
    } finally {
      submitting.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function start() {
    const { data, error } = await supabase.rpc('start_wallet_withdrawal_review');
    if (error || !data) throw error;
    return data;
  }

  async function uploadOrSubmit(): Promise<Review> {
    if (!review?.id) throw Error('Review unavailable');
    if (!review.has_document) {
      const choice = await DocumentPicker.getDocumentAsync({ type: mimeTypes, copyToCacheDirectory: true });
      if (choice.canceled) return review;
      const asset = choice.assets[0];
      const mime = asset.mimeType ?? '';
      try {
        if (!mimeTypes.includes(mime) || (asset.size != null && asset.size > maximumSize)) {
          if (mounted.current) setMessage('Choose a PDF, JPEG or PNG up to 8 MB.');
          return review;
        }
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw userError;
        const bytes = Platform.OS === 'web' ? await (await fetch(asset.uri)).arrayBuffer() : await new File(asset.uri).arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength > maximumSize) throw Error('Invalid document size');
        const { error } = await supabase.storage.from('wallet-source-of-funds')
          .upload(user.id + '/' + review.id + '/source-of-funds', bytes, { contentType: mime, upsert: false });
        if (error) {
          const { data: current } = await supabase.rpc('get_my_wallet_withdrawal_review');
          if (current?.id === review.id && current.has_document) return current;
          throw error;
        }
        return { ...review, has_document: true };
      } finally {
        if (Platform.OS !== 'web') { try { new File(asset.uri).delete(); } catch { /* The operating system can clear its cache. */ } }
      }
    }
    const { data, error } = await supabase.rpc('submit_wallet_withdrawal_review', { p_review: review.id });
    if (error || !data) throw error;
    return data;
  }

  const limit = review?.limit_htg ?? pricing?.standard_withdrawal_htg;
  return <View style={styles.section}>
    <Text accessibilityRole="header" style={styles.title}>{accountCopy("copy_15247bed1d02", "Withdrawal limit")}</Text>
    <Text style={styles.copy}>{limit ? limit.toLocaleString() + ' HTG per rolling 24 hours' : 'Current withdrawal limit is unavailable.'}</Text>
    {pricing ? <Text style={styles.copy}>Wantiss can raise your limit to {pricing.enhanced_withdrawal_htg.toLocaleString()} HTG after identity verification and a review of your proof of source of funds.</Text> : null}
    {loading ? <ActivityIndicator /> : review?.status === 'submitted' ? <Text style={styles.copy}>{accountCopy("copy_432a3e553635", "Your document is under review.")}</Text>
      : review?.enhanced_approved ? <Text style={styles.copy}>{accountCopy("copy_6c2c407635a7", "Higher limit approved.")}</Text>
        : review && !review.identity_approved ? <Text style={styles.copy}>{accountCopy("copy_d2d9c88ac247", "Complete Identity verification in Wallet Account to request a higher limit.")}</Text>
          : review ? <Pressable accessibilityRole="button" disabled={busy}
            onPress={() => void action(review.status === 'draft' ? uploadOrSubmit : start)} style={styles.button}>
            <Text style={styles.buttonText}>{busy ? accountCopy("copy_4660a983366f", "Please wait…") : review.status !== 'draft' ? accountCopy("copy_3c42d599536b", "Request a higher limit")
              : review.has_document ? accountCopy("copy_40447e4493fb", "Submit for review") : accountCopy("copy_b4419f7975b8", "Upload proof of source of funds")}</Text>
          </Pressable> : null}
    {message ? <Text accessibilityRole="alert" style={styles.copy}>{message}</Text> : null}
  </View>;
}

const lightStyles = StyleSheet.create({
  section: { gap: 9, marginTop: 8 },
  title: { color: '#1A2517', fontSize: 17, fontWeight: '500' },
  copy: { color: '#5F6B5A', fontSize: 15, lineHeight: 22 },
  button: { backgroundColor: '#385F30', padding: 12, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
