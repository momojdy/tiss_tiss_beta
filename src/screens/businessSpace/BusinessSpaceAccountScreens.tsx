import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {isGoodiesWorkspace} from '../../services/goodiesSettlement';
import {businessActivity,confirmBusinessDataExport,createBusinessExportRequestId,requestBusinessData} from '../../services/goodiesWorkspace';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, BackHandler, Image, KeyboardAvoidingView, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import Svg, { Circle, G, Line, Polyline, Rect, SvgXml, Text as SvgText } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { decode } from 'base64-arraybuffer';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../../lib/supabase';

import { useTheme, useS, money, ago, initials, uuid, Status, DAYS, normalizeBusinessHours, COUNTRIES, flagOf, countryOf, rpc, useQ, publicUrl, useApp, useAct, Icon, Btn, Pill, StatusPill, Toggle, Section, Field, Empty, Skel, ErrBox, Loading, Avatar, FIcon, Row, Divided, Pg, DateField, Wrap, Checklist, q } from "./BusinessSpaceShared";

import { BusinessApplicationPanel } from './BusinessSpaceApplication';

export function PromotionsPage() {
  const app = useApp();
  return isGoodiesWorkspace(app)
    ? <GoodiesPromotionsPage />
    : <LegacyPromotionsPage key={JSON.stringify([app.userId, app.biz.id])} />;
}
function GoodiesPromotionsPage(){
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

 const app=useApp(),s=useS(),[page,setPage]=useState(0);
 const p=useQ(()=>rpc<any[]>('goodies_vendor_promotions',{p_business:app.biz.id,p_offset:page*40,p_limit:40}),[app.biz.id,app.tick,page]);
 return <Pg title={accountCopy("copy_3e7432758251", "Promotions")} onBack={app.back} refreshing={p.l&&!!p.d} onRefresh={()=>{setPage(0);app.bump();}}>{p.e?<ErrBox e={p.e} retry={p.reload}/>:p.l&&!p.d?<Loading/>:p.d?.length?<View style={s.cardFlat}><Divided>{p.d.map(row=><Row key={row.id} title={row.code} sub={row.discount_type==='free_delivery'?'Free delivery':`${row.discount_value}% off`} right={<Pill tone={row.is_active?'good':'mute'}>{row.is_active?accountCopy("copy_92340695899b", "Active"):accountCopy("copy_ac7c949f1211", "Inactive")}</Pill>}/>)}</Divided></View>:<View style={s.card}><Empty icon="tag-outline" title={accountCopy("copy_5f47123ef4e4", "No promotions yet")}/></View>}<View style={s.row}>{page>0?<Btn label={accountCopy("copy_a57b08a480b8", "Previous")} kind="soft" disabled={p.l} onPress={()=>setPage(v=>v-1)}/>:null}{p.d?.length===40?<Btn label={accountCopy("copy_1ff57a29d7c9", "Next")} kind="soft" disabled={p.l} onPress={()=>setPage(v=>v+1)}/>:null}</View><Btn kind="soft" label={accountCopy("copy_79fc351fd8e3", "Contact support about promotions")} onPress={()=>app.go('help')}/></Pg>;
}
function LegacyPromotionsPage() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

  const app = useApp(), s = useS(), a = useAct();
  const p = useQ(() => q<any[]>(supabase.from('promotions').select('*').eq('business_id', app.biz.id).order('id', { ascending: false })), [app.biz.id, app.tick]);
  const rows = Array.isArray(p.d) ? p.d : null;
  const ready = rows !== null && !p.l && !p.e;
  const tone = (st: string) => (st === 'active' ? 'good' : st === 'ended' ? 'mute' : 'warn');
  return (
    <Pg title={accountCopy("copy_3e7432758251", "Promotions")} onBack={app.back} refreshing={p.l && !!p.d} onRefresh={app.bump} right={app.meta.feats.length ? <Btn small label={accountCopy("copy_4759498ac2a7", "Create")} onPress={() => app.sheet('promo')} /> : null}>
      {p.e ? <ErrBox e={p.e} retry={p.reload} /> : p.l && !rows?.length ? <Loading /> : !rows ? <ErrBox e="Promotions could not be loaded." retry={p.reload} /> : rows.length ? <View style={s.cardFlat}><Divided>{rows.map(x => (
        <Row key={x.id} left={<FIcon k={x.feature ?? 'goodies'} />} title={x.title} sub={`${x.funded_by === 'platform' ? 'Platform-funded' : 'Vendor-funded'} · ${x.discount_text ?? ''}`} sub2={`${x.redemptions} redemptions${Number(x.vendor_cost) > 0 ? ` · cost to you ${money(x.vendor_cost)}` : ''}`}
          right={<View style={{ alignItems: 'flex-end', gap: 6 }}><Pill tone={tone(x.status)}>{String(x.status).replace('_', ' ')}</Pill>{ready && x.funded_by === 'vendor' && (x.status === 'active' || x.status === 'paused') ? <Pressable disabled={a.busy} onPress={() => a.run(() => rpc('set_promotion_status', { p_id: x.id, p_status: x.status === 'paused' ? 'active' : 'paused' }))}><Text style={s.link}>{x.status === 'paused' ? accountCopy("copy_d640c7421da0", "Resume") : accountCopy("copy_858e4ba7a29f", "Pause")}</Text></Pressable> : null}</View>} />))}</Divided></View>
        : <View style={s.card}><Empty icon="tag-outline" title={accountCopy("copy_5f47123ef4e4", "No promotions yet")} hint={app.meta.feats.length ? 'Create a voucher or offer.' : 'Activate a feature first.'} cta={app.meta.feats.length ? 'Create promotion' : 'Explore features'} onCta={() => (app.meta.feats.length ? app.sheet('promo') : app.go('explore'))} /></View>}
    </Pg>
  );
}

