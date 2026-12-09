import React, { useState } from 'react';
import { registerRootComponent } from 'expo';
import { Pressable, Text, View } from 'react-native';
import { StayzApp } from '../../src/screens/Stayz/stayzApp';
import type { StayzApi } from '../../src/screens/Stayz/stayzApi';
import { demoApi } from '../../src/screens/Stayz/stayzDemoApi';
import type { Booking } from '../../src/screens/Stayz/stayzTypes';

const booking: Booking = {
  id: 'wp02-stayz-read-only-booking',
  listingId: 'l-marina',
  title: 'Synthetic Marina stay',
  city: 'Cap-Haïtien',
  mode: 'overnight',
  start: '2099-01-13T15:00:00.000Z',
  end: '2099-01-14T11:00:00.000Z',
  status: 'Upcoming',
  cxAllowed: false,
  cxFree: 0,
  cxLate: 0,
  guests: 2,
  roomName: 'Fixture room',
  total: 85,
  paymentLabel: 'Fixture wallet',
};
const fixtureApi: StayzApi = {
  ...demoApi,
  listBookings: async () => [booking],
  getBooking: async id => {
    if (id !== booking.id) throw new Error('Booking not found');
    return booking;
  },
  getReviews: async id => id === booking.listingId
    ? [{ id: 'wp02-stayz-review', author: 'Synthetic reviewer', rating: 5, text: 'Quiet room near the waterfront.', createdAt: '2026-12-05' }]
    : [],
};

function StayzRouteFixture() {
  const [open, setOpen] = useState(false);
  return open ? <StayzApp api={fixtureApi} onExitToWantiss={() => setOpen(false)} /> : (
    <View style={{ flex: 1, padding: 24 }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)}><Text>Open Stayz fixture</Text></Pressable>
    </View>
  );
}
registerRootComponent(StayzRouteFixture);
