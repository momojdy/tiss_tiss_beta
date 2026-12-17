import React, { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Btn, ErrBox, Field, FIcon, Icon, Loading, MerchantTabs, Pg, Pill, Row, Section, q, rpc, useAct, useApp, useArg, useQ, useS, useTheme } from './BusinessSpaceShared';

import { GeneralCommerceWorkspace } from './GeneralCommerceWorkspace';
import { GeneralImportBilling } from './GeneralImportBilling';
import { GeneralFulfillmentSettings } from './GeneralFulfillmentSettings';
import { GeneralProductsWorkspace } from './GeneralProductsWorkspace';
import { supabase } from '../../lib/supabase';

type Platform = 'taobao' | '1688';
type ImportQuota = {
  source: 'trial' | 'subscription' | 'lifetime'; lifetime_mode?: 'monthly' | null; period_end: string; imports_remaining: number;
  refreshes_remaining: number; uploads_remaining: number; bytes_remaining: number; attempts_remaining: number;
};
type ImportAccess = {
  applications_enabled: boolean; imports_enabled: boolean; access_status: 'not_approved' | 'approved' | 'suspended' | 'revoked';
  platforms: Platform[]; request_id: string | null; request_status: 'not_requested' | 'submitted' | 'needs_info' | 'approved' | 'rejected';
  decision_reason: string | null; entitlement_active: boolean; capability_enabled: boolean; quota: ImportQuota | null;
};
type ImportPlan = { id: string; display_name: string; currency: string; price_minor: number; offer_price_minor: number; interval_months: number; import_limit: number; refresh_limit: number; upload_limit: number; discount_cycles: number|null };
type PlanCatalogue = { purchases_enabled: boolean; plans: ImportPlan[] };
const statusLabel: Record<string, string> = {
  not_approved: 'Not approved', not_requested: 'Not requested', submitted: 'Awaiting review',
  needs_info: 'More information required', approved: 'Approved', rejected: 'Rejected', suspended: 'Suspended', revoked: 'Revoked',
};
// An operation ID is only for idempotency, not an authorization credential.
const requestId = () => globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const n = Math.floor(Math.random() * 16); return (c === 'x' ? n : (n & 3) | 8).toString(16);
});
function safeError(error: unknown) {
  const message = error && typeof error === 'object' && 'message' in error ? String(error.message) : '';
  if (message.includes('IMPORT_GENERAL_NOT_ACTIVE')) return 'Activate General before applying for import access.';
  if (message.includes('IMPORT_APPLICATIONS_DISABLED')) return 'Applications are closed. Please check again later.';
  if (message.includes('IMPORT_APPLICATION_PENDING')) return 'A review is already pending. Refresh its status.';
  if (message.includes('IMPORT_ALREADY_REVIEWED')) return 'Access was already reviewed. Refresh its status.';
  if (message.includes('IMPORT_OWNER_REQUIRED') || message.includes('IMPORT_NOT_AUTHORIZED')) return 'A verified business owner is required.';
  if (message.includes('IMPORT_IDEMPOTENCY_CONFLICT')) return 'The previous request changed. Refresh before retrying.';
  return 'Could not confirm your application. Your information is kept here; refresh or retry.';
}

/** General feature activation is ordinary self-service; it is never the importer entitlement. */
function useGeneralActivation() {
  const app = useApp(), action = useAct();
  const feature = useQ(async () => {
    const row = await q<{ status: string } | null>(supabase.from('business_features').select('status').eq('business_id', app.biz.id).eq('feature', 'general').maybeSingle());
    return row?.status === 'active';
  }, [app.userId, app.biz.id, app.tick]);
  const active = feature.d === true;
  const manage = ['owner', 'admin'].includes(app.biz.role);
  const disabled = !manage || feature.l || !!feature.e || (!active && app.biz.verification === 'restricted');
  const toggle = async () => {
    if (disabled) return;
    await action.run(() => rpc(active ? 'deactivate_feature' : 'activate_feature', { p_business: app.biz.id, p_feature: 'general' }), active ? 'General deactivated' : 'General activated');
    await feature.reload();
  };
  return { ...feature, active, manage, disabled, toggle, busy: action.busy };
}