/* ---------- registration (optional business verification) ---------- */
export function RegistrationPage() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

  const app = useApp(), s = useS(), t = useTheme(), a = useAct(), b = app.biz;
  const r = useQ(() => isGoodiesWorkspace(app)?Promise.resolve([]):rpc<any[]>('feature_requirements_status', { p_business: b.id, p_feature: '_business' }), [b.id, app.tick]);
  const rows = r.d ?? [], can = b.verification === 'setup' || b.verification === 'action';
  const msg: Record<Status, string> = { verified: 'Your business is verified.', pending: 'Your documents are in review. This usually takes 1 to 2 business days.', setup: 'Registration is optional and earns the Verified badge.', action: 'A document needs your attention. Replace it and resubmit.', restricted: 'Some actions are paused on this business.' };
  const upload = async (x: any) => {
    const res = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf'], copyToCacheDirectory: true });
    if (res.canceled) return;
    const f: any = res.assets[0];
    if (f.size && f.size > 15 * 1024 * 1024) { app.toast('File must be under 15 MB'); return; }
    await a.run(async () => {
      const b64 = await FileSystem.readAsStringAsync(f.uri, { encoding: FileSystem.EncodingType.Base64 });
      const path = `${b.id}/verification/${x.key}-${uuid()}-${String(f.name).replace(/[^\w.-]/g, '_')}`;
      const { error } = await supabase.storage.from('business-docs').upload(path, decode(b64), { contentType: f.mimeType ?? 'application/pdf' });
      if (error) throw error;
      await rpc('submit_requirement', { p_business: b.id, p_requirement: x.id, p_file: path, p_declared: false });
    }, 'Uploaded');
  };
  const pill = (st: string) => st === 'approved' ? <Pill tone="good">{accountCopy("copy_87b42e40c2a2", "Approved")}</Pill> : st === 'submitted' ? <Pill tone="warn">{accountCopy("copy_3cc3767e7032", "Uploaded")}</Pill> : st === 'rejected' ? <Pill tone="bad">{accountCopy("copy_aea4a04a8042", "Rejected")}</Pill> : <Pill tone="mute">{accountCopy("copy_6be36ca49ee8", "Missing")}</Pill>;
  const uploaded = rows.some(x => x.status === 'submitted'), stuck = rows.some(x => x.status === 'rejected');
  return (
    <Pg title={accountCopy("copy_b3d04a09c312", "Business registration")} onBack={app.back} refreshing={r.l && !!r.d} onRefresh={app.bump}>
      <BusinessApplicationPanel key={b.id} userId={app.userId} business={b} tick={app.tick} onChange={app.bump} onSupport={() => app.go('help')} />
      <View style={s.row}><StatusPill s={b.verification} /></View>
      <View style={{ backgroundColor: b.verification === 'restricted' || b.verification === 'action' ? t.badBg : t.soft, borderRadius: 12, padding: 12 }}><Text style={{ color: b.verification === 'restricted' || b.verification === 'action' ? t.badFg : t.blue, fontWeight: '600', lineHeight: 20 }}>{msg[b.verification]}</Text></View>
      {!isGoodiesWorkspace(app)?<View style={s.cardFlat}>
        <Text style={[s.title, { paddingTop: 14 }]}>{accountCopy("copy_b4e929d8bcfe", "Documents")}</Text>
        {r.e ? <View style={{ paddingVertical: 12 }}><ErrBox e={r.e} retry={r.reload} /></View> : r.l && !r.d ? <View style={{ paddingVertical: 12 }}><Skel h={120} /></View> : rows.length ? (
          <Divided>{rows.map(x => <Row key={x.id} title={x.label} sub={x.file ? String(x.file).split('/').pop() : 'PDF or photo, up to 15 MB'} sub2={x.reason} right={<View style={{ alignItems: 'flex-end', gap: 6 }}>{pill(x.status)}{can && (x.status === 'missing' || x.status === 'rejected' || x.status === 'submitted') ? <Btn small kind="soft" label={x.status === 'missing' ? accountCopy("copy_865e89de78d9", "Upload") : accountCopy("copy_95e154398a4b", "Replace")} busy={a.busy} onPress={() => upload(x)} /> : null}</View>} />)}</Divided>
        ) : <Empty icon="file-document-outline" title={accountCopy("copy_ec1a1c8f7497", "No documents required")} />}
        {can && rows.length ? <View style={{ paddingVertical: 14 }}><Btn label={b.verification === 'action' ? accountCopy("copy_03d379bffb48", "Resubmit for review") : accountCopy("copy_40447e4493fb", "Submit for review")} disabled={!uploaded || stuck} busy={a.busy} onPress={() => a.run(() => rpc('submit_verification', { p_business: b.id, p_documents: {} }), 'Submitted for review')} /></View> : null}
        {b.verification === 'restricted' ? <View style={{ paddingVertical: 14 }}><Btn label={accountCopy("copy_814f4ed2d5bd", "Contact support")} onPress={() => app.go('help')} /></View> : null}
      </View>:null}
      {b.verification === 'verified' || b.verification === 'pending' ? null : <Checklist />}
    </Pg>
  );
}

