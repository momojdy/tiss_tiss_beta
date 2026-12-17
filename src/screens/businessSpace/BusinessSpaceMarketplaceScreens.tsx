import { GeneralFeaturePage, GeneralFeatureRow } from './BusinessSpaceGeneral';
import {isGoodiesBusiness,isGoodiesWorkspace} from '../../services/goodiesSettlement';
import {GoodiesPayoutsPanel} from './BusinessSpaceGoodiesSettlement';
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

import { Feature, FX, FM, LIGHT, useTheme, useS, money, ago, rpc, useQ, useApp, useArg, useAct, Icon, Btn, Pill, Chips, Seg, Section, Empty, Skel, ErrBox, Loading, MerchantTabs, FIcon, Row, Divided, Pg, catalogueFeatureNeedsVerification, OrderRow, ListingRow, RequirementsCard, q } from "./BusinessSpaceShared";
import { GoodiesToolsCard } from "./BusinessSpaceGoodies";
import { canManageStayzProperty } from './stayzWorkspaceAccess';
import {useGoodiesVendorLabels} from './BusinessSpaceGoodiesLabels';
import {isPayoutAmount, readLegacyPayoutSummary} from './legacyPayoutReads';

type StayzDiscoveryStatus = {
  id: string;
  title: string;
  status: string;
  country_code: string | null;
  source_eligible: boolean;
};

type LegacyListing = { id: string; feature: string; status: string } & Record<string, unknown>;

function isLegacyListing(value: unknown): value is LegacyListing {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && !!row.id && typeof row.feature === 'string' && !!row.feature
    && typeof row.status === 'string' && !!row.status;
}

async function loadLegacyListings(businessId: string, feature?: string): Promise<LegacyListing[]> {
  const query = supabase.from('listings').select('id,title,status,price,stock,photos,feature')
    .eq('business_id', businessId).neq('status', 'archived').order('updated_at', { ascending: false });
  const rows = await q<unknown>(feature ? query.eq('feature', feature) : query.limit(100));
  if (!Array.isArray(rows) || !rows.every(row => isLegacyListing(row) && (!feature || row.feature === feature))) {
    throw new Error('Listings could not be loaded.');
  }
  return rows;
}

type LegacyOrder = { id: string; business_id: string; feature: string; status: string } & Record<string, unknown>;

async function readLegacyOrders(
  scope: string, businessId: string, selection: { feature: string } | { page: number } | null,
): Promise<{ scope: string; rows: LegacyOrder[] | null }> {
  if (selection === null) return { scope, rows: [] };
  try {
    const query = supabase.from('feature_orders').select('*').eq('business_id', businessId)
      .order('created_at', { ascending: false });
    const rows = await q<unknown>('feature' in selection
      ? query.eq('feature', selection.feature).limit(60)
      : query.order('id', { ascending: false }).range(selection.page * 80, selection.page * 80 + 79));
    if (Array.isArray(rows) && rows.every(row => row && typeof row.id === 'string' && row.id
      && row.business_id === businessId && typeof row.feature === 'string' && row.feature
      && typeof row.status === 'string' && row.status
      && (!('feature' in selection) || row.feature === selection.feature))) {
      return { scope, rows: rows as LegacyOrder[] };
    }
  } catch {
    // Keep transport failures tied to the scope that initiated the read.
  }
  return { scope, rows: null };
}

function StayzDiscoveryRow({ listing }: { listing: StayzDiscoveryStatus }) {
  const s = useS();
  const app = useApp();
  return (
    <View style={s.ar}>
      <FIcon k="stayz" size={44} />
      <View style={s.g}>
        <Text style={s.rt} numberOfLines={1}>{listing.title}</Text>
        <Text style={s.sub}>
          {listing.country_code
            ? 'Verified country · ' + listing.country_code
            : 'Country verification required for Home'}
        </Text>
        <Text style={s.sub}>
          {listing.source_eligible
            ? 'Meets listing and country requirements'
            : listing.status.replaceAll('_', ' ')}
        </Text>
      </View>
      {canManageStayzProperty(app.biz) && ['draft', 'paused', 'rejected'].includes(listing.status)
        ? <Pressable accessibilityRole="button" onPress={() => app.wizard('stayz', listing.id)}><Text style={s.link}>Edit</Text></Pressable>
        : null}
    </View>
  );
}

