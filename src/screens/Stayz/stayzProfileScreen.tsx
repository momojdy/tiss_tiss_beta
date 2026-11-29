import React from 'react';
import { Switch } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzCard } from './stayzCard';
import { StayzRow } from './stayzRow';
import { StayzScreen } from './stayzScreen';
import { StayzSection } from './stayzSection';
import { RootStackParamList } from './stayzNavigationTypes';
import { useStayzHost } from './stayzHostContext';
import { useStayzSettings } from './stayzSettingsContext';
import { useStayzTheme } from './stayzThemeContext';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const StayzProfileScreen = () => {
  const nav = useNavigation<Nav>();
  const { colors } = useStayzTheme();
  const host = useStayzHost();
  const { currency, dark, setDark } = useStayzSettings();
  return (
    <StayzScreen title="Profile" titleKey="stayz.Profile.title.d696a35bdd18">
      <StayzSection title="Preferences" titleKey="stayz.Profile.title.66962f72a088">
        <StayzCard>
          <StayzRow icon="cash-outline" label="Currency" value={currency} onPress={() => nav.navigate('Currency')} labelKey="stayz.Profile.label.3ac1a9ec4fa7" />
          <StayzRow icon="moon-outline" label="Dark mode" chevron={false} right={<Switch value={dark} onValueChange={setDark} trackColor={{ true: colors.brand, false: colors.line }} />} labelKey="stayz.Profile.label.9b7878aef90b" />
          <StayzRow icon="notifications-outline" label="Stay notifications" onPress={() => nav.navigate('Notifications')} labelKey="stayz.Profile.label.fdf4e5b9d64f" />
        </StayzCard>
      </StayzSection>
      <StayzSection title="Payments" titleKey="stayz.Profile.title.632e1c583941">
        <StayzCard>
          <StayzRow icon="wallet-outline" label="Wallet" onPress={host.onOpenWallet} labelKey="stayz.Profile.label.d1c9a01d57e9" />
          <StayzRow icon="card-outline" label="Payment methods" onPress={() => nav.navigate('PaymentMethods')} labelKey="stayz.Profile.label.16d26116c2f4" />
        </StayzCard>
      </StayzSection>
      <StayzSection title="More" titleKey="stayz.Profile.title.d47d7cb0e4f8">
        <StayzCard>
          <StayzRow icon="help-circle-outline" label="Help" onPress={() => nav.navigate('Help')} labelKey="stayz.Profile.label.b79cac926e0b" />
          <StayzRow icon="business-outline" label="List your property" onPress={host.onListProperty} labelKey="stayz.Profile.label.e3f2c60cdf18" />
          <StayzRow icon="arrow-back-circle-outline" label="Back to Wantiss" onPress={host.onExitToWantiss} labelKey="stayz.Profile.label.54651b395cf6" />
        </StayzCard>
      </StayzSection>
    </StayzScreen>
  );
};
