import { useEffect, useState } from 'react';
import { Alert, AppState, Image, StyleSheet, Text, View } from 'react-native';
import { readPublishedWorks } from '../../../lib/profileActivityBackend';
import type { ProfileWork, WorkActivityKind } from '../../../lib/profileActivityStore';
import { useProfileActivity } from '../../../lib/useProfileActivity';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { palette, Pill } from './profilePrimitives';

const actions = [
  { kind: 'liked', add: 'Like', remove: 'Unlike publication' },
  { kind: 'collected', add: 'Collect', remove: 'Remove from collection' },
  { kind: 'reacted', add: 'React', remove: 'Remove reaction' },
] as const;

export function ProfilePublishedWorks({ person, viewer, dark }: { person: string; viewer: string; dark?: boolean }) {
  const appearance = useMainAppearance();
  const c = palette(dark ?? appearance.dark);
  const { t } = useWantissLanguage();
  const activity = useProfileActivity(viewer);
  const [result, setResult] = useState<{ person: string; works: ProfileWork[] }>();
  const works = result?.person === person ? result.works : undefined;

  useEffect(() => {
    let valid = true;
    let revision = 0;
    const refresh = () => {
      const request = ++revision;
      void readPublishedWorks(person).then(items => {
        if (valid && revision === request) setResult({ person, works: items ?? [] });
      }).catch(() => {
        if (valid && revision === request) setResult(undefined);
      });
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { valid = false; subscription.remove(); };
  }, [person, viewer]);

  function change(kind: WorkActivityKind, id: string, selected: boolean) {
    void activity.toggleWork(kind, id, selected).then(ok => {
      if (!ok) Alert.alert(t('Could not update profile activity.'));
    });
  }

  if (!works?.length) return null;
  return <View style={styles.section} testID="profile-published-works">
    <Text style={[styles.heading, { color: c.ink }]}>{t('Works')}</Text>
    {works.map(work => <View key={work.id} style={[styles.work, { borderColor: c.line }]}>
      {work.image_url ? <View style={styles.photo}>
        <Image source={{ uri: work.image_url }} style={[StyleSheet.absoluteFill, styles.image]} />
        <CreatorSignature path={work.creator_signature} color={work.creator_signature_color} opacity={workSignatureOpacity} />
      </View> : null}
      {work.caption ? <Text style={{ color: c.ink }}>{work.caption}</Text> : null}
      {!work.media_path ? <CreatorSignature path={work.creator_signature} color={work.creator_signature_choice === 'auto' ? c.ink : work.creator_signature_color ?? c.ink} opacity={workSignatureOpacity} inline /> : null}
      {work.private_work ? <Text style={{ color: c.muted }}>{t('Private work')}</Text> : null}
      {activity.backend === 'server' ? <View style={styles.actions}>
        {actions.map(({ kind, add, remove }) => {
          const selected = activity.workSelections.some(item => item.kind === kind && item.id === work.id);
          return <Pill key={kind} c={c} label={t(selected ? remove : add)} selected={selected}
            onPress={() => change(kind, work.id, !selected)} />;
        })}
      </View> : null}
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 12 },
  heading: { fontSize: 17, fontWeight: '500' },
  work: { gap: 9, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  photo: { width: '100%', aspectRatio: 4 / 3, overflow: 'hidden', borderRadius: 8 },
  image: { width: '100%', height: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
});
