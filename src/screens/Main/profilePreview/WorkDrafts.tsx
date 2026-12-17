import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteProfileWorkDraft, listProfileWorkDrafts, type WorkDraft } from '../../../lib/profileActivityBackend';
import { useManagedAccountCopy } from '../../../lib/useManagedAccountCopy';
import { supabase } from '../../../lib/supabase';
import { Header, Pill, type Palette } from './profilePrimitives';

type Props = {
  owner: string; active: boolean; c: Palette; t: (text: string) => string;
  back: () => void; create: () => void; open: (draft: WorkDraft) => void;
};

export function WorkDrafts(props: Props) {
  return <OwnerDrafts key={props.owner} {...props} />;
}

function OwnerDrafts({owner, active, c, t, back, create, open}: Props) {
  const copy = useManagedAccountCopy('dictionary.account.social.workdrafts');
  const {bottom} = useSafeAreaInsets();
  const [snapshot, setSnapshot] = useState<{revision: number; rows?: WorkDraft[]}>();
  const [busy, setBusy] = useState(false);
  const [deleteFailure, setDeleteFailure] = useState<number>();
  const [revision, setRevision] = useState(0);
  const scope = useRef<{active: boolean; revision: number} | null>(null);
  const deleting = useRef(false);
  const awaitingRead = useRef<number | undefined>(undefined);
  const mounted = useRef(false);
  if (!scope.current || scope.current.active !== active || scope.current.revision !== revision) {
    scope.current = {active, revision};
  }
  const requestScope = scope.current;

  const isCurrent = () => mounted.current && active && scope.current === requestScope;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    if (!active) {
      setSnapshot(undefined);
      return;
    }
    const controller = new AbortController();
    void listProfileWorkDrafts(controller.signal, owner).then(rows => {
      if (!controller.signal.aborted) {
        awaitingRead.current = undefined;
        setDeleteFailure(undefined);
        setSnapshot({revision, rows});
      }
    }).catch(() => {
      if (!controller.signal.aborted) setSnapshot({revision});
    });
    return () => controller.abort();
  }, [owner, active, revision]);

  const current = active && snapshot?.revision === revision ? snapshot : undefined;
  const drafts = current?.rows;
  const unconfirmed = active && deleteFailure === revision;
  const error = unconfirmed ? copy('copy_be54b4b25c7a', 'Could not delete this draft.')
    : current && !drafts ? copy('copy_b5c22502f698', 'Could not load Work drafts.') : '';
  const canUseDrafts = () => isCurrent() && !!drafts && !deleting.current && awaitingRead.current !== revision;
  const refresh = () => {
    if (!isCurrent()) return;
    scope.current = null;
    setDeleteFailure(undefined);
    setRevision(value => value + 1);
  };

  function confirmDelete(draft: WorkDraft) {
    if (!canUseDrafts()) return;
    const title = copy('copy_ff281d5f05b3', 'Delete this draft?');
    const remove = async () => {
      if (!canUseDrafts()) return;
      deleting.current = true;
      setBusy(true);
      try {
        const {data, error} = await supabase.auth.getUser();
        if (!isCurrent()) return;
        if (error || data.user?.id !== owner) throw new Error('Session unavailable.');
        await deleteProfileWorkDraft(owner, draft);
        refresh();
      } catch {
        if (isCurrent()) {
          awaitingRead.current = revision;
          setDeleteFailure(revision);
        }
      } finally {
        deleting.current = false;
        if (mounted.current) setBusy(false);
      }
    };
    if (typeof window !== 'undefined' && typeof window.confirm === 'function') {
      if (window.confirm(title)) void remove();
      return;
    }
    Alert.alert(title, undefined, [
      {text: copy('copy_19766ed6ccb2', 'Cancel'), style: 'cancel'},
      {text: copy('copy_e2d0a54968ea', 'Delete'), style:'destructive', onPress: () => void remove()},
    ]);
  }

  return <View style={{flex:1,backgroundColor:c.bg}}>
    <Header title={copy('copy_f592e6a4db3c', 'Drafts')} c={c} back={back}/>
    <ScrollView contentContainerStyle={[styles.page,{paddingBottom:bottom+16}]}>
      {error?<View style={styles.toolbar}>
        <Text accessibilityRole="alert" style={{color:c.ink,flex:1}}>{error}</Text>
        <Pill c={c} label={copy('copy_d8b8392e2c54', 'Try again')} onPress={refresh}/>
      </View>:null}
      {active&&!current&&!error?<ActivityIndicator color={c.accent}/>:null}
      {drafts?<View style={styles.toolbar}>
        <Text style={{color:c.muted}}>{t('{count} of 5 drafts').replace('{count}',String(drafts.length))}</Text>
        {drafts.length<5&&!busy&&!unconfirmed?<Pill c={c} label={copy('copy_04cf56a00915', 'Create a work')} onPress={() => {
          if (canUseDrafts()) create();
        }}/>:null}
      </View>:null}
      {drafts?.map(draft=><View key={draft.id} style={[styles.row,{borderBottomColor:c.line}]}>
        <Pressable accessibilityRole="button" disabled={busy||unconfirmed} style={styles.draft} onPress={() => {
          if (canUseDrafts()) open(draft);
        }}>
          {draft.image_url?<Image source={{uri:draft.image_url}} style={styles.image}/>:null}
          <Text numberOfLines={2} style={{flex:1,color:c.ink}}>{draft.caption||copy('copy_606209b8c3b4', 'Untitled work')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy||unconfirmed} onPress={()=>confirmDelete(draft)}>
          <Text style={{color:c.accent}}>{copy('copy_46495379257b', 'Delete draft')}</Text>
        </Pressable>
      </View>)}
      {drafts?.length===0?<Text style={{color:c.muted}}>{copy('copy_e908c794ff0d', 'No saved drafts')}</Text>:null}
      {drafts?.length===5?<Text style={{color:c.muted}}>{copy('copy_beb1197540f5', 'Delete a draft to save another Work.')}</Text>:null}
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
