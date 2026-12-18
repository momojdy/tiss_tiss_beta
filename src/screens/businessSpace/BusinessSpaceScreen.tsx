import {bottomNavAnchor, bottomNavBackground, bottomNavFrame} from '../../shared/ui/bottomNavigation';
import {useFeatureAppearance} from '../../shared/appearance/useAppearance';
import {featureOrigin} from '../../shared/featurePalette/contract';
import {loadBusinessPreferences,saveBusinessPreferences} from '../../services/goodiesWorkspace';
import {isGoodiesBusiness,saveGoodiesVendorLanguage} from '../../services/goodiesSettlement';
import {WANTISS_LANGUAGES,wantissLocale} from '../../lib/locales';
import {goodiesBusinessNotificationTarget,goodiesNotificationWorkspace} from '../../features/Goodies/notifications';
import {resolveGoodiesVendorLabel} from './BusinessSpaceGoodiesLabels';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, AppState, BackHandler, Image, KeyboardAvoidingView, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, G, Line, Polyline, Rect, SvgXml, Text as SvgText } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../../lib/supabase';
import {generalShopHeartbeat} from '../../lib/generalCommerce';
import {SHOP_HEARTBEAT_MS} from '../../lib/generalShopChat';
import {GOODIES_PUSH_RELEASED} from '../../services/goodiesPush';

import { canManageStayzProperty } from './stayzWorkspaceAccess';
import { FX, FM, LIGHT, DARK, ThemeCtx, useTheme, useS, errText, Biz, Meta, Range, DEFAULT_RULES, presetRange, rpc, q, useQ, App, AppCtx, ArgCtx, useAct, Btn, Field, Skel, ErrBox, PanelSheet, ListingWizard } from "./BusinessSpaceShared";
import { GoodiesToolsPage, GoodiesStorePage, GoodiesProductsPage, GoodiesBuilderEditPage, GoodiesRequestsPage, GoodiesReviewsPage } from "./BusinessSpaceGoodies";
import { GoodiesOrdersPage } from "./BusinessSpaceGoodiesOrders";
import { Home } from "./BusinessSpaceHomeScreen";
import { ActionsPage, ActivityPage, ExplorePage, ChartsPage } from "./BusinessSpaceActivityScreens";
import { FeatureRoute, FeaturesPanel, OrdersPanel, ListingsPanel, PayoutsPanel } from "./BusinessSpaceMarketplaceScreens";
import { MessagesPage, ConversationPage, NotificationsPage, SearchPage, SearchHandle } from "./BusinessSpaceCommunicationScreens";
import { PromotionsPage, RegistrationPage, AuditPage, HelpPage, SecurityPage, BusinessInfoPage } from "./BusinessSpaceAccountScreens";
import { SheetHost } from "./BusinessSpaceSheets";
import { BusinessSpaceOnboarding } from './BusinessSpaceApplication';

/* ---------- notifications handler (foreground) ---------- */
Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

const BUSINESS_REQUEST_TIMEOUT_MS = 15000;

