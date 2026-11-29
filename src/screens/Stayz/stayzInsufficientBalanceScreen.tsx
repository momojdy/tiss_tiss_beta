import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzButton } from './stayzButton';
import { StayzScreen } from './stayzScreen';
import { StayzStateView } from './stayzStates';
import { RootProps, RootStackParamList } from './stayzNavigationTypes';
import { useStayzHost } from './stayzHostContext';
import { useStayzSettings } from './stayzSettingsContext';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const StayzInsufficientBalanceScreen = ({ route }: RootProps<'Insufficient'>) => {
  const nav = useNavigation<Nav>();
  const host = useStayzHost();
  const { money } = useStayzSettings();
  return (
    <StayzScreen title="Payment" titleKey="stayz.InsufficientBalance.title.7048f38b33f1">
      <StayzStateView icon="wallet-outline" title="Not enough balance" body={`Your Wallet needs ${money(route.params.needed)} more to pay for this stay. Top up your Wallet to continue.`} titleKey="stayz.InsufficientBalance.title.79f2aac512bf" />
      <View style={{ gap: 10 }}>
        <StayzButton title="Top up Wallet" onPress={host.onOpenWallet} cmsKey="stayz.InsufficientBalance.title.0baea7ea2a2d" />
        <StayzButton title="Back to checkout" kind="secondary" onPress={() => nav.goBack()} cmsKey="stayz.InsufficientBalance.title.a3a8adc7db9f" />
      </View>
    </StayzScreen>
  );
};
