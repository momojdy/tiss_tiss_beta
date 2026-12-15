import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { readPublishedWorkImage } from '../../../lib/profileActivityBackend';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { ContentDiscussion, MemberProfileModal } from './ContentDiscussion';
import { readCreatorInsightsRange, type CreatorInsights, type WorkMetrics } from './creator-insights';
import { analyticsPeriods, analyticsToday, isAnalyticsDay, isAnalyticsRange, presetRange, type AnalyticsPeriod, type DateRange } from './creator-date-range';
import type { ConnectionPerson } from './connections';
import { Header, Pill, palette, type Palette } from './profilePrimitives';

const metricLabels = { likes: 'Likes', comments: 'Comments', reactions: 'Reactions', collections: 'Collections' } as const;
const metricKeys = Object.keys(metricLabels) as (keyof WorkMetrics)[];

const dateFields = [{ key: 'start', label: 'Start date' }, { key: 'end', label: 'End date' }] as const;

function displayDate(value: string, locale: string, includeYear = false) {
  return new Date(value + 'T12:00:00Z').toLocaleDateString(locale,{
    month: 'short', day: 'numeric', ...(includeYear ? { year:'numeric' } : {}), timeZone: 'UTC',
  });
}

function CustomRangeEditor({ initial, c, locale, t, apply, cancel }: {
  initial: DateRange; c: Palette; locale: string; t: (source: string) => string;
  apply: (range: DateRange) => void; cancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [picker, setPicker] = useState<keyof DateRange>();
  const today = analyticsToday();
  const valid = isAnalyticsRange(draft, today);
  const invalid = !valid && draft.start.length >= 10 && draft.end.length >= 10;
  const native = Platform.OS === 'ios' || Platform.OS === 'android';

  return <View style={styles.customRange}>
    <Text style={[styles.heading,{color:c.ink}]}>{t('Custom date range')}</Text>
    <View style={styles.dateFields}>
      {dateFields.map(({key,label})=><View key={key} style={styles.dateField}>
        <Text style={[styles.subtle,{color:c.muted}]}>{t(label)}</Text>
        {native ? <Pressable accessibilityRole="button"
          accessibilityLabel={t(label)+' · '+displayDate(draft[key],locale,true)}
          accessibilityState={{expanded:picker===key}} onPress={()=>setPicker(picker===key?undefined:key)}
          style={[styles.dateInput,{backgroundColor:c.raised,borderColor:picker===key?c.accent:c.line}]}>
          <Text style={{color:c.ink}}>{displayDate(draft[key],locale,true)}</Text>
        </Pressable> : <TextInput accessibilityLabel={t(label)} value={draft[key]}
          placeholder="YYYY-MM-DD" placeholderTextColor={c.muted} maxLength={10}
          onChangeText={value=>setDraft(old=>({...old,[key]:value}))}
          style={[styles.dateInput,{color:c.ink,backgroundColor:c.raised,borderColor:c.line}]}/>}
      </View>)}
    </View>
    {picker&&native ? <DateTimePicker value={new Date((isAnalyticsDay(draft[picker])?draft[picker]:today)+'T12:00:00')}
      mode="date" display={Platform.OS==='ios'?'inline':'default'} maximumDate={new Date(today+'T23:59:59')}
      onChange={(_event,date)=>{
        const field=picker;
        setPicker(undefined);
        if(!date)return;
        const day=[String(date.getFullYear()).padStart(4,'0'),
          String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
        setDraft(old=>({...old,[field]:day}));
      }}/> : null}
    {invalid?<Text accessibilityRole="alert" style={[styles.subtle,{color:c.accent}]}>
      {t('Choose a start date on or before the end date, through today.')}
    </Text>:null}
    <View style={styles.actions}>
      <Pill c={c} label={t('Cancel')} onPress={cancel}/>
      <Pressable accessibilityRole="button" accessibilityState={{disabled:!valid}} disabled={!valid}
        onPress={()=>apply(draft)} style={[styles.apply,{backgroundColor:c.accent,opacity:valid?1:0.5}]}>
        <Text style={{color:'#FFF',fontWeight:'600'}}>{t('Apply dates')}</Text>
      </Pressable>
    </View>
  </View>;
}

function WorkChart({ days, c, locale, t, range }: {
  days: CreatorInsights['days']; c: Palette; locale: string; t: (source: string) => string; range?: DateRange;
}) {
  const [day, setDay] = useState<number>();
  const active = day == null ? undefined : days[day];
  const max = Math.max(1, ...days.map(item => item.total));
  const sum = days.reduce((total, item) => total + item.total, 0);
  const bucketLabel = (item: CreatorInsights['days'][number]) => {
    const left=displayDate(item.day,locale);
    return item.through&&item.through!==item.day ? left+' – '+displayDate(item.through,locale) : left;
  };
  const first = range?.start ?? days[0]?.day;
  const last = range?.end ?? days.at(-1)?.day;
  return <View style={styles.chartSection}>
    <View style={styles.chartHeading}>
      <Text style={[styles.heading, { color: c.ink }]}>{t(range?'Activity over time':'Last 30 days')}</Text>
      <Text style={[styles.subtle, { color: c.muted }]}>
        {t('{count} interactions').replace('{count}',(active?.total??sum).toLocaleString(locale))}
      </Text>
    </View>
    <View style={[styles.chart, { borderBottomColor: c.line }]}>
      {[25,50,75].map(top => <View key={top} pointerEvents="none" style={[styles.gridline,{ top: `${top}%`, backgroundColor: c.line }]} />)}
      {days.map((item,i)=><Pressable key={item.day} accessibilityRole="button"
        accessibilityLabel={bucketLabel(item)+' · '+item.total.toLocaleString(locale)} accessibilityState={{ selected: i === day }}
        onPress={()=>setDay(i === day ? undefined : i)} style={styles.barSlot}>
        <View style={[styles.bar, { backgroundColor: i===day?c.accent:c.pink, height: `${Math.max(2, item.total/max*100)}%` }]} />
      </Pressable>)}
    </View>
    <View style={styles.chartHeading}>
      <Text style={[styles.subtle,{ color:c.muted }]}>{first?displayDate(first,locale):''}</Text>
      {active ? <Text style={[styles.subtle,{ color:c.accent }]}>{bucketLabel(active)}</Text> : null}
      <Text style={[styles.subtle,{ color:c.muted }]}>{last?displayDate(last,locale):''}</Text>
    </View>
  </View>;
}

export function CreatorAnalytics({ c, back, initialWork }: { c: Palette; back: () => void; initialWork?: string }) {
  const { t, locale } = useWantissLanguage();
  const { bottom } = useSafeAreaInsets();
  const [selected, setSelected] = useState(initialWork);
  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const [range, setRange] = useState(()=>presetRange('month'));
  const [editDates, setEditDates] = useState(false);
  const [result, setResult] = useState<{ key: string; work?: string; data: CreatorInsights; periodSupported: boolean }>();
  const [photo, setPhoto] = useState<{ path: string; uri: string }>();
  const [failedKey, setFailedKey] = useState<string>();
  const [revision, retry] = useState(0);
  const [person, setPerson] = useState<ConnectionPerson>();
  const {start,end}=range;
  const requestKey=[selected??'',start,end,revision].join(':');
  const currentWork=result?.work===selected?result:undefined;
  const data = currentWork?.key===requestKey?currentWork.data:undefined;
  const preview = currentWork?.data.preview;
  const ownerView=currentWork?.data.owner_view;
  const periodSupported=currentWork?.periodSupported;

  useEffect(()=>{
    const controller = new AbortController();
    void readCreatorInsightsRange(selected,{start,end},controller.signal).then(payload=>{
      if(!controller.signal.aborted)setResult({key:requestKey,work:selected,...payload});
    }).catch(()=>{
      if(!controller.signal.aborted)setFailedKey(requestKey);
    });
    return()=>controller.abort();
  },[selected,start,end,requestKey]);

  useEffect(()=>{
    const path=preview?.media_path;
    if(!path)return;
    let active=true;
    void readPublishedWorkImage(path).then(uri=>{if(active&&uri)setPhoto({path,uri});}).catch(()=>{});
    return()=>{active=false;};
  },[preview?.media_path]);

  const counts = data?.works.reduce((sum,work)=>({
    likes:sum.likes+work.likes,comments:sum.comments+work.comments,
    collections:sum.collections+work.collections,reactions:sum.reactions+work.reactions,
  }), {likes:0,comments:0,collections:0,reactions:0});
  const uri=photo?.path===preview?.media_path?photo?.uri:undefined;
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header title={t(ownerView===false?'Work':'Analytics')} c={c} back={selected&&!initialWork?()=>setSelected(undefined):back}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page,{ paddingBottom:bottom+20 }]}>
      {preview ? <View style={styles.preview}>
          {uri ? <View style={styles.picture}><Image source={{ uri }} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} resizeMode="contain"/>
            <CreatorSignature path={preview.signature} opacity={workSignatureOpacity}/></View>:null}
          {preview.caption ? <Text style={{ color:c.ink }}>{preview.caption}</Text>:null}
      </View>:null}
      {ownerView&&periodSupported?<View style={styles.periods}>
        <View style={[styles.periodTabs,{borderColor:c.line}]}>
          {analyticsPeriods.map(option=>{
            const selectedPeriod=editDates?option.key==='custom':option.key===period;
            return <Pressable key={option.key} accessibilityRole="button" accessibilityState={{selected:selectedPeriod}}
              onPress={()=>{
                if(option.key==='custom'){setEditDates(true);return;}
                setEditDates(false);
                setPeriod(option.key);
                setRange(presetRange(option.key));
              }} style={[styles.periodTab,{borderBottomColor:selectedPeriod?c.accent:'transparent'}]}>
              <Text style={[styles.periodLabel,{color:selectedPeriod?c.ink:c.muted}]}>{t(option.label)}</Text>
            </Pressable>;
          })}
        </View>
        {editDates?<CustomRangeEditor initial={range} c={c} locale={locale} t={t} cancel={()=>setEditDates(false)}
          apply={dates=>{setPeriod('custom');setRange(dates);setEditDates(false);}}/>:
          <Text style={[styles.subtle,{color:c.muted}]}>
            {displayDate(start,locale,true)} – {displayDate(end,locale,true)}
          </Text>}
      </View>:null}
      {failedKey===requestKey ? <View style={{gap:10,alignItems:'flex-start'}}>
        <Text style={{color:c.ink}}>{t('Could not load this activity.')}</Text>
        <Pill c={c} label={t('Try again')} onPress={()=>retry(value=>value+1)}/>
      </View>:!data?<ActivityIndicator color={c.accent}/>:data.owner_view&&counts ? <>
          <View style={[styles.metrics,{borderBottomColor:c.line}]}>
            {metricKeys.map(key=><View key={key} style={styles.metric}>
              <Text style={[styles.value,{ color:c.ink }]}>{counts[key].toLocaleString(locale)}</Text>
              <Text style={[styles.subtle,{ color:c.muted }]}>{t(metricLabels[key])}</Text>
            </View>)}
          </View>
          <WorkChart key={requestKey} days={data.days} c={c} locale={locale} t={t} range={periodSupported?range:undefined}/>
          {selected ? <ContentDiscussion kind="work" id={selected} c={c} onOpenPerson={setPerson}/> :
            <View style={styles.workRows}>
              <Text style={[styles.heading,{ color:c.ink }]}>{t('Activity by work')}</Text>
              {data.works.length ? data.works.map(work=><Pressable key={work.id} accessibilityRole="button" onPress={()=>setSelected(work.id)}
                style={[styles.item,{ borderTopColor:c.line }]}>
                <Text numberOfLines={1} style={[styles.itemTitle,{ color:c.ink }]}>{work.caption||t('Work')}</Text>
                <Text style={[styles.subtle,{ color:c.muted }]}>{metricKeys.reduce((total,key)=>total+work[key],0).toLocaleString(locale)}</Text>
              </Pressable>) : <Text style={[styles.subtle,{ color:c.muted }]}>{t('Nothing here yet')}</Text>}
            </View>}
      </>:selected?<ContentDiscussion kind="work" id={selected} c={c} onOpenPerson={setPerson}/>:null}
    </ScrollView>
    {person?<MemberProfileModal person={person} close={()=>setPerson(undefined)}/>:null}
  </View>;
}