export function FeatureRoute() {
  const { k } = useArg() as { k: string };
  const app = useApp();
  if (k === 'general') return <GeneralFeaturePage key={app.userId + ':' + app.biz.id} />;
  if (catalogueFeatureNeedsVerification(app.biz,k)) {
    return <Pg title={FX.FM[k]?.name ?? 'Feature'} onBack={app.back}>
      <Row left={<FIcon k={k} size={30}/>} title={FX.FM[k]?.name ?? 'Feature'} sub="Business verification required"/>
      <Empty icon="lock-outline" title="Complete business verification" hint="This feature becomes available for activation after Wantiss verifies your business." cta="Business registration" onCta={()=>app.go('registration')}/>
    </Pg>;
  }
  return <FeaturePage key={k} />;
}

export function FeaturePage() {
  const app = useApp(), s = useS(), t = useTheme(), a = useAct(), { k, focus } = useArg() as { k: string; focus?: string };
  const fe = FX.FM[k] as Feature | undefined, on = app.meta.feats.some(f => f.feature === k);
  const [of, setOf] = useState('All'), [lf, setLf] = useState('All');
  const [pane,setPane]=useState(focus?'orders':'listings');
  const listingScope = JSON.stringify([app.userId, app.biz.id, k, app.tick]);
  const orders = useQ(() => readLegacyOrders(listingScope, app.biz.id, fe && k !== 'goodies' ? { feature: k } : null), [listingScope]);
  const lst = useQ(async () => {
    if (!fe || k === 'goodies' || k === 'stayz') return null;
    return { scope: listingScope, rows: await loadLegacyListings(app.biz.id, k) };
  }, [listingScope]);
  const stays = useQ(async () => {
    if (k !== 'stayz') return null;
    const properties = await rpc<unknown>('wantiss_stayz_merchant_discovery_status_v1', { p_business: app.biz.id });
    if (!Array.isArray(properties) || !properties.every(row => row && typeof row.id === 'string' && row.id
      && typeof row.title === 'string' && typeof row.status === 'string' && row.status
      && (row.country_code === null || (typeof row.country_code === 'string' && /^[A-Z]{2}$/.test(row.country_code)))
      && typeof row.source_eligible === 'boolean')) {
      throw new Error('Stayz properties could not be loaded.');
    }
    return { scope: listingScope, properties: properties as StayzDiscoveryStatus[] };
  }, [listingScope]);
  if (!fe) return <Pg title="Feature" onBack={app.back}><Empty title="Feature not found" /></Pg>;
  if (k === 'goodies') return <Pg title={fe.name} onBack={app.back}>
    <View style={s.row}><FIcon k="goodies" size={32}/><View style={s.g}><Text style={s.rt}>{on?'Active restaurant workspace':'Restaurant workspace'}</Text><Text style={s.mut}>{on?'Manage your store and orders':'Activate to start selling'}</Text></View><Pill tone={on?'good':'mute'}>{on?'Active':'Not active'}</Pill></View>
    {on?<GoodiesToolsCard/>:<Text style={s.mut}>No additional Goodies paperwork or review is required.</Text>}
    <Btn small label={on?'Deactivate':'Activate Goodies'} kind={on?'text':'primary'} disabled={!on&&app.biz.verification==='restricted'} busy={a.busy} onPress={()=>a.run(()=>rpc(on?'deactivate_feature':'activate_feature',{p_business:app.biz.id,p_feature:'goodies'}),on?'Goodies deactivated':'Goodies activated')}/>
  </Pg>;
  const listings = k === 'stayz' ? stays : lst;
  const stayzProperties = !stays.l && !stays.e && stays.d?.scope === listingScope ? stays.d.properties : undefined;
  const legacyRows = !lst.l && !lst.e && lst.d?.scope === listingScope ? lst.d.rows : undefined;
  const stayzRows = stayzProperties?.slice(0, 100);
  const total = k === 'stayz' ? stayzRows?.length : legacyRows?.length;
  const listingCount = total === undefined ? undefined : String(total);
  const os = !orders.l && orders.d?.scope === listingScope ? orders.d.rows : undefined;
  const fo = os?.filter(o => of === 'All' || o.status === of) ?? [];
  const filterStatus = (l: { status: string }) => lf === 'All' || l.status === lf;
  const listingRows = k === 'stayz'
    ? stayzRows?.filter(filterStatus).map(l => <StayzDiscoveryRow key={l.id} listing={l} />)
    : legacyRows?.filter(filterStatus).map(l => <ListingRow key={l.id} l={l} />);
  const openN = os?.filter(o => o.status !== 'Cancelled' && o.status !== fe.flow[fe.flow.length - 1]).length;
  const restricted = app.biz.verification === 'restricted';
  const canAdd = k === 'stayz' ? canManageStayzProperty(app.biz) : Boolean(legacyRows);
  const orderSummary = openN !== undefined ? ` · ${openN} open` : os === null ? ' · Orders unavailable' : '';
  const listingSummary = listingCount !== undefined ? `${listingCount} listings${orderSummary}`
    : listings.e ? 'Listings unavailable' : 'Loading listings…';
  return (
    <Pg title={fe.name} onBack={app.back} refreshing={(orders.l||listings.l)&&!!orders.d} onRefresh={app.bump}
      toolbar={<MerchantTabs items={[{k:'listings',l:'Listings'},{k:'orders',l:'Orders'},{k:'requirements',l:'Requirements'}]} value={pane} onChange={setPane}/>}>
      <View style={s.row}><FIcon k={k} size={30}/><View style={s.g}><Text style={s.rt}>{on?listingSummary:'Not activated'}</Text></View>{on?<Pill tone="good">Active</Pill>:null}</View>
      <View style={s.row}>
        {on?<Btn style={{flex:1}} small label={`+ ${fe.add}`} disabled={!canAdd} onPress={()=>app.wizard(k)}/>:<Btn style={{flex:1}} small label={`Activate ${fe.name}`} disabled={restricted} busy={a.busy} onPress={()=>a.run(()=>rpc('activate_feature',{p_business:app.biz.id,p_feature:k}),`${fe.name} activated`)}/>}
        <Btn small kind="text" label="Messages" onPress={()=>app.go('messages')}/>
      </View>
      {pane==='requirements'?<><Text style={s.mut}>{fe.flow.join(' → ')}</Text><RequirementsCard feature={k}/></>:null}
      {pane==='orders'?<>
      <Section title="Orders and requests" right={os ? String(os.length) : undefined} />
      <Chips items={['All', ...fe.flow, 'Cancelled']} value={of} onChange={setOf} />
      {os === null ? <ErrBox description="Orders could not be loaded." retry={orders.reload} /> : (
        <View style={s.cardFlat}>
          {!os ? <View style={{ padding: 12 }}><Skel h={90} /></View> : fo.length ? <Divided>{fo.map(o => <OrderRow key={o.id} o={o} hl={o.id === focus} />)}</Divided> : <Empty icon="clipboard-text-outline" title={os.length ? 'No orders with this status' : on ? 'No orders yet' : `Activate ${fe.name} to receive orders`} hint={on && !os.length ? 'They appear here when customers buy or book.' : undefined} />}
        </View>
      )}
      </>:null}
      {pane==='listings'?<>
      <Section title="Listings" right={listingCount} />
      {k === 'stayz' && (stayzProperties?.length ?? 0) > 100
        ? <Text style={s.mut}>Showing the 100 most recently updated properties.</Text>
        : null}
      <Chips items={['All', 'draft', 'published', 'paused', 'in_review']} value={lf} onChange={setLf} />
      {listings.e ? <ErrBox e={listings.e} retry={listings.reload} /> : (
        <View style={s.cardFlat}>
          {(k === 'stayz' ? !stayzProperties : !legacyRows) ? <View style={{ padding: 12 }}><Skel h={90} /></View> : listingRows?.length ? <Divided>{listingRows}</Divided> : <Empty icon="format-list-bulleted" title={total ? 'No listings with this status' : on ? 'No listings yet' : `Activate ${fe.name} to add listings`} cta={on && canAdd && !total ? fe.add : undefined} onCta={() => app.wizard(k)} />}
        </View>
      )}
      </>:null}
    </Pg>
  );
}

