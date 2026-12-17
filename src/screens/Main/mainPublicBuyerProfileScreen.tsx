import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, View } from 'react-native';
import { useWantissLanguage } from '../../lib/wantissLanguage';
import { useMainAppearance } from '../../shared/appearance/useAppearance';
import MessagesScreen from './mainMessagesScreen';
import { Empty, Header, palette } from './profilePreview/profilePrimitives';

export default function PublicBuyerProfileScreen({ profile, onBack, onPrivacyPress }: {
  profile: { owner_user_id?: string };
  onBack: () => void;
  onPrivacyPress?: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.mainpublicbuyerprofilescreen");

  const { t } = useWantissLanguage();
  const { dark } = useMainAppearance();
  const c = palette(dark);
  const profileBack = useRef<(() => boolean) | null>(null);
  const registerBack = useCallback((handler: () => boolean) => {
    profileBack.current = handler;
    return () => { if (profileBack.current === handler) profileBack.current = null; };
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!profileBack.current?.()) onBack();
      return true;
    });
    return () => subscription.remove();
  }, [onBack]);

  const person = profile.owner_user_id;
  if (!person) return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header title={accountCopy("copy_d696a35bdd18", t('Profile'))} back={onBack} c={c} />
    <Empty text={accountCopy("copy_57fec0f928a7", t('This profile is unavailable.'))} c={c} />
  </View>;

  return <MessagesScreen key={person} connectionProfileId={person} onBack={onBack}
    registerConnectionBack={registerBack} onOpenProfilePrivacy={onPrivacyPress} />;
}
