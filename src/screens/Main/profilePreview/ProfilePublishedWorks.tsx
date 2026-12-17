import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { useEffect, useMemo, useState } from 'react';
import { Alert, AppState, Text, View } from 'react-native';
import { readPublishedWorkImage, readPublishedWorks } from '../../../lib/profileActivityBackend';
import { selectedWorkReaction, type ProfileWork, type ProfileActivityKind } from '../../../lib/profileActivityStore';
import type { WorkReaction } from '../../../shared/member/work-reactions';
import { useProfileActivity } from '../../../lib/useProfileActivity';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { ProfileWorksGallery, profileWorksPreviewLimit, type GalleryWork } from './ProfileWorksGallery';
import { useCreatorWorkTitle } from './use-creator-work-title';
import { palette, Pill } from './profilePrimitives';

export function ProfilePublishedWorks({ person, viewer, nickname, dark }: { person: string; viewer: string; nickname?: string; dark?: boolean }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.profilepublishedworks");

  const appearance = useMainAppearance();
  const c = palette(dark ?? appearance.dark);
  const { t, locale } = useWantissLanguage();
  const title = useCreatorWorkTitle(locale, nickname);
  const activity = useProfileActivity(viewer);
  const [result, setResult] = useState<{ person: string; viewer: string; works: ProfileWork[] | null }>();
  const [attempt, retry] = useState(0);
  const current = result?.person === person && result.viewer === viewer ? result : undefined;
  const works = current?.works;
  const gallery = useMemo<GalleryWork[]>(() => (works ?? []).map(work => ({
    id: work.id,
    caption: work.caption ?? '',
    image: work.image_url ? { uri: work.image_url } : undefined,
    mediaPath: work.media_path,
    signature: work.creator_signature,
    signatureColor: work.creator_signature_color,
    automaticSignature: work.creator_signature_choice === 'auto',
    privateWork: work.private_work,
  })), [works]);

  useEffect(() => {
    let valid = true;
    let revision = 0;
    const refresh = () => {
      const request = ++revision;
      void readPublishedWorks(person, profileWorksPreviewLimit).then(items => {
        if (valid && revision === request) setResult({ person, viewer, works: items });
      }).catch(() => {
        if (valid && revision === request) setResult({ person, viewer, works: null });
      });
    };
    refresh();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { valid = false; subscription.remove(); };
  }, [person, viewer, attempt]);

  function change(id: string, kind: ProfileActivityKind, selected: boolean) {
    void activity.toggleWork(kind, id, selected).then(ok => {
      if (!ok) Alert.alert(accountCopy("copy_ed0dc9206bc7", t('Could not update profile activity.')));
    });
  }

  function react(id: string, reaction: WorkReaction | null) {
    void activity.reactToWork(id, reaction).then(ok => {
      if (!ok) Alert.alert(accountCopy("copy_ed0dc9206bc7", t('Could not update profile activity.')));
    });
  }

  if (current?.works === null) return <View style={{alignItems:'flex-start',gap:8}}>
    <Text accessibilityLiveRegion="polite" style={{color:c.muted}}>{accountCopy("copy_9c7619b8f372", t('Could not load works.'))}</Text>
    <Pill c={c} label={accountCopy("copy_d8b8392e2c54", t('Try again'))} onPress={()=>retry(value=>value+1)} />
  </View>;
  if (!gallery.length) return null;
  return <ProfileWorksGallery works={gallery} c={c} t={t} loadPhoto={readPublishedWorkImage} commentsEnabled
    title={title} trackViews={person !== viewer}
    activity={activity.backend === 'server' ? {
      selected: (id, kind) => activity.workSelections.some(item => item.id === id && item.kind === kind),
      toggle: change,
      reaction: id => selectedWorkReaction(activity.workSelections, id),
      react,
    } : undefined} />;
}
