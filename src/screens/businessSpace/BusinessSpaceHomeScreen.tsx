import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {businessActions,businessActivity} from '../../services/goodiesWorkspace';
import {getBusinessFinancialSummary,isGoodiesWorkspace} from '../../services/goodiesSettlement';
import QRCode from 'react-native-qrcode-svg';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, AppState, BackHandler, Image, KeyboardAvoidingView, PanResponder, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, useColorScheme, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, G, Line, Polyline, Rect, SvgXml, Text as SvgText } from 'react-native-svg';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { decode } from 'base64-arraybuffer';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '../../lib/supabase';

import { Feature, FX, FM, FUI, useTheme, useS, money, rpc, useQ, useApp, Icon, Row, Section, Empty, Skel, ErrBox, FIcon, Divided, RangeBar, Header, Banner, WalletCard, Checklist, ActionCard, ActivityRow, q } from "./BusinessSpaceShared";


type FeatureStatus = { business_id: string; feature: string; status: string };

async function readToolCounts<T>(scope: string, read: () => Promise<T>) {
  try {
    return { scope, value: await read() };
  } catch {
    return { scope, value: null };
  }
}

async function readGoodiesToolCounts(businessId: string) {
  const [products, builders, orders] = await Promise.all([
    supabase.from('goodies_products').select('id', { count: 'exact', head: true }).eq('business_id', businessId),
    q<unknown>(supabase.from('goodies_builder_configs').select('business_id,config').eq('business_id', businessId).eq('enabled', true)),
    supabase.from('goodies_orders').select('id', { count: 'exact', head: true }).eq('business_id', businessId)
      .not('status', 'in', '(completed,cancelled,declined,expired)'),
  ]);
  if (products.error || orders.error || products.count === null || orders.count === null
    || !Number.isSafeInteger(products.count) || products.count < 0 || !Number.isSafeInteger(orders.count) || orders.count < 0
    || !Array.isArray(builders) || !builders.every(row => row?.business_id === businessId
      && row.config && typeof row.config === 'object' && !Array.isArray(row.config))) {
    throw new Error('Counts unavailable');
  }
  return {
    listings: products.count + builders.filter(row => row.config.enabled !== false && row.config.available !== false).length,
    openOrders: orders.count,
  };
}

async function readLegacyToolCounts(businessId: string) {
  const [listings, orders] = await Promise.all(['listings', 'feature_orders'].map(table =>
    q<unknown>(supabase.from(table).select('business_id,feature,status').eq('business_id', businessId))));
  const valid = (rows: unknown): rows is FeatureStatus[] => Array.isArray(rows) && rows.every(row =>
    row?.business_id === businessId && typeof row.feature === 'string' && typeof row.status === 'string');
  if (!valid(listings) || !valid(orders)) throw new Error('Counts unavailable');
  return { listings, orders };
}

/** Keep the original dashboard tile layout local to Business Tools. */
function BusinessToolsGrid({describe,activeLabel,exploreLabel}:{describe:(feature:{feature:string;status:string})=>string;activeLabel:string;exploreLabel:string}) {
  const app=useApp(),s=useS(),t=useTheme();
  const tile={width:'31.5%' as const,minHeight:112,borderRadius:16,padding:11,backgroundColor:t.card,borderWidth:StyleSheet.hairlineWidth,borderColor:t.line};
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:9}}>
    {app.meta.feats.map(f=><Pressable key={f.feature} accessibilityRole="button" onPress={()=>app.go('feature',{k:f.feature})} style={tile}>
      <FIcon k={f.feature} size={34}/>
      <Text style={[s.rt,{fontSize:12,marginTop:8}]}>{FX.FM[f.feature]?.name}</Text>
      {describe(f)?<Text style={{fontSize:11,color:t.mute,marginTop:3}}>{describe(f)}</Text>:null}
      <Text style={{fontSize:10,color:f.status==='active'?t.good:t.mute,fontWeight:'500',marginTop:3}}>{f.status==='active'?activeLabel:f.status.replaceAll('_',' ')}</Text>
    </Pressable>)}
    <Pressable accessibilityRole="button" onPress={()=>app.go('explore')} style={[tile,{backgroundColor:t.soft,borderWidth:0,justifyContent:'space-between'}]}>
      <View style={{width:28,height:28,borderRadius:14,backgroundColor:t.blue,alignItems:'center',justifyContent:'center'}}><Icon name="plus" size={17} color="#fff"/></View>
      <Text style={{fontSize:12,fontWeight:'500',color:t.blue}}>{exploreLabel}</Text>
    </Pressable>
  </View>;
}

