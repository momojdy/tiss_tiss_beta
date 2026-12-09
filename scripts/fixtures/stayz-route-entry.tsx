import React, { useState } from 'react';
import { registerRootComponent } from 'expo';
import { Pressable, Text, View } from 'react-native';
import { StayzApp } from '../../src/screens/Stayz/stayzApp';
import { demoApi } from '../../src/screens/Stayz/stayzDemoApi';

function StayzRouteFixture() {
  const [open, setOpen] = useState(false);
  return open ? <StayzApp api={demoApi} onExitToWantiss={() => setOpen(false)} /> : (
    <View style={{ flex: 1, padding: 24 }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}><Text>Open Stayz fixture</Text></Pressable>
    </View>
  );
}
registerRootComponent(StayzRouteFixture);