/* ---------- audit log, help, security ---------- */
export function AuditPage() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

  const app = useApp(), s = useS();
  const [cursors,setCursors]=useState<(string|null)[]>([null]);
  const l = useQ(() => isGoodiesWorkspace(app)?businessActivity(app,80,cursors[cursors.length-1]):q<any[]>(supabase.from('audit_log').select('id,action,meta,at').eq('business_id', app.biz.id).order('at', { ascending: false }).limit(80)), [app.biz.id, app.tick,cursors]);
  return (
    <Pg title={accountCopy("copy_a9d562d6b494", "Activity log")} onBack={app.back} refreshing={l.l && !!l.d} onRefresh={()=>{setCursors([null]);app.bump();}}>
      {l.e ? <ErrBox e={l.e} retry={l.reload} /> : l.l && !l.d ? <Loading /> : (l.d ?? []).length ? <View style={s.cardFlat}><Divided>{(l.d ?? []).map(x => <Row key={x.id} title={x.title ?? x.meta?.title ?? String(x.action).replace(/_/g, ' ')} sub={ago(x.at)} />)}</Divided></View> : <View style={s.card}><Empty icon="history" title={accountCopy("copy_a76cf7376c3b", "Nothing logged yet")} /></View>}
      {isGoodiesWorkspace(app)?<View style={s.row}>{cursors.length>1?<Btn label={accountCopy("copy_a57b08a480b8", "Previous")} kind="soft" disabled={l.l} onPress={()=>setCursors(c=>c.slice(0,-1))}/>:null}{l.d?.length===80?<Btn label={accountCopy("copy_1ff57a29d7c9", "Next")} kind="soft" disabled={l.l} onPress={()=>setCursors(c=>[...c,l.d![l.d!.length-1].cursor])}/>:null}</View>:null}
    </Pg>
  );
}
const SUPPORT_EMAIL = (process.env as any).EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@wantiss.com';
export function HelpPage() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

  const app = useApp(), s = useS(), t = useTheme();
  const cats = ['Account and registration', 'Listings and publishing', 'Orders and bookings', 'Payments and payouts', 'Refunds and disputes', 'Promotions and vouchers', 'Technical problems'];
  const mail = (c: string) => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${c} · ${app.biz.name}`)}&body=${encodeURIComponent(`\n\nBusiness reference: ${app.biz.id}`)}`).catch(() => app.toast('No email app found'));
  return <Pg title={accountCopy("copy_3e382536ad47", "Help and support")} onBack={app.back}><View style={s.cardFlat}><Divided>{cats.map(c => <Row key={c} title={c} sub="Opens an email with your business reference" onPress={() => mail(c)} right={<Icon name="chevron-right" size={18} color={t.mute} />} />)}</Divided></View></Pg>;
}
function confirmSecurityAction(title: string, message: string | undefined, cancel: string, confirm: {text: string; style?: 'destructive'; onPress: () => void}) {
  if (Platform.OS === 'web') {
    if (window.confirm(message ? `${title}\n\n${message}` : title)) confirm.onPress();
    return;
  }
  Alert.alert(title, message, [{ text: cancel, style: 'cancel' }, confirm]);
}

