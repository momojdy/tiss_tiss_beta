import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { readPublishedWorkImage, readPublishedWorkImages } from '../../../lib/profileActivityBackend';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { ContentDiscussion, MemberProfileModal } from './ContentDiscussion';
import { readCreatorInsightsRange, type CreatorInsights, type WorkAudience, type WorkMetrics } from './creator-insights';
import { analyticsPeriods, analyticsToday, bucketPublications, isAnalyticsDay, isAnalyticsRange, presetRange, type AnalyticsPeriod, type DateRange } from './creator-date-range';
import type { ConnectionPerson } from './connections';
import { Glyph, Header, palette, type Palette } from './profilePrimitives';
import { useWorkView } from './work-views';

const metricLabels = { likes: 'Likes', collections: 'Collections', reactions: 'Reactions', comments: 'Comments' } as const;
const metricKeys = Object.keys(metricLabels) as (keyof WorkMetrics)[];
const audienceChartLabels = { views: 'Views', unique_viewers: 'Unique viewers' } as const;
const chartLabels = { ...metricLabels, ...audienceChartLabels, published: 'Works published', total: 'Interactions' } as const;
type ChartMetric = keyof typeof chartLabels;
const audienceKeys = Object.keys(audienceChartLabels) as (keyof typeof audienceChartLabels)[];
const interactionKeys: ChartMetric[] = [...metricKeys,'total'];
const chartPresets: { label: string; keys: ChartMetric[] }[] = [
  {label:'Interactions',keys:interactionKeys},
  {label:'Audience',keys:audienceKeys},
  {label:'Publishing',keys:['published']},
];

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
      <Pressable accessibilityRole="button" onPress={cancel} style={styles.apply}>
        <Text style={{color:c.ink}}>{t('Cancel')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{disabled:!valid}} disabled={!valid}
        onPress={()=>apply(draft)} style={[styles.apply,{backgroundColor:c.accent,opacity:valid?1:0.5}]}>
        <Text style={{color:'#FFF'}}>{t('Apply dates')}</Text>
      </Pressable>
    </View>
  </View>;
}

const graphHeight = 150;
const graphPadding = 5;

