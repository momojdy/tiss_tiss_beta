import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { readPublishedWorkImage } from '../../../lib/profileActivityBackend';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { ContentDiscussion, MemberProfileModal } from './ContentDiscussion';
import { readCreatorInsights, type CreatorInsights, type WorkMetrics } from './creator-insights';
import type { ConnectionPerson } from './connections';
import { Header, Pill, palette, type Palette } from './profilePrimitives';

const metricLabels = { likes: 'Likes', comments: 'Comments', reactions: 'Reactions', collections: 'Collections' } as const;
const metricKeys = Object.keys(metricLabels) as (keyof WorkMetrics)[];

function WorkChart({ days, c, locale, t }: {
  days: CreatorInsights['days']; c: Palette; locale: string; t: (source: string) => string;
}) {
  const [day, setDay] = useState<number>();
  const active = day == null ? undefined : days[day];
  const max = Math.max(1, ...days.map(item => item.total));
  const sum = days.reduce((total, item) => total + item.total, 0);
  const date = (value: string) => new Date(value + 'T12:00:00Z').toLocaleDateString(locale,{ month: 'short', day: 'numeric', timeZone: 'UTC' });
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
    <View style={styles.chartHeading}>
      <Text style={[styles.heading, { color: c.ink }]}>{t('Last 30 days')}</Text>
      <Text style={[styles.subtle, { color: c.muted }]}>{(active?.total ?? sum).toLocaleString(locale)} {t('interactions')}</Text>
    </View>
    <View style={[styles.chart, { borderBottomColor: c.line }]}>
      {[25,50,75].map(top => <View key={top} pointerEvents="none" style={[styles.gridline,{ top: `${top}%`, backgroundColor: c.line }]} />)}
      {days.map((item,i)=><Pressable key={item.day} accessibilityRole="button"
        accessibilityLabel={date(item.day)+' · '+item.total.toLocaleString(locale)} accessibilityState={{ selected: i === day }}
        onPress={()=>setDay(i === day ? undefined : i)} style={styles.barSlot}>
        <View style={[styles.bar, { backgroundColor: i===day?c.accent:c.pink, height: `${Math.max(2, item.total/max*100)}%` }]} />
      </Pressable>)}
    </View>
    <View style={styles.chartHeading}>
      <Text style={[styles.subtle,{ color:c.muted }]}>{days[0] ? date(days[0].day) : ''}</Text>
      {active ? <Text style={[styles.subtle,{ color:c.accent }]}>{date(active.day)}</Text> : null}
      <Text style={[styles.subtle,{ color:c.muted }]}>{days.at(-1) ? date(days[days.length-1].day) : ''}</Text>
    </View>
  </View>;
}

export function CreatorAnalytics({ c, back, initialWork }: { c: Palette; back: () => void; initialWork?: string }) {
  const { t, locale } = useWantissLanguage();
  const { bottom } = useSafeAreaInsets();
  const [selected, setSelected] = useState(initialWork);
  const [result, setResult] = useState<{ work?: string; data: CreatorInsights }>();
  const [photo, setPhoto] = useState<{ path: string; uri: string }>();
  const [failed, setFailed] = useState(false);
  const [revision, retry] = useState(0);
  const [person, setPerson] = useState<ConnectionPerson>();
  const data = result?.work === selected ? result?.data : undefined;
  const preview = data?.preview;

  useEffect(()=>{
    const controller = new AbortController();
    setFailed(false);
    void readCreatorInsights(selected,controller.signal).then(payload=>{
      if(!controller.signal.aborted)setResult({work:selected,data:payload});
    }).catch(()=>{
      if(!controller.signal.aborted)setFailed(true);
    });
    return()=>controller.abort();
  },[selected,revision]);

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
    <Header title={t(data?.owner_view===false?'Work':'Analytics')} c={c} back={selected&&!initialWork?()=>setSelected(undefined):back}/>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page,{ paddingBottom:bottom+20 }]}>
      {failed ? <View style={{ gap: 10, alignItems: 'flex-start' }}><Text style={{ color:c.ink }}>{t('Could not load this activity.')}</Text>
        <Pill c={c} label={t('Try again')} onPress={()=>retry(value=>value+1)}/></View>
      : !data ? <ActivityIndicator color={c.accent}/>
      : <>
        {preview ? <View style={[styles.card,{ backgroundColor:c.surface,borderColor:c.line }]}>
          {uri ? <View style={styles.picture}><Image source={{ uri }} style={[StyleSheet.absoluteFill,{width:'100%',height:'100%'}]} resizeMode="contain"/>
            <CreatorSignature path={preview.signature} opacity={workSignatureOpacity}/></View>:null}
          {preview.caption ? <Text style={{ color:c.ink }}>{preview.caption}</Text>:null}
        </View>:null}
        {data.owner_view&&counts ? <>
          <View style={styles.metrics}>
            {metricKeys.map(key=><View key={key} style={[styles.metric,{ backgroundColor:c.surface,borderColor:c.line }]}>
              <Text style={[styles.value,{ color:c.ink }]}>{counts[key].toLocaleString(locale)}</Text>
              <Text style={[styles.subtle,{ color:c.muted }]}>{t(metricLabels[key])}</Text>
            </View>)}
          </View>
          <WorkChart key={selected??'all'} days={data.days} c={c} locale={locale} t={t}/>
          {selected ? <ContentDiscussion kind="work" id={selected} c={c} onOpenPerson={setPerson}/> :
            <View style={[styles.card,{ backgroundColor:c.surface,borderColor:c.line }]}>
              <Text style={[styles.heading,{ color:c.ink }]}>{t('Activity by work')}</Text>
              {data.works.length ? data.works.map(work=><Pressable key={work.id} accessibilityRole="button" onPress={()=>setSelected(work.id)}
                style={[styles.item,{ borderTopColor:c.line }]}>
                <Text numberOfLines={1} style={[styles.itemTitle,{ color:c.ink }]}>{work.caption||t('Work')}</Text>
                <Text style={[styles.subtle,{ color:c.muted }]}>{metricKeys.reduce((total,key)=>total+work[key],0).toLocaleString(locale)}</Text>
              </Pressable>) : <Text style={[styles.subtle,{ color:c.muted }]}>{t('Nothing here yet')}</Text>}
            </View>}
        </> : selected ? <ContentDiscussion kind="work" id={selected} c={c} onOpenPerson={setPerson}/> : null}
      </>}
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
  page:{padding:16,gap:14},
  metrics:{flexDirection:'row',flexWrap:'wrap',gap:8},
  metric:{flexGrow:1,flexBasis:'44%',borderWidth:StyleSheet.hairlineWidth,borderRadius:14,padding:12,gap:3},
  value:{fontSize:24,fontWeight:'600',fontVariant:['tabular-nums']},
  subtle:{fontSize:12},
  heading:{fontSize:16,fontWeight:'600'},
  card:{padding:14,borderWidth:StyleSheet.hairlineWidth,borderRadius:16,gap:12},
  chartHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  chart:{height:116,flexDirection:'row',alignItems:'flex-end',borderBottomWidth:StyleSheet.hairlineWidth},
  gridline:{position:'absolute',left:0,right:0,height:StyleSheet.hairlineWidth},
  barSlot:{flex:1,height:'100%',justifyContent:'flex-end',paddingHorizontal:1},
  bar:{borderTopLeftRadius:2,borderTopRightRadius:2},
  item:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,borderTopWidth:StyleSheet.hairlineWidth},
  itemTitle:{flex:1,fontSize:14},
  picture:{aspectRatio:4/3,overflow:'hidden',borderRadius:9},
});
