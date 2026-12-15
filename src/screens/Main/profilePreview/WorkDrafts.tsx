import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteProfileWorkDraft, listProfileWorkDrafts, type WorkDraft } from '../../../lib/profileActivityBackend';
import { Header, Pill, type Palette } from './profilePrimitives';

export function WorkDrafts({ owner, active, c, t, back, create, open }: {
  owner: string; active: boolean; c: Palette; t: (text: string) => string;
  back: () => void; create: () => void; open: (draft: WorkDraft) => void;
}) {
  const { bottom }=useSafeAreaInsets();
  const [drafts,setDrafts]=useState<WorkDraft[]>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  const deleting=useRef(false);
  useEffect(()=>{
    if(!active)return;
    const controller=new AbortController();
    void listProfileWorkDrafts(controller.signal).then(rows=>{
      if(!controller.signal.aborted){setDrafts(rows);setError('');}
    }).catch(()=>{if(!controller.signal.aborted)setError('Could not load Work drafts.');});
    return()=>controller.abort();
  },[owner,active,revision]);

  function confirmDelete(draft:WorkDraft) {
    Alert.alert(t('Delete this draft?'),undefined,[
      {text:t('Cancel'),style:'cancel'},
      {text:t('Delete'),style:'destructive',onPress:()=>void (async()=>{
        if(deleting.current)return;
        deleting.current=true;setBusy(true);setError('');
        try{
          await deleteProfileWorkDraft(owner,draft);
          setDrafts(previous=>previous?.filter(item=>item.id!==draft.id));
          setRevision(value=>value+1);
        }catch{setError('Could not delete this draft.');}
        finally{deleting.current=false;setBusy(false);}
      })()},
    ]);
  }

  return <View style={{flex:1,backgroundColor:c.bg}}>
    <Header title={t('Drafts')} c={c} back={back}/>
    <ScrollView contentContainerStyle={[styles.page,{paddingBottom:bottom+16}]}>
      {error?<View style={styles.toolbar}>
        <Text accessibilityRole="alert" style={{color:c.ink,flex:1}}>{t(error)}</Text>
        <Pill c={c} label={t('Try again')} onPress={()=>setRevision(value=>value+1)}/>
      </View>:null}
      {!drafts&&!error?<ActivityIndicator color={c.accent}/>:null}
      {drafts?<View style={styles.toolbar}>
        <Text style={{color:c.muted}}>{t('{count} of 5 drafts').replace('{count}',String(drafts.length))}</Text>
        {drafts.length<5?<Pill c={c} label={t('Create a work')} onPress={create}/>:null}
      </View>:null}
      {drafts?.map(draft=><View key={draft.id} style={[styles.row,{borderBottomColor:c.line}]}>
        <Pressable accessibilityRole="button" disabled={busy} style={styles.draft} onPress={()=>open(draft)}>
          {draft.image_url?<Image source={{uri:draft.image_url}} style={styles.image}/>:null}
          <Text numberOfLines={2} style={{flex:1,color:c.ink}}>{draft.caption||t('Untitled work')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={()=>confirmDelete(draft)}>
          <Text style={{color:c.accent}}>{t('Delete draft')}</Text>
        </Pressable>
      </View>)}
      {drafts?.length===0?<Text style={{color:c.muted}}>{t('No saved drafts')}</Text>:null}
      {drafts?.length===5?<Text style={{color:c.muted}}>{t('Delete a draft to save another Work.')}</Text>:null}
    </ScrollView>
  </View>;
}

const styles=StyleSheet.create({
  page:{padding:16,gap:12},
  toolbar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10},
  row:{flexDirection:'row',alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,gap:12,paddingVertical:9},
  draft:{flex:1,flexDirection:'row',alignItems:'center',minHeight:48,gap:10},
  image:{width:48,height:48,borderRadius:6},
});
