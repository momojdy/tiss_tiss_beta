import React from 'react';
import { StyleSheet, View } from 'react-native';
import { StayzTxt } from './stayzTxt';

export const StayzSection = ({ title, titleKey, children, action }: { title: string; titleKey?: string; children: React.ReactNode; action?: React.ReactNode }) => (
  <View style={styles.section}>
    <View style={styles.heading}>
      <StayzTxt cmsKey={titleKey} v="h2">{title}</StayzTxt>
      {action}
    </View>
    {children}
  </View>
);

const styles = StyleSheet.create({
  section: { gap: 12 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 28 },
});
