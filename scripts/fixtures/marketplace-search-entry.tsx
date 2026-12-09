import React from 'react';
import { registerRootComponent } from 'expo';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomePreviewJourney } from '../../src/screens/Main/home/discovery/HomePreviewJourney';
import { useHomeDesignPreview } from '../../src/screens/Main/home/discovery/useHomeDesignPreview';

function MarketplaceFixture() {
  const preview = useHomeDesignPreview('wp02-market-search', true);
  return <SafeAreaProvider><View style={{ flex: 1, padding: 24 }}>
    <Pressable accessibilityRole="button" onPress={() => preview.search()}><Text>Open general preview search</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={preview.openCart}><Text>Open preview cart</Text></Pressable>
    <HomePreviewJourney model={preview} />
  </View></SafeAreaProvider>;
}
registerRootComponent(MarketplaceFixture);