/* ---------- tab panels ---------- */
export function FeaturesPanel() {
  const app = useApp(), s = useS(), a = useAct(), on = new Set(app.meta.feats.map(f => f.feature)), restricted = app.biz.verification === 'restricted';
  const t=useTheme();
  return (
    <View>
      <Divided>
        {FX.FEATURES.map(f => {
          if(f.key==='general')return <GeneralFeatureRow key={app.userId + ':' + app.biz.id + ':' + f.key}/>;
          const locked=catalogueFeatureNeedsVerification(app.biz,f.key),active=on.has(f.key);
          const open=()=>f.key==='goodies'?app.go(active?'goodiesTools':'feature',active?undefined:{k:f.key}):app.go('feature',{k:f.key});
          return <Row key={f.key} left={<FIcon k={f.key} size={30} />} title={f.name}
            sub={locked?'Business verification required':active?'Active':f.key==='goodies'?'Restaurant workspace':f.approval?'Needs approval':'Not activated'}
            onPress={open}
            right={locked?<Icon name="lock-outline" size={17} color={t.mute}/>:<View style={[s.row,{gap:6}]}>
              {active?<Pressable accessibilityRole="button" accessibilityLabel={`Add to ${f.name}`} onPress={()=>f.key==='goodies'?app.go('goodiesProducts',{add:true}):app.wizard(f.key)} style={{width:36,height:40,alignItems:'center',justifyContent:'center'}}><Icon name="plus" size={19} color={t.blue}/></Pressable>:null}
              <Btn small kind="text" label={active?'Deactivate':'Activate'} disabled={!active&&restricted} busy={a.busy} onPress={()=>a.run(()=>rpc(active?'deactivate_feature':'activate_feature',{p_business:app.biz.id,p_feature:f.key}),active?`${f.name} deactivated`:`${f.name} activated`)}/>
              <Icon name="chevron-right" size={16} color={t.mute}/>
            </View>}/>;
        })}
      </Divided>
    </View>
  );
}
export function OrdersPanel() {
  const app = useApp(), t=useTheme(), [f, setF] = useState('Open');
  const {text,status,locale,canManage,requireManage}=useGoodiesVendorLabels('orders');
  const [page, setPage] = useState(0), [busyId, setBusyId] = useState('');
  const mutation=useRef<object|null>(null),scope=useRef({business:app.biz.id,user:app.userId,active:true});
  if(scope.current.business!==app.biz.id||scope.current.user!==app.userId){scope.current.active=false;scope.current={business:app.biz.id,user:app.userId,active:true};mutation.current=null;}
  useEffect(()=>()=>{scope.current.active=false;},[]);
  useEffect(()=>{setBusyId('');},[app.biz.id,app.userId]);
  const dedicatedGoodies = isGoodiesWorkspace(app);
  const orderScope = JSON.stringify([app.userId, app.biz.id, app.tick, page, dedicatedGoodies]);
  const o = useQ(() => readLegacyOrders(orderScope, app.biz.id, dedicatedGoodies ? null : { page }), [orderScope]);
  const goodies = useQ(() => {
    let query=supabase.from('goodies_orders').select('*').eq('business_id',app.biz.id);
    if(f==='Open')query=query.not('status','in','(completed,cancelled,declined,expired)');
    else if(f==='Closed')query=query.eq('status','completed');
    else if(f==='Cancelled')query=query.in('status',['cancelled','declined','expired']);
    return q<any[]>(query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(page*80,page*80+79));
  }, [app.biz.id, app.tick, page,f]);
  const otherOrders = !o.l && o.d?.scope === orderScope ? o.d.rows : undefined;
  const rows = otherOrders?.filter(x => f === 'All' || (f === 'Open' ? x.status !== 'Cancelled' && !FX.FM[x.feature]?.flow.slice(-1).includes(x.status) : f === 'Cancelled' ? x.status === 'Cancelled' : FX.FM[x.feature]?.flow.slice(-1).includes(x.status))) ?? [];
  const grows = goodies.d ?? [];
  const nextGoodiesStatus: Record<string,string> = {accepted:'preparing',preparing:'ready',ready:'completed'};
  const advanceGoodies = async (x: any) => {
    if(mutation.current||!requireManage())return;
    const due = !x.scheduled_for || new Date(x.scheduled_for).getTime() <= Date.now();
    if (!due) {app.toast('This order is scheduled for ' + new Date(x.scheduled_for).toLocaleString(locale)); return;}
    const next = nextGoodiesStatus[String(x.status).toLowerCase()];
    if (!next) return;
    if (busyId) return;
    const token={},owner=scope.current,current=()=>owner.active&&scope.current===owner;
    mutation.current=token;setBusyId(x.id);
    try {
      const {error} = await supabase.rpc('set_goodies_order_status', {p_order_id: x.id, p_status: next});
      if (error) throw error;
      if(current()){app.bump();app.toast(text('Goodies order updated'));}
    } catch (e: any) {if(current())app.toast(text('Could not update order. Please try again.'));} finally {if(mutation.current===token)mutation.current=null;if(current())setBusyId('');}
  };
  return (
    <View style={{ gap: 10 }}>
      <Chips items={['Open', 'Closed', 'Cancelled', 'All']} value={f} onChange={(next:string)=>{setF(next);setPage(0);}} />
      <Section title="Goodies orders" right={String(grows.length)} />
      <Btn label="Open 15-minute response queue" kind="soft" onPress={() => app.go('goodiesOrders')} />
      {goodies.e ? <ErrBox e={goodies.e} retry={goodies.reload} /> : goodies.l && !goodies.d ? <Loading /> : grows.length ? <View style={{gap:8}}>{grows.map(x => {
        const due = !x.scheduled_for || new Date(x.scheduled_for).getTime() <= Date.now();
        const next = nextGoodiesStatus[String(x.status).toLowerCase()];
        const items = Array.isArray(x.items) ? x.items.map((i: any) => (i.q ?? i.quantity ?? 1) + '× ' + (i.n ?? i.name ?? 'Item')).join(', ') : 'Order items';
        return <View key={x.id} style={{paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:t.line,gap:7}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1}}><Text style={{fontSize:14,fontWeight:'500',color:t.ink}}>Order {x.order_code}</Text><Text style={{fontSize:12,color:t.mute,marginTop:3}}>{items}</Text></View><Pill tone={String(x.status).toLowerCase()==='completed'?'good':String(x.status).toLowerCase()==='cancelled'?'bad':'warn'}>{String(x.status).replace('_',' ')}</Pill></View>
          <Text style={{fontSize:12,color:t.mute}}>{x.scheduled_for ? (due ? 'Scheduled time reached · ' : 'Scheduled for · ') + new Date(x.scheduled_for).toLocaleString(locale) : 'Order received'} · {money(Number(x.total))}</Text>
          <Text style={{fontSize:11,color:t.mute}}>Payment: {status(['pending','paid','authorized','requires_action','refunded','partially_refunded','failed','disputed','dispute_won','disputed_lost','refund_pending','refund_manual_review'].includes(x.payment_status)?x.payment_status:'unknown')}</Text>
          {next && due && !(next==='completed' && x.order_type==='delivery') ? <View style={{alignSelf:'flex-end'}}><Btn small busy={busyId===x.id} disabled={!!busyId||!canManage} label={next === 'accepted' ? 'Accept order' : next === 'preparing' ? 'Start preparing' : next === 'ready' ? 'Mark ready' : 'Complete order'} onPress={() => advanceGoodies(x)} /></View> : null}
        </View>;
      })}</View> : <Empty icon="clipboard-text-outline" title="No Goodies orders yet" />}
      <View style={{flexDirection:'row',gap:8}}><Btn label="Previous page" kind="soft" disabled={page===0 || goodies.l} onPress={() => setPage(p=>p-1)} /><Btn label="Next page" kind="soft" disabled={goodies.l || (grows.length < 80 && (otherOrders?.length ?? 0) < 80)} onPress={() => setPage(p=>p+1)} /></View>
      <Section title="Other orders" right={otherOrders ? String(rows.length) : undefined} />
      {otherOrders === null ? <ErrBox description="Orders could not be loaded." retry={o.reload} /> : !otherOrders ? <Loading /> : rows.length ? <Divided>{rows.map(x => <OrderRow key={x.id} o={x} />)}</Divided> : <Empty icon="clipboard-text-outline" title={otherOrders.length ? 'No orders here' : 'No orders yet'} hint="Other feature orders appear here when customers buy or book." />}
    </View>
  );
}
export function ListingsPanel() {
  const app = useApp(), [f, setF] = useState('All');
  const scope = JSON.stringify([app.userId, app.biz.id, app.tick]);
  const l = useQ(async () => ({ scope, rows: await loadLegacyListings(app.biz.id) }), [scope]);
  const listings = !l.l && !l.e && l.d?.scope === scope ? l.d.rows : undefined;
  const rows = listings?.filter(x => f === 'All' || x.status === f) ?? [];
  return (
    <View style={{ gap: 10 }}>
      <Chips items={['All', 'draft', 'published', 'paused', 'in_review']} value={f} onChange={setF} />
      {l.e ? <ErrBox e={l.e} retry={l.reload} /> : !listings ? <Loading /> : rows.length ? <Divided>{rows.map(x => <ListingRow key={x.id} l={x} />)}</Divided> : <Empty icon="format-list-bulleted" title={listings.length ? 'No listings with this status' : 'No listings yet'} hint={app.meta.feats.length ? 'Tap + on an active feature to add one.' : 'Activate a feature first.'} cta={app.meta.feats.length ? undefined : 'Explore features'} onCta={() => app.go('explore')} />}
    </View>
  );
}
export function PayoutsPanel() {const app=useApp();if(!isGoodiesBusiness(app)&&app.meta.legacyPayoutsAvailable===false){const general=app.meta.feats.some(f=>f.feature==='general'&&f.status==='active');return <Empty title="Combined payouts unavailable" hint="Manage payouts through the feature's own workspace." cta={general&&app.biz.verification==='verified'&&['owner','admin'].includes(app.biz.role)?'General orders & payouts':undefined} onCta={()=>app.go('feature',{k:'general',section:'orders'})}/>;}return isGoodiesBusiness(app)?<GoodiesPayoutsPanel key={app.biz.id+app.userId}/>:<LegacyPayoutsPanel key={app.userId+':'+app.biz.id}/>;}
function LegacyPayoutsPanel() {
  const app = useApp(), t = useTheme(), b = app.biz;
  const [tab, setTab] = useState('Ledger'), [f, setF] = useState('All'), [pg_, setPg] = useState(1);
  const summaryScope = JSON.stringify([app.userId, b.id, app.range.from, app.range.to, app.tick]);
  const sum = useQ(async () => ({
    scope: summaryScope, summary: await readLegacyPayoutSummary(b.id, app.range.from, app.range.to),
  }), [summaryScope]);
  const typeMap: Record<string, string | null> = { All: null, Sales: 'sale', Fees: 'fee', Refunds: 'refund', Payouts: 'payout' };
  const type = tab === 'Payout history' ? 'payout' : typeMap[f];
  const ledgerScope = JSON.stringify([app.userId, b.id, tab, f, pg_, app.tick]);
  const led = useQ(async () => {
    const query = supabase.from('wallet_ledger').select('*').eq('business_id', b.id)
      .order('created_at', {ascending: false}).range(0, pg_ * 15 - 1);
    const rows = await q<unknown>(type ? query.eq('type', type) : query);
    if (!Array.isArray(rows) || !rows.every(row => row && row.business_id === b.id
      && typeof row.id === 'string' && row.id.length && typeof row.type === 'string'
      && typeof row.status === 'string' && typeof row.created_at === 'string'
      && Number.isFinite(Date.parse(row.created_at)) && isPayoutAmount(row.amount)
      && (!type || row.type === type))) {
      throw new Error('Payout history unavailable.');
    }
    return {scope: ledgerScope, rows};
  }, [ledgerScope]);
  const summaryLoading = sum.l || (!sum.e && sum.d?.scope !== summaryScope);
  const summary = !summaryLoading && !sum.e && sum.d?.scope === summaryScope ? sum.d.summary : undefined;
  const rows = !led.l && !led.e && led.d?.scope === ledgerScope ? led.d.rows : undefined;
  const payOK = app.meta.payout?.status === 'verified';
  const tone = (st: string) => st === 'completed' || st === 'posted' ? 'good' : st === 'failed' || st === 'reversed' ? 'bad' : 'warn';
  return (
    <View style={{ gap: 12 }}>
      <View style={{ borderRadius: 22, backgroundColor: LIGHT.blue, padding: 16 }}>
        <Text style={{ fontSize: 10, fontWeight: '500', letterSpacing: 1.2, color: '#DDE5FF' }}>AVAILABLE</Text>
        <Text style={{ fontSize: 28, fontWeight: '500', color: '#fff', marginTop: 6 }}>{summaryLoading ? 'Loading…' : summary ? money(summary.available) : 'Unavailable'}</Text>
        <Text style={{ color: '#DDE5FF', marginTop: 6, fontSize: 12 }}>Pending {summaryLoading ? 'Loading…' : summary ? money(summary.pending) : 'Unavailable'} · Payout method {payOK ? `•••• ${app.meta.payout?.last4 ?? ''}` : 'not set'}</Text>
      </View>
      {!summaryLoading && !summary ? <ErrBox description="Payout summary unavailable." retry={sum.reload} /> : null}
      <Btn label={payOK ? 'Request payout' : 'Set up payouts'} disabled={b.verification === 'restricted' || (payOK && (!summary || summary.available <= 0))} onPress={() => {
        if (b.verification !== 'restricted' && (!payOK || (summary && summary.available > 0))) app.sheet(payOK ? 'request' : 'payout');
      }} />
      <Seg items={['Ledger', 'Payout history']} value={tab} onChange={(x: string) => { setTab(x); setPg(1); }} />
      {tab === 'Ledger' ? <Chips items={Object.keys(typeMap)} value={f} onChange={(x: string) => { setF(x); setPg(1); }} /> : null}
      {led.e ? <ErrBox description={tab === 'Ledger' ? 'Payout ledger unavailable.' : 'Payout history unavailable.'} retry={led.reload} />
        : !rows ? <Loading /> : rows.length ? (
        <Divided>{rows.map(r => tab === 'Ledger'
          ? <Row key={r.id} title={r.label ?? r.type} sub={`${r.feature ? FX.FM[r.feature]?.name ?? '' : 'Wallet'} · ${ago(r.created_at)} · ${r.status}`} right={<Text style={{ fontWeight: '500', color: Number(r.amount) > 0 ? t.good : t.ink }}>{Number(r.amount) > 0 ? '+' : ''}{money(r.amount)}</Text>} />
          : <Row key={r.id} left={<View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="bank-transfer-out" size={18} color={t.blue} /></View>} title={`${money(Math.abs(Number(r.amount)))} · ${r.method ? (app.meta.rules.find(x => x.method === r.method)?.name ?? r.method) : 'Payout'}`} sub={`${r.id.slice(0, 8)} · ${ago(r.created_at)}`} right={<Pill tone={tone(r.status)}>{r.status}</Pill>} />)}</Divided>
      ) : <Empty icon="bank-transfer" title={tab === 'Ledger' ? 'No transactions yet' : 'No payouts yet'} hint={tab === 'Ledger' ? 'Sales, fees, refunds and payouts appear here.' : 'Requested payouts appear here with their status.'} />}
      {rows && rows.length >= pg_ * 15 ? <Btn kind="soft" label="Load more" onPress={() => setPg(pg_ + 1)} /> : null}
    </View>
  );
}

/* ---------- messages ---------- */