function withBusinessRequestTimeout<T>(request: PromiseLike<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label} timed out. Please check your connection and try again.`)), BUSINESS_REQUEST_TIMEOUT_MS);
    Promise.resolve(request).then(
      value => { clearTimeout(timeout); resolve(value); },
      error => { clearTimeout(timeout); reject(error); },
    );
  });
}

// A known absent legacy relation is different from a failed authorization or network request.
export function isMissingLegacyRelation(error:unknown):boolean {
  if(!error||typeof error!=='object'||!('code' in error))return false;
  return error.code==='PGRST205'||error.code==='42P01';
}

const BIZ_COLS = 'id,name,vendor_id,verification,catalogue_onboarding,payout_ready,is_live,created_at,description,phone,phone_country,email,website,address,city,country,delivery_modes,hours,logo_url,accept_scheduled_orders,scheduled_order_start_minutes,goodies_store_id';
const PAGES: Record<string, () => React.ReactElement> = {
  feature: FeatureRoute, explore: ExplorePage, charts: ChartsPage, actions: ActionsPage, activity: ActivityPage, messages: MessagesPage, conversation: ConversationPage,
  notifications: NotificationsPage, search: SearchPage, promotions: PromotionsPage, registration: RegistrationPage, audit: AuditPage, help: HelpPage, security: SecurityPage, businessInfo: BusinessInfoPage,
  goodiesTools: GoodiesToolsPage, goodiesStore: GoodiesStorePage, goodiesProducts: GoodiesProductsPage, goodiesBuilder: GoodiesBuilderEditPage, goodiesRequests: GoodiesRequestsPage, goodiesOrders: GoodiesOrdersPage, goodiesReviews: GoodiesReviewsPage,
};
const TABS: [string, string, string | null][] = [['Overview', 'view-dashboard-outline', null], ['Features', 'view-grid-outline', 'features'], ['Orders', 'clipboard-list-outline', 'orders'], ['Listings', 'text-box-multiple-outline', 'listings'], ['Payouts', 'bank-outline', 'payouts']];

export default function BusinessSpaceScreen({ onSignOut, onSwitchToBuyer, onOpenWallet,initialGoodiesNotification,onGoodiesNotificationHandled,onGoodiesWorkspaceActive }: { onSignOut: () => void; onSwitchToBuyer: () => void; onOpenWallet?: () => void;initialGoodiesNotification?:Record<string,any>|null;onGoodiesNotificationHandled?:()=>void;onGoodiesWorkspaceActive?:(active:boolean)=>void }) {
  const [legacyDark,setLegacyDark]=useState(false);
  useEffect(()=>{let active=true;AsyncStorage.getItem('bs.dark').then(v=>{if(active&&v!=null)setLegacyDark(v==='1');}).catch(()=>undefined);return()=>{active=false;};},[]);
  const {dark,setMode}=useFeatureAppearance('business',legacyDark?'dark':'light');
  const setDark=(d:boolean)=>{void setMode(d?'dark':'light');};
  const signOut = async () => { try { await onSignOut(); } catch { Alert.alert('Could not sign out', 'Please try again.'); } };
  return (
    <SafeAreaProvider>
      <ThemeCtx.Provider value={dark ? DARK : LIGHT}>
        <Gate dark={dark} setDark={setDark} onSignOut={signOut} onBuyer={onSwitchToBuyer} onWallet={onOpenWallet} initialGoodiesNotification={initialGoodiesNotification} onGoodiesNotificationHandled={onGoodiesNotificationHandled} onGoodiesWorkspaceActive={onGoodiesWorkspaceActive} />
      </ThemeCtx.Provider>
    </SafeAreaProvider>
  );
}

/** Loads the signed-in user and their businesses, then hands over to the workspace. */
function Gate({ dark, setDark, onSignOut, onBuyer, onWallet,initialGoodiesNotification,onGoodiesNotificationHandled,onGoodiesWorkspaceActive }: any) {
  const t = useTheme(), ins = useSafeAreaInsets();
  const [user, setUser] = useState<{ id: string; email: string; name: string; businessName: string } | null>(null), [uerr, setUerr] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await withBusinessRequestTimeout(supabase.auth.getUser(), 'Loading your Business Space session');
        if (error || !data.user) throw error ?? new Error('Your session has expired. Please sign in again.');
        const p = await withBusinessRequestTimeout(supabase.from('profiles').select('full_name').eq('id', data.user.id).maybeSingle(), 'Loading your profile');
        const businessName = data.user.user_metadata?.business_name;
        setUser({ id: data.user.id, email: data.user.email ?? '', name: p.data?.full_name ?? data.user.user_metadata?.full_name ?? (data.user.email ?? '').split('@')[0], businessName: typeof businessName === 'string' ? businessName : '' });
      } catch (e) { setUerr(errText(e)); }
    })();
  }, []);
  const mem = useQ(async () => {
    // Only a completed access check can select onboarding or the workspace.
    if (!user) return null;
    const rows = await withBusinessRequestTimeout(q<any[]>(supabase.from('business_members').select(`role,businesses(${BIZ_COLS})`).eq('user_id', user.id)), 'Loading your businesses');
    return rows.filter(r => r.businesses).map(r => ({ ...r.businesses, role: r.role })) as Biz[];
  }, [user?.id]);
  if (uerr) return <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, paddingTop: ins.top + 40 }}><ErrBox e={uerr} retry={onSignOut} /></View>;
  if (user && mem.e) return <View style={{ flex: 1, backgroundColor: t.bg, padding: 24, paddingTop: ins.top + 40 }}><ErrBox e={mem.e} retry={mem.reload} /></View>;
  const list = mem.d;
  if (!user || !list) return <View style={{ flex: 1, backgroundColor: t.bg, padding: 16, paddingTop: ins.top + 20, gap: 12 }}><Skel h={56} /><Skel h={90} /><Skel h={300} /></View>;
  if (!list.length) return <BusinessSpaceOnboarding key={user.id} userId={user.id} businessName={user.businessName} onRefreshAccess={mem.reload} onBuyer={onBuyer} onSignOut={onSignOut} />;
  return <Workspace user={user} bizList={list} reloadBiz={mem.reload} dark={dark} setDark={setDark} onSignOut={onSignOut} onBuyer={onBuyer} onWallet={onWallet} initialGoodiesNotification={initialGoodiesNotification} onGoodiesNotificationHandled={onGoodiesNotificationHandled} onGoodiesWorkspaceActive={onGoodiesWorkspaceActive} />;
}

/** Everything that needs an active business. */
function Workspace({ user, bizList, reloadBiz, dark, setDark, onSignOut, onBuyer, onWallet,initialGoodiesNotification,onGoodiesNotificationHandled,onGoodiesWorkspaceActive }: any) {
  const t = useTheme(), ins = useSafeAreaInsets(), s = useS();
  const [bizId, setBizId] = useState<string>(''), [tick, setTick] = useState(0), [range, setRange] = useState<Range>(presetRange('30D'));
  const [stack, setStack] = useState<{ page: string; arg?: any; fromProfile?: boolean }[]>([]);
  const [searchDraft, setSearchDraft] = useState({ query: '', scope: 'All' });
  const [panel, setPanel] = useState<{ name: string; fromProfile?: boolean } | null>(null), [sheet, setSheet] = useState<{ name: string; arg?: any } | null>(null), [wiz, setWiz] = useState<{ feature: string; id?: string | null } | null>(null);
  const [toastT, setToastT] = useState<string | null>(null), [regDismissed, setRegDismissed] = useState(false), [pref, setPrefS] = useState({ push: true, email: false }), [lang, setLangS] = useState('English');
  const toastTimer = useRef<any>(null), bgAt = useRef(0),prefSaving=useRef(false);
  const [businessSelectionReady,setBusinessSelectionReady]=useState(false);
  useEffect(() => { AsyncStorage.getItem('bs.biz').then(v => { if (v) setBizId(v); }).catch(() => undefined).finally(()=>setBusinessSelectionReady(true)); AsyncStorage.getItem('bs.lang').then(v => { if (v) setLangS(v); }).catch(() => undefined); }, []);
  const biz: Biz = bizList.find((b: Biz) => b.id === bizId) ?? bizList[0];
  useEffect(()=>{
    if(!businessSelectionReady||!biz?.id||!user?.id)return;
    const controller=new AbortController();let busy=false;
    const beat=async()=>{
      if(busy||controller.signal.aborted||AppState.currentState!=='active')return;
      busy=true;
      try{await generalShopHeartbeat(biz.id,controller.signal);}catch{/* Never fabricate presence if offline. */}finally{busy=false;}
    };
    void beat();
    const interval=setInterval(()=>void beat(),SHOP_HEARTBEAT_MS);
    const subscription=AppState.addEventListener('change',state=>{if(state==='active')void beat();});
    return()=>{controller.abort();clearInterval(interval);subscription.remove();};
  },[businessSelectionReady,biz?.id,user?.id]);
  const bump = useCallback(() => setTick(x => x + 1), []);
  const toast = useCallback((m: string) => { setToastT(m); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToastT(null), 2600); }, []);

  /* the registration reminder returns whenever the app is opened again */
  useEffect(() => {
    const sub = AppState.addEventListener('change', st => { if (st === 'background' || st === 'inactive') bgAt.current = bgAt.current || Date.now(); else if (st === 'active') { if (bgAt.current && Date.now() - bgAt.current > 20000) setRegDismissed(false); bgAt.current = 0; } });
    return () => sub.remove();
  }, []);

  const meta = useQ<Meta>(async () => {
    const feats=await q<any[]>(supabase.from('business_features').select('feature,status').eq('business_id',biz.id));
    const goodiesScope=(!!biz.goodies_store_id||feats.some(row=>row.feature==='goodies'))&&feats.every(row=>row.feature==='goodies'||(row.feature==='general'&&row.status!=='active'));
    const [lc,un,cv,pm,rules]=await Promise.all([
      goodiesScope?supabase.from('goodies_products').select('id',{count:'exact',head:true}).eq('business_id',biz.id):supabase.from('listings').select('id',{count:'exact',head:true}).eq('business_id',biz.id).neq('status','archived'),
      supabase.from('notifications').select('feature_name',{count:'exact'}).eq('user_id',user.id).contains('metadata',{business_id:biz.id}).eq('read',false),
      q<any[]>(supabase.from('conversations').select('unread_business,feature').eq('business_id',biz.id)),
      goodiesScope?Promise.resolve({data:null,error:null}):supabase.from('payout_methods').select('status,last4').eq('business_id',biz.id).order('created_at',{ascending:false}).limit(1).maybeSingle(),
      goodiesScope?Promise.resolve({data:[],error:null}):supabase.from('payout_rules').select('*').order('sort'),
    ]);
    // General and Goodies have their own catalogues and payout APIs. Old deployments
    // may not expose the retired generic tables. Keep real feature access and unread
    // data available, without inventing listing counts or payout eligibility.
    if(un.error)throw un.error;
    for(const response of [lc,pm,rules])if(response.error&&(goodiesScope||!isMissingLegacyRelation(response.error)))throw response.error;
    // PostgREST can return an empty HEAD response for a missing relation.
    const legacyListingsAvailable=goodiesScope||(!lc.error&&lc.count!==null&&Number.isSafeInteger(lc.count)&&lc.count>=0);
    const legacyPayoutsAvailable=goodiesScope||(!pm.error&&!rules.error);
    const rr: any[] = rules.data ?? [];
    return {
      legacyListingsAvailable, legacyPayoutsAvailable,
      feats: feats.filter(f => FX.FM[f.feature] && (f.feature !== 'general' || f.status === 'active')), listings: lc.count ?? 0, unreadN: un.count ?? 0, unreadM: cv.reduce((a, c) => a + (c.unread_business ?? 0), 0),
      paletteBusinessId: biz.id,
      notificationOrigins: un.data?.length === un.count ? (un.data??[]).map(row=>featureOrigin(row.feature_name)) : [],
      messageOrigins: cv.filter(c=>c.unread_business>0).map(c=>featureOrigin(c.feature)),
      payout: legacyPayoutsAvailable&&pm.data ? { status: pm.data.status, last4: pm.data.last4 } : null,
      rules: !legacyPayoutsAvailable?[]:rr.length ? rr.map(r => ({ method: r.method, name: r.name, cap: Number(r.cap), window_days: r.window_days, fee: Number(r.fee), eta: r.eta ?? '', needs_bank: r.needs_bank })) : DEFAULT_RULES,
      minWithdrawal: rr.length ? Number(rr[0].min_withdrawal ?? 5) : 5,
    };
  }, [biz.id, user.id, tick]);
  const currentMeta=meta.d?.paletteBusinessId===biz.id?meta.d:null;
  const m: Meta = currentMeta ?? { feats: [], listings: 0, unreadN: 0, unreadM: 0, payout: null, rules: DEFAULT_RULES, minWithdrawal: 5 };

  const goodiesWorkspace=isGoodiesBusiness({biz,meta:m});
  useEffect(()=>{onGoodiesWorkspaceActive?.(goodiesWorkspace);return()=>onGoodiesWorkspaceActive?.(false);},[goodiesWorkspace,onGoodiesWorkspaceActive]);
  useEffect(()=>{let active=true;if(goodiesWorkspace)void supabase.from('user_settings').select('language').eq('user_id',user.id).maybeSingle().then(({data,error})=>{if(active&&!error&&data?.language)setLangS(WANTISS_LANGUAGES.find(row=>row.code===wantissLocale(data.language))!.label);},()=>undefined);return()=>{active=false;};},[user.id,goodiesWorkspace]);
  /* realtime: any change to this business refreshes the screen */
  useEffect(() => {
    let h: any;
    const ch = supabase.channel(`bs-${biz.id}`), kick = () => { clearTimeout(h); h = setTimeout(bump, 400); };
    (goodiesWorkspace?['goodies_orders','goodies_store_schedules','conversations','goodies_products','goodies_builder_configs']:['wallet_ledger','feature_orders','business_activity','listings','conversations','payout_methods','goodies_products','goodies_builder_configs']).forEach(tb => ch.on('postgres_changes' as any, { event: '*', schema: 'public', table: tb, filter: `business_id=eq.${biz.id}` }, kick));
    ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + user.id }, payload => {
      const notice: any = payload.new;kick();
      if (pref.push && !(goodiesWorkspace&&GOODIES_PUSH_RELEASED) && (String(notice?.notification_type || '').startsWith('goodies_ingredient_') || String(notice?.notification_type || '').startsWith('goodies_vendor_'))) {
        void Notifications.scheduleNotificationAsync({ content: { title: String(notice.title || 'Goodies ingredient update'), body: String(notice.body || 'Your ingredient request was updated.'), data: {...(notice.metadata || {}), notification_type: notice.notification_type, destination: notice.destination} }, trigger: null }).catch(()=>toast('An alert could not be shown. Check your device notification settings.'));
      }
    });
    ch.on('postgres_changes' as any, { event: 'INSERT', schema: 'public', table: 'messages' }, kick);
    ch.subscribe();
    return () => { clearTimeout(h); supabase.removeChannel(ch); };
  }, [biz.id,bump,pref.push,goodiesWorkspace,toast]);

  /* preferences, push token, deep links */
  useEffect(()=>{let active=true;void loadBusinessPreferences(user.id).then(p=>{if(active)setPrefS(p);},()=>{if(active){setPrefS({push:false,email:false});toast('Notification preferences could not load. Please try again.');}});return()=>{active=false;};},[user.id,toast]);
  const nav = { go: (page: string, arg?: any) => {
    if(typeof page!=='string'||!Object.hasOwn(PAGES,page)){
      toast(resolveGoodiesVendorLabel('lbl.vendor.shared.ca18449697','Unavailable',wantissLocale(lang)));
      return;
    }
    setStack(st => [...st, { page, arg, fromProfile: sheet?.name === 'profile' }]); setPanel(null); setSheet(null);
  } };
  useEffect(() => {
    if (!pref.push || Platform.OS === 'web' || (goodiesWorkspace&&GOODIES_PUSH_RELEASED)) return;
    (async () => {
      try {
        let { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== 'granted') return;
        if(goodiesWorkspace)return;
        const token = (await Notifications.getExpoPushTokenAsync()).data;
        await rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
      } catch { /* push is optional */ }
    })();
  }, [pref.push,goodiesWorkspace]);
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(r => {
      const d: any = r.notification.request.content.data ?? {};
      if(d.feature==='Goodies'&&d.notification_id)return;
      const targetBusiness=goodiesNotificationWorkspace(d,biz.id,bizList.map((row:Biz)=>row.id));
      if(!targetBusiness)return;
      if(targetBusiness!==biz.id)app.selectBiz(targetBusiness);
      if (d.destination === 'business_general' && String(d.notification_type || '').startsWith('general_import_')) { nav.go('feature', { k: 'general', section: 'access' }); return; }
      const target = goodiesBusinessNotificationTarget(d,targetBusiness);
      if (target) {if(target.page==='payouts')setPanel({name:'payouts'});else nav.go(target.page,target.arg);return;}
      if (d.feature) nav.go('feature', { k: d.feature, focus: d.order }); else if (d.page) nav.go(d.page);
    });
    return () => sub.remove();
  }, [biz.id,bizList]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const handle = (url: string | null) => { if (url && url.includes('/business/payouts')) { WebBrowser.dismissBrowser(); bump(); setPanel({ name: 'payouts' }); } };
    Linking.getInitialURL().then(handle).catch(() => undefined);
    const sub = Linking.addEventListener('url', e => handle(e.url));
    return () => sub.remove();
  }, [bump]);

  const back = useCallback(() => {
    setStack(st => { const x = st[st.length - 1]; if (x?.fromProfile) setSheet({ name: 'profile' }); return st.slice(0, -1); });
  }, []);
  const closePanel = useCallback(() => { setPanel(p => { if (p?.fromProfile) setSheet({ name: 'profile' }); return null; }); }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (wiz) return false;
      if (sheet) { setSheet(null); return true; }
      if (panel) { closePanel(); return true; }
      if (stack.length) { back(); return true; }
      return false;
    });
    return () => sub.remove();
  }, [wiz, sheet, panel, stack.length, back, closePanel]);

  const app: App = {
    workspaceFeature: goodiesWorkspace ? 'goodies' : undefined,
    biz, bizList, meta: m, userId: user.id, email: user.email, name: user.name, tick, bump, toast,
    go: nav.go, back, tab: p => {
      if(p==='listings'&&goodiesWorkspace){nav.go('goodiesProducts');return;}
      const general=m.feats.some(f=>f.feature==='general'&&f.status==='active');
      if(!goodiesWorkspace&&general&&((p==='listings'&&m.legacyListingsAvailable===false)||(p==='orders'&&m.legacyListingsAvailable===false&&m.legacyPayoutsAvailable===false)||(p==='payouts'&&m.legacyPayoutsAvailable===false))){
        nav.go('feature',{k:'general',section:p==='listings'?'products':'orders'});return;
      }
      setStack([]);setSheet(null);setPanel(p?{name:p}:null);
    },
    sheet: (name, arg) => setSheet({ name, arg }), closeSheet: () => setSheet(null),
    panel: (p, fromProfile) => { setSheet(null); setPanel(p ? { name: p, fromProfile } : null); },
    wizard: (feature, id) => {
      if (feature === 'general') { nav.go('feature', { k: 'general' }); return; }
      if (feature === 'goodies') { nav.go('goodiesProducts', { add: !id, focus: id || undefined }); return; }
      if (biz.catalogue_onboarding && biz.verification !== 'verified') {
        toast('Complete business verification to list in this feature.');
        return;
      }
      if (feature === 'stayz' && !canManageStayzProperty(biz)) { toast('Stayz properties can be edited by owners and admins of an unrestricted business.'); return; }
      setWiz({ feature, id });
    },
    range, setRange: r => setRange(r), searchDraft, setSearchDraft,
    selectBiz: id => { if (wiz?.feature === 'stayz') setWiz(null); setBizId(id); AsyncStorage.setItem('bs.biz', id).catch(() => undefined); setStack([]); setPanel(null); setSheet(null); bump(); },
    reloadBiz, onBuyer, onWallet, onSignOut, dark, setDark, lang, setLang: l => { setLangS(l); AsyncStorage.setItem('bs.lang', l).catch(() => undefined); if(goodiesWorkspace)void saveGoodiesVendorLanguage(user.id,l).catch(()=>toast('Language changed on this device, but your account preference could not be saved. Please try again.'));else supabase.from('profiles').upsert({ id: user.id, language: l }).then(() => undefined); },
    pref, setPref: p => {if(prefSaving.current)return;prefSaving.current=true;const previous=pref;setPrefS(p);void saveBusinessPreferences(user.id,p).catch(()=>{setPrefS(previous);toast('Could not save notification preferences. Please try again.');}).finally(()=>{prefSaving.current=false;});},
    regDismissed, dismissReg: () => setRegDismissed(true),
  };

  useEffect(()=>{
    if(!initialGoodiesNotification)return;
    const notice=initialGoodiesNotification;
    if(notice.user_id!==user.id){onGoodiesNotificationHandled?.();return;}
    const business=goodiesNotificationWorkspace(notice,biz.id,bizList.map((row:Biz)=>row.id));
    const target=business?goodiesBusinessNotificationTarget(notice,business):null;
    if(!business||!target){toast(resolveGoodiesVendorLabel('lbl.vendor.shared.ca18449697','Unavailable',wantissLocale(lang)));onGoodiesNotificationHandled?.();return;}
    if(business!==biz.id){app.selectBiz(business);return;}
    if(target.page==='payouts')setPanel({name:'payouts'});else nav.go(target.page,target.arg);
    onGoodiesNotificationHandled?.();
  },[initialGoodiesNotification,biz.id,user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const top = stack[stack.length - 1], Page = top ? PAGES[top.page] : null;
  const overlay = !!(top || panel || sheet || wiz);
  const panelTitle = panel ? panel.name[0].toUpperCase() + panel.name.slice(1) : '';
  return (
    <AppCtx.Provider value={app}>
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        {meta.e?<View style={{padding:16,paddingTop:ins.top+12,gap:12}}><Text style={s.h1}>{biz.name}</Text><Text style={s.mut}>Overview</Text><ErrBox description="Business overview is unavailable. Retry to refresh your account data." e={meta.e} retry={meta.reload}/><Btn small kind="text" label="Switch business" onPress={()=>app.sheet('switch')}/></View>:!currentMeta?<View style={{padding:16,paddingTop:ins.top+20,gap:12}}><Skel h={90}/><Skel h={260}/></View>:<Home key={user.id+biz.id}/>}
        <View style={{ ...bottomNavAnchor, ...bottomNavFrame, backgroundColor: bottomNavBackground(t.card), borderWidth: StyleSheet.hairlineWidth, borderColor: t.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 4, elevation: 2, shadowColor: '#101828', shadowOpacity: 0.05, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, zIndex: 10 }}>
          {TABS.map(([label, icon, key]) => { const on = (panel?.name ?? null) === key && !top; return (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => app.tab(key)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 7 }}>
              <MaterialCommunityIcons name={icon as any} size={19} color={on ? t.blue : t.mute} /><Text style={{ fontSize: 10, fontWeight: '500', color: on ? t.blue : t.mute }}>{label}</Text>
            </Pressable>); })}
        </View>
        {!overlay ? <SearchHandle onOpen={() => { setSearchDraft({ query: '', scope: 'All' }); app.go('search'); }} /> : null}
        {Page ? <ArgCtx.Provider key={`${user.id}:${biz.id}:${top!.page}:${stack.length}`} value={top!.arg}><Page /></ArgCtx.Provider> : null}
        {panel ? (
          <PanelSheet title={panelTitle} onClose={closePanel}>
            {panel.name === 'features' ? <FeaturesPanel /> : panel.name === 'orders' ? <OrdersPanel /> : panel.name === 'listings' ? <ListingsPanel /> : <PayoutsPanel />}
          </PanelSheet>
        ) : null}
        <SheetHost key={user.id+biz.id} sheet={sheet} />
        {wiz ? <ListingWizard biz={biz} feature={wiz.feature} listingId={wiz.id} onToast={toast} onClose={() => { setWiz(null); bump(); }} onDone={(msg: string) => { setWiz(null); toast(msg); bump(); }} /> : null}
        {toastT ? <View pointerEvents="none" style={{ position: 'absolute', left: 20, right: 20, bottom: ins.bottom + 96, backgroundColor: t.ink, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, zIndex: 60 }}><Text style={{ color: t.bg, fontWeight: '600' }}>{toastT}</Text></View> : null}
      </View>
    </AppCtx.Provider>
  );
}