function BusinessDataExportRow() {
  const accountCopy = useManagedAccountCopy('dictionary.account.vendor.businessspaceaccountscreens');
  const app = useApp(), theme = useTheme(), styles = useS();
  const [state, setState] = useState<{status: 'idle' | 'pending' | 'failed'} | {status: 'received'; id: string}>({status: 'idle'});
  const attempt = useRef<{id: string; pending: boolean; confirmed: boolean} | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const send = async () => {
    if (!mounted.current || attempt.current?.pending || attempt.current?.confirmed) return;
    const current = attempt.current ?? {id: createBusinessExportRequestId(), pending: false, confirmed: false};
    attempt.current = current;
    current.pending = true;
    setState({status: 'pending'});
    try {
      const id = await confirmBusinessDataExport(app, current.id);
      current.confirmed = true;
      if (mounted.current) setState({status: 'received', id});
    } catch {
      if (mounted.current) setState({status: 'failed'});
    } finally {
      current.pending = false;
    }
  };

  const copy = state.status === 'received' ? accountCopy("copy_a4f2137dc0f7", "Request received. Support will review your request.")
    : state.status === 'failed' ? accountCopy("copy_1bc87c67fcaf", "Your request could not be confirmed. Tap to check again.")
    : state.status === 'pending' ? accountCopy("copy_7d754668df83", "Sending your request…")
    : accountCopy("copy_98f15612387e", "Your data export request goes to Support for review.");
  const canSend = state.status === 'idle' || state.status === 'failed';

  return <>
    <Row title={accountCopy("copy_edbfbe26317e", "Download my data")} sub={copy}
      onPress={canSend ? () => { void send(); } : undefined}
      right={canSend ? <Icon name="chevron-right" size={18} color={theme.mute} /> : null} />
    {state.status === 'received' ? <Text selectable style={styles.sub}>{state.id}</Text> : null}
  </>;
}

export function SecurityPage() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

  const app = useApp(), s = useS(), t = useTheme(), a = useAct();
  const f = useQ(async () => { const { data, error } = await supabase.auth.mfa.listFactors(); if (error) throw error; return (data?.totp ?? []).filter((x: any) => x.status === 'verified'); }, [app.tick]);
  const factor = (f.d ?? [])[0];
  return (
    <Pg title={accountCopy("copy_1418baab9c29", "Security and privacy")} onBack={app.back}>
      {f.e?<ErrBox e={f.e} retry={f.reload}/>:null}
      <View style={s.cardFlat}><Divided>
        <Row title={accountCopy("copy_3f9c991f63a9", "Change password")} onPress={() => app.sheet('password')} right={<Icon name="chevron-right" size={18} color={t.mute} />} />
        <Row title={accountCopy("copy_7c0ff7eab32d", "Two-step verification")} sub={f.l && !f.d ? 'Checking…' : factor ? 'On · authenticator app' : 'Add a second check when you sign in'} right={<Toggle disabled={!!f.e || f.l} value={!!factor} onValueChange={(v: boolean) => {
          if (v) app.sheet('mfa');
          else if (factor) confirmSecurityAction('Turn off two-step verification?', undefined, 'Keep on', {
            text: 'Turn off', style: 'destructive',
            onPress: () => a.run(async () => {
              const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
              if (error) throw error;
              f.reload();
            }, 'Two-step verification off'),
          });
        }} />} />
        <Row title={accountCopy("copy_4a02c976081d", "Sign out of other devices")} onPress={() => confirmSecurityAction('Sign out everywhere else?', 'Other devices will need to sign in again.', 'Cancel', {
          text: 'Sign out',
          onPress: () => a.run(async () => {
            const { error } = await supabase.auth.signOut({ scope: 'others' });
            if (error) throw error;
          }, 'Other devices signed out'),
        })} right={<Icon name="chevron-right" size={18} color={t.mute} />} />
      </Divided></View>
      <Section title={accountCopy("copy_ee5ef73aae18", "Your data")} />
      <View style={s.cardFlat}><Divided>
        <BusinessDataExportRow key={JSON.stringify([app.userId, app.biz.id])} />
        <Row title={<Text style={{ color: t.badFg, fontWeight: '500' }}>{accountCopy("copy_a2e20a335700", "Delete account")}</Text>} sub="Available once your orders and balances are settled" onPress={() => confirmSecurityAction('Delete your account?', 'This cannot be undone.', 'Cancel', {
          text: 'Request deletion', style: 'destructive',
          onPress: () => a.run(() => requestBusinessData(app, 'delete'), 'Deletion request received. Support will review your settled orders and balances.'),
        })} right={<Icon name="chevron-right" size={18} color={t.mute} />} />
      </Divided></View>
    </Pg>
  );
}