export function GeneralFeatureRow() {
  const app = useApp(), state = useGeneralActivation();
  return <Row left={<FIcon k="general" size={30} />} title="General" sub={state.e ? 'Status unavailable' : state.l ? 'Loading…' : state.active ? 'Active · physical products' : 'Not activated'}
    onPress={() => app.go('feature', { k: 'general' })}
    right={state.e ? <Btn small kind="soft" label="Retry" onPress={state.reload} /> : state.manage ?
      <Btn small kind="text" label={state.active ? 'Deactivate' : 'Activate'} busy={state.busy} disabled={state.disabled} onPress={state.toggle} />
      : <Btn small kind="soft" label="Open" onPress={() => app.go('feature', { k: 'general' })} />} />;
}

/** Dedicated General workspace. Separate ordinary General activation and approved importer access. */
export function GeneralFeaturePage() {
  const app = useApp(), s = useS(), t = useTheme();
  const general = useGeneralActivation();
  const eligible = app.biz.verification === 'verified' && ['owner', 'admin'].includes(app.biz.role);
  const owner = app.biz.role === 'owner';
  const route=useArg() as {section?:string}|undefined;
  const [pane,setPane]=useState(route?.section??'');
  const [platforms, setPlatforms] = useState<Platform[]>(['taobao', '1688']);
  const [purpose, setPurpose] = useState('');
  const [volume, setVolume] = useState('');
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const operation = useRef<{ payload: string; key: string } | null>(null);
  const status = useQ<ImportAccess | null>(() => eligible
    ? rpc<ImportAccess>('wantiss_import_get_access', { p_business_id: app.biz.id }) : Promise.resolve(null),
  [app.userId, app.biz.id, eligible, app.tick]);
  const plans = useQ<PlanCatalogue | null>(() => eligible && general.active
    ? rpc<PlanCatalogue>('wantiss_import_plan_catalogue', {p_business_id:app.biz.id}) : Promise.resolve(null),
  [app.userId,app.biz.id,eligible,general.active,app.tick]);
  const data = status.d;
  const canApply = general.active && !general.e && !general.l && !!data && data.applications_enabled && owner && data.access_status === 'not_approved'
    && ['not_requested', 'needs_info', 'rejected'].includes(data.request_status);
  const submit = async () => {
    if (pending.current || !canApply || status.e || status.l) return;
    const count = Number(volume.trim());
    if (purpose.trim().length < 10 || !/^\d+$/.test(volume.trim()) || !Number.isSafeInteger(count) || count < 1 || count > 100000 || !platforms.length || !rights) {
      setError('Select a platform, describe your purpose, enter a monthly quantity and confirm the declaration.'); return;
    }
    const values = { p_business_id: app.biz.id, p_platforms: [...platforms].sort(), p_purpose: purpose.trim(), p_estimated_monthly_imports: count, p_rights_acknowledged: true };
    const payload = JSON.stringify(values);
    if (operation.current?.payload !== payload) operation.current = { payload, key: requestId() };
    pending.current = true; setBusy(true); setError('');
    try {
      await rpc('wantiss_import_submit_request', { ...values, p_request_key: operation.current.key });
      setPurpose(''); setVolume(''); setRights(false); operation.current = null;
      await status.reload(); app.toast('General application submitted');
    } catch (e) { setError(safeError(e)); }
    finally { pending.current = false; setBusy(false); }
  };
  const refresh = () => { void app.reloadBiz(); void general.reload(); void status.reload(); void plans.reload(); };
  const canManageProducts=general.active&&general.manage&&app.biz.verification!=='restricted';
  const tabs=[
    ...(canManageProducts?[{k:'products',l:'Products'}]:[]),
    ...(general.active&&eligible?[{k:'orders',l:'Orders & payouts'}]:[]),
    {k:'access',l:'Import access'},
    ...(canManageProducts?[{k:'fulfillment',l:'Delivery'}]:[]),
    {k:'settings',l:'Settings'},
  ];
  const section=tabs.some(tab=>tab.k===pane)?pane:canManageProducts?'products':general.active?'access':'settings';
  return <Pg title="General" onBack={app.back} refreshing={status.l && !!data} onRefresh={refresh} toolbar={<MerchantTabs items={tabs} value={section} onChange={setPane}/>}>
    {section==='settings'?<>
      <View style={[s.row,{alignItems:'center'}]}><FIcon k="general" size={32}/><View style={s.g}><Text style={s.title}>Physical products</Text><Text style={s.mut}>Manage your catalogue on Wantiss</Text></View><Pill tone={general.active?'good':'mute'}>{general.active?'Active':general.l?'Loading':'Not active'}</Pill></View>
      <Text style={s.mut}>Supplier imports require separate approval. Deactivation does not erase previous approval or allowance.</Text>
      {general.e?<ErrBox e={general.e} retry={general.reload}/>:general.manage?<Btn small label={general.active?'Deactivate General':'Activate General'} kind={general.active?'danger':'primary'} disabled={general.disabled||busy} busy={general.busy} onPress={general.toggle}/>:null}
    </>:null}
    {section==='access'?<>
    {!general.active ? <Text style={s.mut}>Activate General in Settings to request import access.</Text> : !eligible ? <View style={{gap:8}}>
      <Text style={s.title}>{app.biz.verification !== 'verified' ? 'Business verification required' : 'Owner or admin access required'}</Text>
      <Text style={s.mut}>Supplier importing is reviewed after verification. Manual products do not require import approval.</Text>
      <View style={s.row}><Btn small kind="text" label="Refresh status" onPress={refresh}/>
      {owner && app.biz.verification !== 'verified' && app.biz.verification !== 'restricted' ? <Btn small label="Business registration" onPress={() => app.go('registration')} /> : null}</View>
    </View> : status.e ? <ErrBox e={status.e} retry={refresh} /> : !data ? <Loading /> : <>
      <Section title="Import access" />
      <View style={s.card}>
        <Text style={s.rt}>{statusLabel[data.access_status] ?? data.access_status}</Text>
        <Text style={s.mut}>Application: {statusLabel[data.request_status] ?? data.request_status}</Text>
        {data.decision_reason ? <Text style={s.sub}>{data.decision_reason}</Text> : null}
        {data.access_status === 'approved' ? <Text style={s.mut}>{data.entitlement_active ? 'An allowance is assigned.' : 'Awaiting an allowance from Wantiss.'}</Text> : null}
        {data.access_status === 'suspended' || data.access_status === 'revoked' ? <Text style={s.mut}>Import access is unavailable. Contact Wantiss support.</Text> : null}
        {!data.applications_enabled && data.access_status === 'not_approved' ? <Text style={s.mut}>Applications are currently closed.</Text> : null}
        {data.access_status === 'not_approved' && !owner ? <Text style={s.mut}>Only the business owner can apply.</Text> : null}
        <Btn small kind="soft" label="Refresh" disabled={status.l || busy} onPress={refresh} />
      </View>
      {data.quota && data.entitlement_active ? <>
        <Section title="Your allowance" />
        <View style={s.card}>
          <Text style={s.rt}>{data.quota.source === 'lifetime' ? 'Lifetime access · monthly allowance' : data.quota.source === 'trial' ? 'Trial allowance' : 'Subscription allowance'}</Text>
          <Text style={s.mut}>{data.quota.source==='lifetime' ? 'Renews (UTC)' : 'Valid until'} {new Date(data.quota.period_end).toLocaleDateString(undefined,{timeZone:'UTC'})}</Text>
          {([
            ['Product imports', data.quota.imports_remaining], ['Refreshes', data.quota.refreshes_remaining],
            ['Uploads', data.quota.uploads_remaining], ['Upload storage (bytes)', data.quota.bytes_remaining], ['Attempts', data.quota.attempts_remaining],
          ] as [string, number][]).map(([label, count]) => <View key={label} style={s.row}><Text style={[s.mut, { flex: 1 }]}>{label}</Text><Text style={s.rt}>{count.toLocaleString()}</Text></View>)}
        </View>
      </> : null}
      {data.access_status==='approved' && plans.e ? <ErrBox e={plans.e} retry={plans.reload}/> : null}
      {data.access_status==='approved' && plans.d?.plans?.length ? <>
        <Section title="Import plans"/>
        <View style={s.card}>
          <Text style={s.mut}>Plan prices and allowances; payment availability is shown below.</Text>
          {plans.d.plans.map(plan=><View key={plan.id} style={{marginTop:10,gap:3}}>
            <View style={s.row}><Text style={[s.rt,{flex:1}]}>{plan.display_name}</Text><Text style={s.rt}>{plan.currency} {(plan.offer_price_minor/100).toFixed(2)} / {plan.interval_months===1?'month':plan.interval_months+' months'}</Text></View>
            {plan.offer_price_minor!==plan.price_minor?<Text style={s.mut}>Offer for {plan.discount_cycles} billing cycle(s); then {plan.currency} {(plan.price_minor/100).toFixed(2)}.</Text>:null}
            <Text style={s.mut}>{plan.import_limit} imports · {plan.refresh_limit} refreshes · {plan.upload_limit} uploads</Text>
          </View>)}
        </View>
      </> : null}
      {canApply ? <>
        <Section title={data.request_status === 'not_requested' ? 'Request import access' : 'Submit a revised application'} />
        <View style={[s.card, { gap: 12 }]}>
          <Text style={s.label}>Supplier platforms</Text>
          <View style={[s.row, { flexWrap: 'wrap' }]}>{(['taobao', '1688'] as const).map(platform => <Pressable key={platform} disabled={busy} accessibilityRole="checkbox" accessibilityState={{ checked: platforms.includes(platform) }}
            onPress={() => setPlatforms(old => old.includes(platform) ? old.filter(p => p !== platform) : [...old, platform])}
            style={{ backgroundColor: platforms.includes(platform) ? t.soft : t.chip, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 }}><Text style={{ color: platforms.includes(platform) ? t.blue : t.ink }}>{platform === 'taobao' ? 'Taobao' : '1688'}</Text></Pressable>)}</View>
          <Field label="Business purpose" value={purpose} onChangeText={setPurpose} multiline maxLength={2000} editable={!busy} placeholder="What products will you sell and how will you fulfil orders?" style={{ minHeight: 100, textAlignVertical: 'top' }} />
          <Field label="Estimated monthly imports" value={volume} onChangeText={setVolume} keyboardType="number-pad" maxLength={6} editable={!busy} />
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: rights }} disabled={busy} onPress={() => setRights(v => !v)} style={[s.row, { alignItems: 'flex-start' }]}>
            <Icon name={rights ? 'checkbox-marked' : 'checkbox-blank-outline'} size={24} color={rights ? t.blue : t.mute} />
            <Text style={[s.mut, { flex: 1 }]}>I confirm that I am responsible for the products, supplier content rights, fulfilment and returns.</Text>
          </Pressable>
          {error ? <Text accessibilityRole="alert" style={{ color: t.bad }}>{error}</Text> : null}
          <Btn label="Submit for review" busy={busy} disabled={busy || status.l} onPress={submit} />
        </View>
      </> : null}
    </>}
    {general.active && eligible && data?.access_status==='approved' ? <GeneralImportBilling key={app.userId+':'+app.biz.id} plans={plans.d?.plans??[]} activeAllowance={data.entitlement_active} reloadAccess={status.reload}/> : null}
    </>:null}
    {section==='orders'&&general.active&&eligible?<GeneralCommerceWorkspace key={app.biz.id+':'+app.userId}/>:null}
    {section==='products'&&canManageProducts?<GeneralProductsWorkspace key={app.userId+':'+app.biz.id} access={eligible&&!status.e?data??null:null} verified={eligible}/>:null}
    {section==='fulfillment'&&canManageProducts?<GeneralFulfillmentSettings key={app.userId+':'+app.biz.id}/>:null}
  </Pg>;
}
