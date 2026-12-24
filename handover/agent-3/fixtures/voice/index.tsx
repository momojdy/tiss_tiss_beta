import React, { useState } from 'react';
import { registerRootComponent } from 'expo';
import { Pressable, Text, View } from 'react-native';
import { VoiceMessage, VoiceRecorder } from './src/shared/messaging/VoiceNote';
import { VOICE_PREFIX } from './src/shared/messaging/voiceNotes';

const conversationId = '10000000-0000-4000-8000-000000000001';
const senderId = '10000000-0000-4000-8000-000000000002';
const messageId = '10000000-0000-4000-8000-000000000003';
const body = VOICE_PREFIX + JSON.stringify({
  path: conversationId + '/' + senderId + '/' + messageId + '.webm',
  duration_ms: 1500,
  mime: 'audio/webm',
});
const dark = new URLSearchParams(window.location.search).has('dark');
const tone = dark
  ? { ink: '#f4edf0', muted: '#bfadb6', surface: '#211c24', accent: '#d4adf1' }
  : { ink: '#261d2b', muted: '#64596a', surface: '#faf5fa', accent: '#8647a5' };

function Fixture() {
  const [open, setOpen] = useState(false);
  const [attempts, setAttempts] = useState(0);
  return <View style={{ flex: 1, backgroundColor: tone.surface, padding: 16, gap: 16 }}>
    <VoiceMessage {...{ body, conversationId, senderId, messageId, tone }} />
    <Pressable accessibilityRole="button" onPress={() => setOpen(true)}>
      <Text style={{ color: tone.ink }}>Open recorder</Text>
    </Pressable>
    {open ? <VoiceRecorder tone={tone} onClose={() => setOpen(false)} onSend={async () => {
      setAttempts(attempts + 1);
      return attempts > 0;
    }} /> : null}
    <Text testID="attempts" style={{ color: tone.ink }}>{attempts}</Text>
  </View>;
}
registerRootComponent(Fixture);