/* ---------- business information ---------- */
export function BusinessInfoPage() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspaceaccountscreens");

  const app = useApp(), s = useS(), t = useTheme(), a = useAct(), b = app.biz;
  const { width } = useWindowDimensions();
  const narrowWeb = Platform.OS === 'web' && width < 370;
  const [f, setF] = useState(() => ({ name: b.name, goodies_store_id: b.goodies_store_id ?? '', description: b.description ?? '', phone_country: b.phone_country ?? 'NG', phone: b.phone ?? '', email: b.email ?? '', website: b.website ?? '', address: b.address ?? '', city: b.city ?? '', country: b.country ?? 'NG', delivery_modes: b.delivery_modes ?? [], hours: normalizeBusinessHours(b.hours), logo_url: b.logo_url, accept_scheduled_orders: !!b.accept_scheduled_orders, scheduled_order_start_minutes: Number(b.scheduled_order_start_minutes ?? 60) }));
  const [picker, setPicker] = useState<null | 'phone' | 'country'>(null), [cq, setCq] = useState('');
  const phoneTrigger = useRef<View>(null);
  const countryTrigger = useRef<View>(null);
  const closePicker = useCallback(() => {
    const trigger = picker === 'phone' ? phoneTrigger : countryTrigger;
    setPicker(null);
    setCq('');
    if (Platform.OS === 'web') requestAnimationFrame(() => trigger.current?.focus());
  }, [picker]);
  useEffect(() => {
    if (!picker) return;
    if (Platform.OS === 'web') {
      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        closePicker();
      };
      // React Native Web TextInput stops key events before they bubble.
      document.addEventListener('keydown', onKeyDown, true);
      return () => document.removeEventListener('keydown', onKeyDown, true);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      closePicker();
      return true;
    });
    return () => subscription.remove();
  }, [picker, closePicker]);
  const stores = useQ(() => q<any[]>(supabase.from('goodies_store_schedules').select('store_id,store_name,business_name').eq('business_id', b.id).order('store_id')), [b.id]);
  const [vendorQr, setVendorQr] = useState<any>(null);
  useEffect(() => {
    let active = true;
    if (!b.is_live || b.verification === 'restricted') { setVendorQr(null); return () => { active = false; }; }
    void Promise.resolve(supabase.rpc('issue_qr_identity', { p_qr_type: 'vendor_shop', p_business_id: b.id })).then(({ data, error }) => {
      if (active && !error && data?.token) setVendorQr(data);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [b.id, b.is_live, b.verification]);
  const set = (k: string, v: any) => setF(p => ({ ...p, [k]: v }));
  const logo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { app.toast('Allow photo access to choose a logo'); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (r.canceled) return;
    await a.run(async () => {
      const m = await ImageManipulator.manipulateAsync(r.assets[0].uri, [{ resize: { width: 600 } }], { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG });
      const b64 = await FileSystem.readAsStringAsync(m.uri, { encoding: FileSystem.EncodingType.Base64 });
      const path = `${b.id}/logo/${uuid()}.jpg`;
      const { error } = await supabase.storage.from('listing-photos').upload(path, decode(b64), { contentType: 'image/jpeg' });
      if (error) throw error;
      set('logo_url', publicUrl(path));
    });
  };
  const save = () => {
    if (f.name.trim().length < 2) { app.toast('Enter your business name'); return; }
    if (f.phone && (f.phone.length < 6 || f.phone.length > 14)) { app.toast('Enter a valid phone number'); return; }
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) { app.toast('Enter a valid email'); return; }
    const missingHours = DAYS.find(day => !f.hours[day].closed && (!f.hours[day].open || !f.hours[day].close));
    if (missingHours) { app.toast(`Enter opening and closing times for ${missingHours}`); return; }
    a.run(async () => {
      await q(supabase.rpc('update_my_business_info', { p_business: b.id, p_fields: { ...(f.goodies_store_id !== (b.goodies_store_id ?? '') ? {goodies_store_id: f.goodies_store_id || null} : {}), name: f.name.trim(), description: f.description || null, phone: f.phone || null, phone_country: f.phone_country, email: f.email || null, website: f.website || null, address: f.address || null, city: f.city || null, country: f.country, delivery_modes: f.delivery_modes, hours: f.hours, logo_url: f.logo_url, accept_scheduled_orders: !!f.accept_scheduled_orders, scheduled_order_start_minutes: Math.max(0, Math.min(1440, Number(f.scheduled_order_start_minutes) || 0)) } }) as any);
      await app.reloadBiz();
      app.back();
    }, 'Business information saved');
  };
  const pc = countryOf(f.phone_country);
  const country = countryOf(f.country);
  const pickerTitle = picker === 'phone' ? 'Country code' : 'Country';
  const query = cq.trim().toLowerCase();
  const list = COUNTRIES.filter(({ name, dial, code }) =>
    name.toLowerCase().includes(query) || code.toLowerCase().includes(query) || `+${dial}`.includes(query));
  const tfield = (k: string, label: string, extra: any = {}) => <Field label={label} value={(f as any)[k]} onChangeText={(v: string) => set(k, v)} {...extra} />;
  return (
    <>
      <Pg title={accountCopy("copy_bd283f397d34", "Business information")} onBack={app.back}>
        <View style={[s.card, { gap: 12 }]}>
          <Text style={s.title}>{accountCopy("copy_7cbbdd915163", "Shop QR and Vendor ID")}</Text>
          <Text style={s.mut}>{accountCopy("copy_57c8a213fc16", "Keep this permanent ID for your business. Customers can scan the blue QR to open your public shop.")}</Text>
          <View style={[s.row, { alignItems: 'center', gap: 14 }]}>
            <View style={{ width: 104, height: 104, backgroundColor: '#FFFFFF', borderRadius: 12, padding: 7, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#C7DDFB' }}>
              {vendorQr?.token ? <QRCode value={`wantiss://qr?token=${vendorQr.token}`} size={88} color="#397BC6" backgroundColor="#FFFFFF" /> : <Icon name="qrcode" size={46} color={t.mute} />}
            </View>
            <View style={s.g}>
              <Text style={s.label}>{accountCopy("copy_e6dc27249612", "PERMANENT VENDOR ID")}</Text>
              <Text selectable style={{ color: t.ink, fontSize: 16, fontWeight: '500', letterSpacing: 0.6 }}>{b.vendor_id ?? 'Assigning Vendor ID…'}</Text>
              <Text style={[s.mut, { marginTop: 6 }]}>{vendorQr?.token ? accountCopy("copy_23c02be823ba", "Your shop QR is ready.") : b.is_live ? accountCopy("copy_539c15d3b9ff", "Shop QR is loading or unavailable.") : accountCopy("copy_e05cb335eb16", "Publish your shop to activate its QR.")}</Text>
            </View>
          </View>
        </View>
        <View style={[s.card, s.row]}>
          <Pressable onPress={logo}><View><Avatar text={initials(f.name || 'B')} size={64} radius={18} logo={f.logo_url} /><View style={{ position: 'absolute', right: -6, bottom: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: t.blue, alignItems: 'center', justifyContent: 'center' }}><Icon name="camera-outline" size={14} color="#fff" /></View></View></Pressable>
          <View style={s.g}><Text style={s.rt}>{accountCopy("copy_2ba76c2bfc41", "Business logo")}</Text><Text style={s.mut}>{accountCopy("copy_ca6a7fbb1626", "Square image, shown on your listings and profile.")}</Text>{f.logo_url ? <Pressable onPress={() => set('logo_url', null)}><Text style={[s.link, { color: t.bad, marginTop: 4 }]}>{accountCopy("copy_c3812fc4acb8", "Remove")}</Text></Pressable> : null}</View>
        </View>
        <View style={s.card}>
          {tfield('name', 'Business name *')}
          <Field label={accountCopy("copy_526e0087cc3f", "Description")} multiline value={f.description} onChangeText={(v: string) => set('description', v)} style={{ height: 90, paddingTop: 12, textAlignVertical: 'top' }} />
          <Text style={s.label}>{accountCopy("copy_306f1bb20677", "Phone number")}</Text>
          <View style={[s.row, { gap: 8 }]}>
            <Pressable ref={phoneTrigger} testID="business-information-phone-country" accessibilityRole="button" accessibilityLabel={`Country code, ${pc.name} +${pc.dial}`} onPress={() => setPicker('phone')} style={[s.fld, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}><Text style={{ fontSize: 20 }}>{flagOf(pc.code)}</Text><Text style={{ color: t.ink, fontWeight: '500' }}>+{pc.dial}</Text><Icon name="chevron-down" size={14} color={t.mute} /></Pressable>
            <TextInput style={[s.fld, { flex: 1 }]} keyboardType="phone-pad" value={f.phone} placeholder={accountCopy("copy_306f1bb20677", "Phone number")} placeholderTextColor={t.mute} onChangeText={v => set('phone', v.replace(/[^0-9]/g, ''))} />
          </View>
          {tfield('email', 'Business email', { keyboardType: 'email-address', autoCapitalize: 'none' })}
          {tfield('website', 'Website (optional)', { keyboardType: 'url', autoCapitalize: 'none' })}
        </View>
        <View style={s.card}>
          <Text style={s.title}>{accountCopy("copy_15b61974b270", "Location")}</Text>
          {tfield('address', 'Street address')}{tfield('city', 'City')}
          <Text style={s.label}>{accountCopy("copy_701d021d08c5", "Country")}</Text>
          <Pressable ref={countryTrigger} testID="business-information-country" accessibilityRole="button" accessibilityLabel={`Country, ${country.name}`} onPress={() => setPicker('country')} style={[s.fld, { flexDirection: 'row', alignItems: 'center', gap: 8 }]}><Text style={{ fontSize: 20 }}>{flagOf(country.code)}</Text><Text style={{ color: t.ink, flex: 1 }}>{country.name}</Text><Icon name="chevron-down" size={14} color={t.mute} /></Pressable>
        </View>
        <View style={s.card}><Text style={s.title}>{accountCopy("copy_e9393dad2e78", "Wantiss Goodies store link")}</Text><Text style={[s.mut, { marginTop: 4, marginBottom: 10 }]}>{accountCopy("copy_1aea51f08326", "Choose which Goodies storefront uses this business's opening hours and scheduled-order settings.")}</Text>{stores.l ? <Loading /> : stores.e ? <ErrBox e={stores.e} retry={stores.reload} /> : null}<View style={{ gap: 8 }}>{[{id:'',n:'Not linked to Goodies'},...(stores.d || []).map((x: any)=>({id:x.store_id,n:x.store_name || x.business_name || b.name}))].map((x: any)=><Pressable key={x.id || 'none'} onPress={()=>set('goodies_store_id',x.id)} style={[s.row,{padding:10,borderRadius:10,borderWidth:1,borderColor:f.goodies_store_id===x.id?t.blue:t.line,backgroundColor:f.goodies_store_id===x.id?t.soft:'transparent'}]}><Text style={{color:t.ink,flex:1,fontWeight:f.goodies_store_id===x.id?'700':'500'}}>{x.n}</Text>{f.goodies_store_id===x.id?<Icon name="check-circle" size={18} color={t.blue}/>:null}</Pressable>)}</View></View>
      <View style={s.card}><Text style={s.title}>{accountCopy("copy_7a0f5c50390a", "Fulfilment")}</Text><View style={{ marginTop: 10 }}><Wrap multi items={['Delivery', 'Pickup']} value={f.delivery_modes} onChange={(v: string[]) => set('delivery_modes', v)} /></View><View style={[s.row, { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: t.line }]}><View style={{ flex: 1, paddingRight: 12 }}><Text style={s.rt}>{accountCopy("copy_df578644e373", "Accept scheduled orders while closed")}</Text><Text style={[s.mut, { marginTop: 4 }]}>{accountCopy("copy_dacf1f24efb0", "Customers can place an order for a future opening-time slot. Orders must not be prepared until the scheduled time.")}</Text></View><Toggle value={!!f.accept_scheduled_orders} onValueChange={(v: boolean) => set('accept_scheduled_orders', v)} /></View>{f.accept_scheduled_orders ? <View style={{ marginTop: 12 }}><Text style={s.label}>{accountCopy("copy_6ec5ce6d1289", "Earliest order after opening (minutes)")}</Text><Text style={[s.mut, { marginBottom: 8 }]}>{accountCopy("copy_22d4d6b37439", "Example: open at 9:00 AM + 60 minutes means the first selectable order is 10:00 AM.")}</Text><TextInput style={s.fld} keyboardType="number-pad" value={String(f.scheduled_order_start_minutes)} onChangeText={(v: string) => set('scheduled_order_start_minutes', v.replace(/[^0-9]/g, ''))} placeholder={accountCopy("copy_3d374f26e401", "60 minutes")} placeholderTextColor={t.mute} /></View> : null}</View>
        <View style={s.cardFlat}>
          <View style={[s.row, { paddingTop: 14 }]}><Text style={[s.title, { flex: 1 }]}>{accountCopy("copy_7c01795782fe", "Opening hours")}</Text><Pressable onPress={() => { const m = f.hours.Monday; set('hours', Object.fromEntries(DAYS.map(d => [d, { ...m }]))); }}><Text style={s.link}>{accountCopy("copy_ed26d12bbd91", "Copy Monday to all")}</Text></Pressable></View>
          <Divided>{DAYS.map(d => { const h = f.hours[d]; const stacked = narrowWeb && !h.closed; const up = (p: any) => set('hours', { ...f.hours, [d]: { ...h, ...p } }); return (
            <View key={d} style={[s.row, { paddingVertical: 9 }, stacked && { flexWrap: 'wrap', rowGap: 6 }]}>
              <Text style={[s.rt, { width: stacked ? '100%' : Platform.OS === 'web' ? 72 : 86 }]}>{d}</Text>
              {h.closed ? <Text style={[s.mut, { flex: 1 }]}>{accountCopy("copy_c21ead0614e7", "Closed")}</Text> : (
                <View style={[s.row, { flex: 1, gap: 6 }]}>
                  <View style={{ flex: 1 }}><DateField type="time" value={h.open} accessibilityLabel={`${d} opening time`} onChange={(v: string) => up({ open: v })} /></View>
                  <Text style={s.mut}>–</Text>
                  <View style={{ flex: 1 }}><DateField type="time" value={h.close} accessibilityLabel={`${d} closing time`} onChange={(v: string) => up({ close: v })} /></View>
                </View>
              )}
              <Toggle value={!h.closed} onValueChange={() => up({ closed: !h.closed })} />
            </View>); })}</Divided>
        </View>
        <Btn label={accountCopy("copy_dd0ae7a5cbcf", "Save changes")} disabled={stores.l || !!stores.e} busy={a.busy} onPress={save} />
        <Btn kind="danger" label={accountCopy("copy_a1c22596e172", "Delete business")} onPress={() => app.sheet('delete')} />
      </Pg>
      {picker ? (
        <View role="dialog" accessibilityLabel={pickerTitle} accessibilityViewIsModal aria-modal onAccessibilityEscape={closePicker} style={{ ...StyleSheet.absoluteFill, zIndex: 35, backgroundColor: t.bg, paddingTop: 60 }}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: 16, gap: 10, flex: 1 }}>
            <View style={s.row}>
              <Text style={[s.h1, { flex: 1, fontSize: 20 }]}>{pickerTitle}</Text>
              <Pressable testID="business-information-country-close" accessibilityRole="button" accessibilityLabel={accountCopy("copy_fb7e30bb89f8", "Close country picker")} hitSlop={8} onPress={closePicker}><Icon name="close" size={24} /></Pressable>
            </View>
            <TextInput testID="business-information-country-search" accessibilityLabel={`Search ${pickerTitle.toLowerCase()}`} style={s.fld} value={cq} onChangeText={setCq} placeholder={accountCopy("copy_49c266baaaa7", "Search")} placeholderTextColor={t.mute} autoFocus />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
              {list.length === 0 ? <Text accessibilityLiveRegion="polite" style={s.mut}>{accountCopy("copy_5bf56eb88f7b", "No countries found.")}</Text> : null}
              {list.map(c => <Pressable key={c.code} accessibilityRole="button" accessibilityLabel={picker === 'phone' ? `${c.name} +${c.dial}` : c.name} onPress={() => {
                set(picker === 'phone' ? 'phone_country' : 'country', c.code);
                closePicker();
              }} style={[s.ar, s.div]}><Text style={{ fontSize: 22 }}>{flagOf(c.code)}</Text><Text style={[s.rt, { flex: 1 }]}>{c.name}</Text>{picker === 'phone' ? <Text style={s.mut}>+{c.dial}</Text> : null}</Pressable>)}
            </ScrollView>
          </View>
          </KeyboardAvoidingView>
        </View>
      ) : null}
    </>
  );
}

/* ---------- sheets ---------- */
const APP_URL = (process.env as any).EXPO_PUBLIC_APP_URL ?? 'https://app.wantiss.com';
