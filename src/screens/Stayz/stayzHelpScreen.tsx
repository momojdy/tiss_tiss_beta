import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StayzButton } from './stayzButton';
import { useStayzApi } from './stayzApiContext';
import { useStayzAsync } from './stayzUseAsync';
import { StayzErrorView, StayzSkeleton } from './stayzStates';
import { StayzCard } from './stayzCard';
import { StayzChip } from './stayzChip';
import { StayzScreen } from './stayzScreen';
import { StayzStateView } from './stayzStates';
import { StayzTextField } from './stayzTextField';
import { StayzTxt } from './stayzTxt';
import { FAQS, FAQ_CATEGORIES } from './stayzFaq';
import { useStayzTheme } from './stayzThemeContext';

export const StayzHelpScreen = () => {
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const support = useStayzAsync(() => api.listSupport(), [api]);
  const bookings = useStayzAsync(() => api.listBookings(), [api]);
  const [supportOpen,setSupportOpen] = useState(false);
  const [body,setBody] = useState(''),[bookingId,setBookingId] = useState<string | undefined>();
  const [kind,setKind] = useState<'question'|'dispute'>('question');
  const [busy,setBusy] = useState(false),[failure,setFailure] = useState('');
  const key = useRef<string | null>(null);
  const sendSupport = async () => {
    if(busy || body.trim().length < 10 || (kind==='dispute'&&!bookingId)) return;
    setBusy(true); setFailure('');
    key.current ??= `${Date.now()}-${Math.random().toString(36).slice(2).padEnd(12,'0')}`;
    try { await api.submitSupport(body.trim(),key.current,bookingId,kind); setBody('');key.current=null;support.reload(); }
    catch { setFailure('Could not send your request. Try again or check your requests below.'); }
    finally { setBusy(false); }
  };
  const [cat, setCat] = useState<string>('All');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return FAQS.filter(f => (cat === 'All' || f.cat === cat) && (!term || f.q.toLowerCase().includes(term) || f.a.toLowerCase().includes(term)));
  }, [cat, q]);

  return (
    <StayzScreen title="Help" titleKey="stayz.Help.title.b79cac926e0b">
      <StayzButton title="Contact support" kind="secondary" onPress={() => setSupportOpen(!supportOpen)} cmsKey="stayz.Help.title.814f4ed2d5bd" />
      {supportOpen ? <StayzCard style={{gap:12}}>
        <StayzTxt v="h3" cmsKey="stayz.Help.text.3eac0d923c78">Contact Stayz support</StayzTxt>
        <View style={{flexDirection:'row',gap:8}}><StayzChip label="Question" on={kind==='question'} onPress={()=>{key.current=null;setKind('question');}} labelKey="stayz.Help.label.289aff12b042"/><StayzChip label="Booking dispute" on={kind==='dispute'} onPress={()=>{key.current=null;setKind('dispute');}} labelKey="stayz.Help.label.fe1b855674ab"/></View>
        {kind==='dispute'&&!bookingId?<StayzTxt sub cmsKey="stayz.Help.text.9b47d734a990">Select the booking you want to dispute.</StayzTxt>:null}
        {bookings.loading ? <StayzSkeleton height={50} /> : bookings.error ? <StayzErrorView onRetry={bookings.reload} /> : <View style={{gap:8}}>
          <StayzChip label="General question" on={!bookingId} onPress={() => {key.current=null;setBookingId(undefined);}} labelKey="stayz.Help.label.66b16af60a50" />
          {(bookings.data??[]).map(b => <StayzChip key={b.id} label={b.title+' · '+b.id.slice(-6)} on={bookingId===b.id} onPress={() => {key.current=null;setBookingId(b.id);}} />)}
        </View>}
        <StayzTextField label="How can we help?" multiline maxLength={2000} editable={!busy} value={body} onChangeText={value => {key.current=null;setBody(value);}} labelKey="stayz.Help.label.7b56e0d0b308" />
        {failure ? <StayzTxt color={colors.danger}>{failure}</StayzTxt> : null}
        <StayzButton title="Send request" loading={busy} disabled={body.trim().length<10||(kind==='dispute'&&!bookingId)} onPress={() => void sendSupport()} cmsKey="stayz.Help.title.3a69f897298e" />
        <StayzTxt v="h3" cmsKey="stayz.Help.text.4c64a2a1c581">Your requests</StayzTxt>
        {support.loading ? <StayzSkeleton height={80} /> : support.error ? <StayzErrorView onRetry={support.reload} /> : !(support.data??[]).length ? <StayzTxt sub cmsKey="stayz.Help.text.599b31c66873">No support requests.</StayzTxt> : (support.data??[]).map(t => <View key={t.id} style={{gap:6}}><StayzTxt bold>{t.kind} · {t.status}</StayzTxt><StayzTxt>{t.body}</StayzTxt>{t.reply ? <StayzTxt>{t.reply}</StayzTxt> : null}</View>)}
      </StayzCard> : null}
      <StayzTextField value={q} onChangeText={setQ} placeholder="Search help" returnKeyType="search" placeholderKey="stayz.Help.placeholder.3806efdd2870" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {['All', ...FAQ_CATEGORIES].map(c => (
          <StayzChip key={c} label={c} on={cat === c} onPress={() => setCat(c)} />
        ))}
      </ScrollView>
      {list.length === 0 ? (
        <StayzStateView icon="help-circle-outline" title="No answers found" body="Try different words or another category." bodyKey="stayz.Help.body.6b44df777388" titleKey="stayz.Help.title.94a06beca39d" />
      ) : (
        list.map(f => {
          const on = open === f.q;
          return (
            <Pressable key={f.q} accessibilityRole="button" accessibilityState={{ expanded: on }} onPress={() => setOpen(on ? null : f.q)}>
              <StayzCard style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <StayzTxt v="h3" style={{ flex: 1 }}>
                    {f.q}
                  </StayzTxt>
                  <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={18} color={colors.sub} />
                </View>
                {on ? <StayzTxt sub>{f.a}</StayzTxt> : null}
              </StayzCard>
            </Pressable>
          );
        })
      )}
    </StayzScreen>
  );
};