export function WorkActivityModal({ work, close }: { work: string; close: () => void }) {
  const { dark } = useMainAppearance();
  const c = palette(dark);
  return <Modal visible presentationStyle="fullScreen" animationType="slide" onRequestClose={close}>
    <SafeAreaProvider style={{ flex:1,backgroundColor:c.bg }}>
      <CreatorAnalytics c={c} back={close} initialWork={work} />
    </SafeAreaProvider>
  </Modal>;
}

const styles=StyleSheet.create({
  page:{paddingHorizontal:20,paddingTop:16,gap:20,width:'100%',maxWidth:720,alignSelf:'center'},
  metrics:{flexDirection:'row',justifyContent:'space-between',gap:10,paddingBottom:14,borderBottomWidth:StyleSheet.hairlineWidth},
  periods:{gap:8},
  periodTabs:{flexDirection:'row',flexWrap:'wrap',gap:14,borderBottomWidth:StyleSheet.hairlineWidth},
  periodTab:{paddingTop:6,paddingBottom:10,borderBottomWidth:2,minHeight:42,justifyContent:'center'},
  periodLabel:{fontSize:13,fontWeight:'600'},
  customRange:{gap:10,paddingTop:8},
  chartSection:{gap:12},
  workRows:{gap:8},
  preview:{gap:10},
  actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6},
  dateFields:{flexDirection:'row',gap:8},
  dateField:{flex:1,gap:4},
  dateInput:{minHeight:44,borderRadius:10,borderWidth:StyleSheet.hairlineWidth,paddingHorizontal:10,justifyContent:'center'},
  apply:{borderRadius:18,minHeight:38,justifyContent:'center',paddingHorizontal:14},
  metric:{flex:1,minWidth:0,gap:4},
  value:{fontSize:24,fontWeight:'600',fontVariant:['tabular-nums']},
  subtle:{fontSize:12},
  heading:{fontSize:16,fontWeight:'600'},
  chartHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  chart:{height:160,flexDirection:'row',alignItems:'flex-end',borderBottomWidth:StyleSheet.hairlineWidth},
  gridline:{position:'absolute',left:0,right:0,height:StyleSheet.hairlineWidth},
  barSlot:{flex:1,height:'100%',justifyContent:'flex-end',paddingHorizontal:1},
  bar:{borderTopLeftRadius:2,borderTopRightRadius:2},
  item:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,borderTopWidth:StyleSheet.hairlineWidth},
  itemTitle:{flex:1,fontSize:14},
  picture:{aspectRatio:4/3,overflow:'hidden',borderRadius:9},
});