export function Home() {
  const accountCopy = useManagedAccountCopy("dictionary.account.vendor.businessspacehomescreen");

  const app = useApp(), s = useS(), t = useTheme(), ins = useSafeAreaInsets(), { biz, meta, range } = app;
  const legacyUnavailable=!isGoodiesWorkspace(app)&&meta.legacyListingsAvailable===false&&meta.legacyPayoutsAvailable===false;
  const sum = useQ(() => legacyUnavailable?Promise.resolve(null):getBusinessFinancialSummary(app), [biz.id, range.from, range.to, app.tick,isGoodiesWorkspace(app),legacyUnavailable]);
  const act = useQ(() => legacyUnavailable?Promise.resolve(null):businessActions(app), [biz.id, app.tick,isGoodiesWorkspace(app),legacyUnavailable]);
  const feed = useQ(() => legacyUnavailable?Promise.resolve(null):businessActivity(app,5), [biz.id, app.tick,isGoodiesWorkspace(app),legacyUnavailable]);
  const tools = meta.feats;
  const hasGoodiesTool = tools.some(item => item.feature === 'goodies');
  const legacyCountsUnavailable = legacyUnavailable || meta.legacyListingsAvailable === false;
  const hasLegacyTool = !legacyCountsUnavailable && tools.some(item => item.feature !== 'goodies' && item.feature !== 'general');
  const countScope = JSON.stringify([app.userId, biz.id, app.tick, legacyCountsUnavailable]);
  const goodies = useQ(() => hasGoodiesTool ? readToolCounts(countScope, () => readGoodiesToolCounts(biz.id)) : Promise.resolve(null),
    [countScope, hasGoodiesTool]);
  const legacy = useQ(() => hasLegacyTool ? readToolCounts(countScope, () => readLegacyToolCounts(biz.id)) : Promise.resolve(null),
    [countScope, hasLegacyTool]);
  const goodiesCounts = hasGoodiesTool && !goodies.l && goodies.d?.scope === countScope ? goodies.d.value : undefined;
  const legacyCounts = hasLegacyTool && !legacy.l && legacy.d?.scope === countScope ? legacy.d.value : undefined;
  const unavailableCountCopy = accountCopy("copy_e2544bccb4a3", "Counts unavailable");
  const validMoney = (value:unknown) => (typeof value==='number'||(typeof value==='string'&&!!value.trim()))&&Number.isFinite(Number(value));
  const summaryValid = !!sum.d && (!isGoodiesWorkspace(app)||sum.d.business_id===biz.id) && validMoney(sum.d.available) && validMoney(sum.d.pending) && validMoney(sum.d.revenue);
  const d = summaryValid ? sum.d : null, refreshing = !!d && (sum.l || act.l);
  const payOK = meta.payout?.status === 'verified', hasF = meta.feats.length > 0;
  const top = (d?.features ?? []).filter((x: any) => Number(x.amount) > 0).sort((a: any, b: any) => b.amount - a.amount);
  const total = top.reduce((a: number, x: any) => a + Number(x.amount), 0) || 1;
  const rev = Number(d?.revenue ?? 0), prev = Number(d?.prev_revenue ?? 0), growth = prev ? ((rev - prev) / Math.abs(prev)) * 100 : null;
  const ser: { d: string; v: number }[] = d?.series ?? [], mx = Math.max(1, ...ser.map(x => Math.abs(x.v))), hasSales = ser.some(x => x.v !== 0);
  const actions: any[] = act.d ?? [];
  const toolSummary = (feature: string) => {
    if (feature === 'general') return legacyUnavailable ? 'Products, imports and delivery'
      : accountCopy('vendor_physical_products','Physical products');
    if (legacyUnavailable && feature !== 'goodies') return '';
    const counts = feature === 'goodies' ? goodiesCounts : legacyCounts;
    if (counts === null || (legacyCountsUnavailable && feature !== 'goodies')) return unavailableCountCopy;
    if (counts === undefined) return accountCopy("copy_ba3bbbe10d8b", "Loading…");
    if ('openOrders' in counts) return `${counts.listings} listings · ${counts.openOrders} open`;
    const finalStatus = FX.FM[feature]?.flow.at(-1);
    const listings = counts.listings.filter(row => row.feature === feature && row.status !== 'archived').length;
    const open = counts.orders.filter(row => row.feature === feature && row.status !== finalStatus && row.status !== 'Cancelled').length;
    return `${listings} listings · ${open} open`;
  };
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: ins.top + 8, paddingBottom: 112, gap: 12 }} showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={app.bump} tintColor={t.blue} />}>
      <Header />
      {['setup', 'action'].includes(biz.verification) && !app.regDismissed ? <Banner icon="check-decagram-outline" text={biz.verification === 'action' ? accountCopy('vendor_update_registration','Update your registration documents') : accountCopy('vendor_register_business','Register your business to earn the Verified badge')} cta={accountCopy('vendor_register','Register')} onPress={() => app.go('registration')} onClose={app.dismissReg} /> : null}
      {biz.verification === 'pending' ? <Banner icon="clock-outline" text="Registration is in review" onPress={() => app.go('registration')} /> : null}
      {biz.verification === 'restricted' ? <Banner tone="bad" icon="alert-circle-outline" text="Your business is restricted. View details" onPress={() => app.go('registration')} /> : null}
      {!isGoodiesWorkspace(app) && meta.legacyPayoutsAvailable!==false && !payOK && biz.verification !== 'restricted' ? <Banner text={meta.payout ? 'Payout setup is in review' : 'Add a payout method to receive earnings'} onPress={() => app.sheet('payout')} /> : null}
      {biz.role === 'owner' && app.onWallet ? <Pressable accessibilityRole="button" onPress={app.onWallet} style={{ alignSelf: 'flex-start', paddingVertical: 8 }}>
        <Text style={s.link}>{accountCopy("copy_open_personal_wallet", "Open personal Wantiss Wallet")}</Text>
      </Pressable> : null}
      {goodiesCounts === null || legacyCounts === null ? <ErrBox description={unavailableCountCopy} retry={() => {
        if (goodiesCounts === null) void goodies.reload();
        if (legacyCounts === null) void legacy.reload();
      }} /> : null}
      {legacyUnavailable?<View style={{gap:12}}>
        <Section title={accountCopy("copy_87d8273f3dda","Business Tools")} right={accountCopy('vendor_explore_features','Explore features')} onRight={()=>app.go('explore')}/>
        <BusinessToolsGrid describe={feature=>toolSummary(feature.feature)} activeLabel={accountCopy("copy_597137f2c0f6","● Active")} exploreLabel={accountCopy("copy_dcdd5a9d56cf","Explore more ways to sell")}/>
        {meta.feats.some(f=>f.feature==='general'&&f.status==='active')&&biz.verification==='verified'&&['owner','admin'].includes(biz.role)?<Row title="General orders & payouts" sub="Manage orders and payout preferences" onPress={()=>app.go('feature',{k:'general',section:'orders'})} right={<Icon name="chevron-right" color={t.mute}/>}/>:null}
        <Text style={s.mut}>Combined earnings and activity totals are not available for this workspace. Open each feature to manage its own listings and orders.</Text>
      </View>:<>
      {sum.l&&!d ? <Skel h={140} /> : sum.e||!d ? <ErrBox e={accountCopy('vendor_financial_summary_unavailable','Financial summary unavailable.')} retry={() => { sum.reload(); app.bump(); }} /> : <WalletCard available={d.available} pending={d.pending} title={isGoodiesWorkspace(app)?accountCopy("copy_d14661766dcc", "GOODIES AVAILABLE"):undefined} payoutLabel={isGoodiesWorkspace(app)?d.wallet_ready?"Wantiss Wallet":"Create Wantiss Wallet":undefined} />}
      {act.e ? <ErrBox e={act.e} retry={act.reload} /> : act.l&&!act.d ? <Skel h={65} /> : null}
      {!hasF ? (
        <>
          <Checklist />
          {d && !sum.e && Number(d.revenue)===0 ? <View style={s.card}><Empty icon="chart-line" title={accountCopy("copy_090cbd6fd4b8", "No revenue yet")} hint={accountCopy('vendor_sales_hint','Sales appear here after your first completed order.')} /></View> : null}
          {actions.length ? <ActionCard actions={actions} /> : null}
          <View style={s.card}><Empty icon="storefront-outline" title={accountCopy("copy_c46c50e9cf58", "No features yet")} hint={accountCopy('vendor_features_hint','Set up a Goodies restaurant or explore other features.')} cta={accountCopy('vendor_explore_features','Explore features')} onCta={() => app.go('explore')} /></View>
        </>
      ) : (
        <>
          <RangeBar />
          <View style={{gap:6}}>
            {sum.e || (!sum.l && !d) ? null : sum.l && !d ? <Skel h={190} /> : (
              <>
                <View style={[s.row, { alignItems: 'flex-start' }]}>
                  <View style={s.g}><Text style={s.title}>{accountCopy("copy_81920761dd55", "Earnings")}</Text><Text style={s.mut}>{range.label}</Text></View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={s.big}>{money(rev)}</Text>
                    <Text style={{ fontSize: 12, fontWeight: '500', color: growth !== null && growth < 0 ? t.bad : t.good }}>{growth === null ? accountCopy("copy_d9420a6d6ec5", "No previous period") : `${growth >= 0 ? '↑' : '↓'} ${Math.abs(growth).toFixed(1)}% vs previous period`}</Text>
                    {prev ? <Text style={s.mut}>{accountCopy("copy_a57b08a480b8", "Previous") + " "}{money(prev)}</Text> : null}
                  </View>
                </View>
                {hasSales ? (
                  <View style={{ height: 124, flexDirection: 'row', alignItems: 'flex-end', gap: 5, paddingTop: 14 }}>
                    {ser.map((x, i) => <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}><View style={{ width: '68%', minHeight: 4, height: Math.max(4, Math.round((Math.abs(x.v) / mx) * 88)), backgroundColor: t.blue, borderTopLeftRadius: 5, borderTopRightRadius: 5 }} /><Text style={{ fontSize: 9, color: t.mute }}>{i + 1}</Text></View>)}
                  </View>
                ) : <Empty icon="chart-bar" title={accountCopy("copy_f0fb8cbeeb87", "No sales in this period")} hint={accountCopy('vendor_longer_range','Try a longer range.')} />}
                <View style={{ flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line, paddingTop: 13, marginTop: 8, gap: 8 }}>
                  {[['Gross sales', d?.gross], ['Fees', Math.abs(Number(d?.fees ?? 0))], ['Refunds', Math.abs(Number(d?.refunds ?? 0))]].map(([l, v]: any) => <View key={l} style={{ flex: 1 }}><Text style={{ fontSize: 10, color: t.mute }}>{l}</Text><Text style={{ fontSize: 13, fontWeight: '500', color: t.ink, marginTop: 4 }}>{money(v ?? 0)}</Text></View>)}
                </View>
              </>
            )}
          </View>
          <View style={{gap:6}}>
            <Text style={s.title}>{accountCopy("copy_00829ad103a4", "Sales by Feature")}</Text><Text style={s.mut}>{accountCopy("copy_cab0e52e5593", "Share of gross sales ·") + " "}{range.label}</Text>
            {top.length ? <View style={{ marginTop: 4 }}>{top.slice(0, 5).map((x: any, i: number) => { const pc = Math.round((Number(x.amount) / total) * 100); return (
              <View key={x.feature} style={[s.row, { paddingVertical: 10, gap: 12 }, i ? s.div : null]}>
                <FIcon k={x.feature} size={30} /><Text style={[s.rt, { width: 70 }]} numberOfLines={1}>{FX.FM[x.feature]?.name}</Text>
                <View style={{ flex: 1, height: 7, borderRadius: 4, backgroundColor: t.chip, overflow: 'hidden' }}><View style={{ width: `${pc}%`, height: 7, borderRadius: 4, backgroundColor: FX.FUI[x.feature]?.color ?? t.blue }} /></View>
                <Text style={{ width: 38, textAlign: 'right', fontSize: 12, fontWeight: '500', color: t.mute }}>{pc}%</Text>
              </View>); })}</View>
              : <Empty icon="chart-donut" title={accountCopy("copy_f0fb8cbeeb87", "No sales in this period")} />}
            {top.length ? <Pressable onPress={() => app.go('charts')} style={{ marginTop: 6 }}><Text style={s.link}>{accountCopy("copy_0b91a6e23937", "View charts →")}</Text></Pressable> : null}
          </View>
          {actions.length ? <ActionCard actions={actions} /> : null}
          <Section title={accountCopy("copy_87d8273f3dda", "Business Tools")} right={accountCopy('vendor_explore_features','Explore features')} onRight={()=>app.go('explore')}/>
          <BusinessToolsGrid describe={feature=>toolSummary(feature.feature)} activeLabel={accountCopy("copy_597137f2c0f6","● Active")} exploreLabel={accountCopy("copy_dcdd5a9d56cf","Explore more ways to sell")}/>
          <Section title={accountCopy("copy_6cb44b56336a", "Recent activity")} right={accountCopy('vendor_latest_updates','Latest updates')} onRight={() => app.go('activity')} />
          <View style={s.cardFlat}>
            {feed.e ? <ErrBox e={feed.e} retry={feed.reload} /> : feed.l && !feed.d ? <View style={{ padding: 12 }}><Skel h={150} /></View> : (feed.d ?? []).length ? <Divided>{(feed.d ?? []).map((a: any) => <ActivityRow key={a.id} a={a} />)}</Divided> : <Empty icon="history" title={accountCopy("copy_0a12b92ce789", "No activity yet")} hint={accountCopy('vendor_activity_hint','Orders, refunds and payouts appear here.')} />}
          </View>
        </>
      )}
      </>}
    </ScrollView>
  );
}