function WorkChart({ days, works, audience, c, locale, t, range, metrics, setMetrics }: {
  days: CreatorInsights['days']; c: Palette; locale: string; t: (source: string) => string; range?: DateRange;
  works: CreatorInsights['works']; audience?: WorkAudience; metrics: ChartMetric[];
  setMetrics: (update: ChartMetric[] | ((previous: ChartMetric[]) => ChartMetric[])) => void;
}) {
  const [day, setDay] = useState<number>();
  const [width, setWidth] = useState(0);
  const active = day == null ? undefined : days[day];
  const canCompare = days.length > 0 && days.every(item=>metricKeys.every(key=>typeof item[key]==='number'));
  const available: ChartMetric[] = canCompare ? [...metricKeys] : ['total'];
  if(audience?.days.length)available.push(...audienceKeys);
  const publishedByDay=bucketPublications(works,days);
  if(publishedByDay.size)available.push('published');
  const shown = available.filter(key=>metrics.includes(key));
  const colors = {likes:c.accent, collections:'#008367', reactions:'#8461C9', comments:'#BB7109',
    views:'#2585B3', unique_viewers:'#BA5263',published:'#595D75',total:c.accent};
  const audienceByDay = new Map(audience?.days.map(item=>[item.day,item]));
  const valueFor = (key: ChartMetric, item: CreatorInsights['days'][number]) => {
    if(key==='published')return publishedByDay.get(item.day);
    if(key==='views'||key==='unique_viewers')return audienceByDay.get(item.day)?.[key];
    return item[key];
  };
  const lines = shown.map(key=>({key,color:colors[key],points:days.flatMap((item,index)=>{
    const value=valueFor(key,item);
    return value==null?[]:[{index,value}];
  })}));
  const step = Math.max(1, Math.ceil(Math.max(0,...lines.flatMap(line=>line.points.map(point=>point.value)))/4));
  const x = (index: number) => width*(index+0.5)/Math.max(1,days.length);
  const y = (value: number) => graphHeight-graphPadding-value/(4*step)*(graphHeight-2*graphPadding);
  const countFor = (key: ChartMetric) => active ? valueFor(key,active)
    : key==='views'||key==='unique_viewers' ? audience?.[key] : days.reduce((total,item)=>total+(valueFor(key,item)??0),0);
  const bucketLabel = (item: CreatorInsights['days'][number]) => {
    const left=displayDate(item.day,locale);
    return item.through&&item.through!==item.day ? left+' – '+displayDate(item.through,locale) : left;
  };
  const first = range?.start ?? days[0]?.day;
  const last = range?.end ?? days.at(-1)?.through ?? days.at(-1)?.day;

  return <View style={styles.chartSection}>
    <View style={styles.chartHeading}>
      <Text style={[styles.heading,{color:c.ink}]}>{t(range?'Activity over time':'Last 30 days')}</Text>
      {active?<Text style={[styles.subtle,{color:c.muted}]}>{bucketLabel(active)}</Text>:null}
    </View>
    <View accessibilityRole="toolbar" aria-label={t('Chart metrics')} style={styles.legend}>
      {chartPresets.map(preset=>{
        const keys=available.filter(key=>preset.keys.includes(key));
        const selected=keys.length===shown.length&&keys.every(key=>shown.includes(key));
        return keys.length?<Pressable key={preset.label} accessibilityRole="button" aria-pressed={selected}
          onPress={()=>setMetrics(keys)} style={[styles.chartPreset,{backgroundColor:selected?c.pink:c.raised}]}>
          <Text style={[styles.subtle,{color:selected?c.accent:c.ink}]}>{t(preset.label)}</Text>
        </Pressable>:null;
      })}
    </View>
    {available.length?<View style={styles.legend}>
      {available.map(key=>{
        const checked=metrics.includes(key);
        const count=countFor(key)?.toLocaleString(locale)??'—';
        return <Pressable key={key} accessibilityRole="checkbox" aria-checked={checked}
          accessibilityLabel={t(chartLabels[key])+' · '+count}
          onPress={()=>setMetrics(old=>checked?old.filter(metric=>metric!==key):[...old,key])}
          style={({pressed})=>[styles.legendButton,{borderColor:checked?colors[key]:c.line,opacity:pressed?0.65:1}]}>
          <View style={[styles.legendDot,{borderColor:colors[key],backgroundColor:checked?colors[key]:'transparent'}]}/>
          <Text style={[styles.subtle,{color:checked?c.ink:c.muted}]}>{t(chartLabels[key])} · {count}</Text>
        </Pressable>;
      })}
    </View>:null}
    {lines.length?<View style={styles.graphRow}>
      <View style={styles.axis} pointerEvents="none">
        {[4,3,2,1,0].map(tick=><Text key={tick} style={[styles.axisLabel,{color:c.muted,top:y(tick*step)-7}]}>
          {(tick*step).toLocaleString(locale)}
        </Text>)}
      </View>
      <View style={styles.chart} onLayout={event=>setWidth(event.nativeEvent.layout.width)}>
        {width>0?<View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={width} height={graphHeight}>
            {[4,3,2,1,0].map(tick=><Line key={tick} x1={0} x2={width} y1={y(tick*step)} y2={y(tick*step)}
              stroke={c.line} strokeWidth={1}/>)}
            {day!=null&&active?<Line x1={x(day)} x2={x(day)} y1={graphPadding}
              y2={graphHeight-graphPadding} stroke={c.muted} strokeWidth={1}/>:null}
            {lines.map(line=>line.points.length>1?<Polyline key={line.key}
              points={line.points.map(point=>x(point.index)+','+y(point.value)).join(' ')}
              fill="none" stroke={line.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>:null)}
            {lines.map(line=>{
              const point=day==null?(line.points.length===1?line.points[0]:undefined):line.points.find(item=>item.index===day);
              return point?<Circle key={line.key} cx={x(point.index)} cy={y(point.value)} r={3} fill={line.color} stroke={c.bg} strokeWidth={1}/>:null;
            })}
          </Svg>
        </View>:null}
        {days.map((item,i)=><Pressable key={item.day} accessibilityRole="button"
          accessibilityLabel={[bucketLabel(item),
            ...shown.flatMap(key=>{
              const value=valueFor(key,item);
              return value==null?[]:[t(chartLabels[key])+' '+value.toLocaleString(locale)];
            })].join(' · ')}
          accessibilityState={{ selected: i===day }} onPress={()=>setDay(i===day?undefined:i)} style={styles.chartSlot}/>)}
      </View>
    </View>:<Text style={[styles.subtle,{color:c.muted}]}>{t('Choose metrics to compare')}</Text>}
    {lines.length?<View style={[styles.chartHeading,styles.axisDates]}>
      <Text style={[styles.subtle,{color:c.muted}]}>{first?displayDate(first,locale):''}</Text>
      {last&&last!==first?<Text style={[styles.subtle,{color:c.muted}]}>{displayDate(last,locale)}</Text>:null}
    </View>:null}
  </View>;
}

function AudienceSummary({ audience, c, locale, t, start }: {
  audience: WorkAudience; c: Palette; locale: string; t: (source: string) => string; start: string;
}) {
  const stats = [
    { label: 'Views', value: audience.views?.toLocaleString(locale) },
    { label: 'Unique viewers', value: audience.unique_viewers?.toLocaleString(locale) },
    { label: 'Engagement rate', value: audience.engagement_rate?.toLocaleString(locale, {style:'percent',maximumFractionDigits:1}) },
  ];
  return <View style={styles.audience} testID="creator-private-audience">
    <View style={[styles.metrics,{borderBottomColor:c.line}]}>
      {stats.map(stat=><View key={stat.label} style={styles.metric}>
        <Text style={[styles.value,{color:c.ink}]}>{stat.value??'—'}</Text>
        <Text style={[styles.subtle,{color:c.muted}]}>{t(stat.label)}</Text>
      </View>)}
    </View>
    {start<audience.tracking_day?<Text style={[styles.subtle,{color:c.muted}]}>
      {t('View tracking began {date}.').replace('{date}',displayDate(audience.tracking_day,locale,true))}
    </Text>:null}
  </View>;
}

export function CreatorAnalytics({ c, back, initialWork }: { c: Palette; back: () => void; initialWork?: string }) {
  const { t, locale } = useWantissLanguage();
  const { bottom } = useSafeAreaInsets();
  const [selected, setSelected] = useState(initialWork);
  const [metrics, setMetrics] = useState<ChartMetric[]>(interactionKeys);
  const [thumbnails, setThumbnails] = useState(new Map<string, string>());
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
  useWorkView(ownerView===false?preview?.id:undefined);
  const thumbnailPaths = JSON.stringify(!selected&&ownerView ?
    currentWork?.data.works.flatMap(work=>work.media_path?[work.media_path]:[])??[] : []);
  useEffect(()=>{
    let active=true;
    void readPublishedWorkImages(JSON.parse(thumbnailPaths) as string[]).then(urls=>{
      if(active)setThumbnails(urls);
    }).catch(()=>{});
    return()=>{active=false;};
  },[thumbnailPaths]);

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
    <Header title={t(ownerView===false?'Work':'Analytics')} titleWeight="400" c={c} backLabel={t('Back')} back={selected&&!initialWork?()=>setSelected(undefined):back}/>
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
            return <Pressable key={option.key} accessibilityRole="button" accessibilityState={{selected:selectedPeriod}} aria-pressed={selectedPeriod}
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
      {failedKey===requestKey ? <View accessibilityRole="alert" style={{gap:10,alignItems:'flex-start'}}>
        <Text style={{color:c.ink}}>{t('Could not load this activity.')}</Text>
        <Pressable accessibilityRole="button" onPress={()=>retry(value=>value+1)} style={styles.apply}>
          <Text style={{color:c.accent}}>{t('Try again')}</Text>
        </Pressable>
      </View>:!data?<ActivityIndicator color={c.accent}/>:data.owner_view&&counts ? <>
          <View style={[styles.metrics,{borderBottomColor:c.line}]}>
            {metricKeys.map(key=><View key={key} style={styles.metric}>
              <Text style={[styles.value,{ color:c.ink }]}>{counts[key].toLocaleString(locale)}</Text>
              <Text style={[styles.subtle,{ color:c.muted }]}>{t(metricLabels[key])}</Text>
            </View>)}
          </View>
          {data.audience?<AudienceSummary audience={data.audience} c={c} locale={locale} t={t} start={start}/>:null}
          <WorkChart key={requestKey} days={data.days} works={data.works} audience={data.audience} c={c}
            locale={locale} t={t} range={periodSupported?range:undefined} metrics={metrics} setMetrics={setMetrics}/>
          {selected ? <ContentDiscussion kind="work" id={selected} c={c} onOpenPerson={setPerson}/> :
            <View style={styles.workRows}>
              <Text style={[styles.heading,{ color:c.ink }]}>{t('Activity by work')}</Text>
              {data.works.length ? data.works.map(work=>{
                const image=work.media_path?thumbnails.get(work.media_path):undefined;
                const day=work.created_at?.slice(0,10);
                const date=day&&isAnalyticsDay(day)?displayDate(day,locale,true):undefined;
                const interactions=metricKeys.reduce((total,key)=>total+work[key],0).toLocaleString(locale);
                const totalText=t('{count} interactions').replace('{count}',interactions);
                return <Pressable key={work.id} accessibilityRole="button" onPress={()=>setSelected(work.id)}
                  accessibilityLabel={[work.caption||t('Work'),date,totalText].filter(Boolean).join(' · ')}
                  style={({pressed})=>[styles.item,{borderTopColor:c.line,backgroundColor:pressed?c.raised:undefined}]}>
                  <View style={[styles.thumbnail,{backgroundColor:c.raised}]}>
                    <Glyph name={work.media_path?'camera':'list'} color={c.muted} size={18}/>
                    {image?<Image source={{uri:image}} resizeMode="cover" style={[StyleSheet.absoluteFill,styles.thumbnail]}/>:null}
                  </View>
                  {date?<Text style={[styles.subtle,{color:c.ink,flex:1}]}>{date}</Text>:<View style={{flex:1}}/>}
                  <Text style={[styles.subtle,{color:c.muted}]}>{totalText}</Text>
                </Pressable>;
              }) : <Text style={[styles.subtle,{ color:c.muted }]}>{t('Nothing here yet')}</Text>}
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
  periodLabel:{fontSize:13,fontWeight:'400'},
  customRange:{gap:10,paddingTop:8},
  chartSection:{gap:12},
  audience:{gap:8},
  workRows:{gap:8},
  preview:{gap:10},
  actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6},
  dateFields:{flexDirection:'row',gap:8},
  dateField:{flex:1,gap:4},
  dateInput:{minHeight:44,borderRadius:10,borderWidth:StyleSheet.hairlineWidth,paddingHorizontal:10,justifyContent:'center'},
  apply:{borderRadius:18,minHeight:44,justifyContent:'center',paddingHorizontal:14},
  metric:{flex:1,minWidth:0,gap:4},
  value:{fontSize:24,fontWeight:'400',fontVariant:['tabular-nums']},
  subtle:{fontSize:12},
  heading:{fontSize:16,fontWeight:'400'},
  chartHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  legend:{flexDirection:'row',flexWrap:'wrap',gap:6},
  chartPreset:{minHeight:38,justifyContent:'center',paddingHorizontal:12,borderRadius:8},
  legendButton:{flexDirection:'row',alignItems:'center',gap:6,minHeight:36,paddingHorizontal:8,
    borderRadius:8,borderWidth:StyleSheet.hairlineWidth},
  legendDot:{width:8,height:8,borderRadius:4,borderWidth:1},
  graphRow:{flexDirection:'row',gap:6},
  axis:{width:34},
  axisLabel:{position:'absolute',right:0,fontSize:10,fontVariant:['tabular-nums']},
  axisDates:{marginLeft:40},
  chart:{flex:1,height:graphHeight,flexDirection:'row'},
  chartSlot:{flex:1,height:'100%'},
  item:{flexDirection:'row',alignItems:'center',gap:10,minHeight:62,paddingVertical:6,borderTopWidth:StyleSheet.hairlineWidth},
  thumbnail:{width:48,height:48,borderRadius:6,overflow:'hidden',alignItems:'center',justifyContent:'center'},
  picture:{aspectRatio:4/3,overflow:'hidden',borderRadius:9},
});
