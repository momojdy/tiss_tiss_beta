import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStayzTheme } from './stayzThemeContext';

export const StayzPaymentIcon = () => {
  const { colors } = useStayzTheme();
  return (
    <View style={[styles.box, { backgroundColor: colors.tealSoft }]}>
      <Ionicons name="wallet-outline" size={20} color={colors.teal} />
    </View>
  );
};

const styles = StyleSheet.create({
  box: { width: 44, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
