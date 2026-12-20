import React, { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as Updates from 'expo-updates';
import { useAccountText } from '../../lib/useManagedAccountCopy';
import { supabase } from '../../lib/supabase';

const channelId = 'wantiss-inbox';
async function deviceToken() {
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) throw Error();
  await Notifications.setNotificationChannelAsync(channelId, {
    name: 'Wantiss inbox', importance: Notifications.AndroidImportance.HIGH, sound: 'default',
  });
  const permission = await Notifications.getPermissionsAsync();
  const channel = await Notifications.getNotificationChannelAsync(channelId);
  if (!permission.granted || !channel || channel.importance === Notifications.AndroidImportance.NONE) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const token = await Promise.race([
      Notifications.getExpoPushTokenAsync({ projectId }),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error()), 15000); }),
    ]);
    return token.data;
  } finally { clearTimeout(timer); }
}

async function pushRequest(path: 'send' | 'getReceipts', body: object) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: controller.signal,
    });
    if (!response.ok) throw Error();
    return (await response.json()).data;
  } finally { clearTimeout(timer); }
}

export function PreviewPhoneAlerts({userId, color}: {userId:string|null, color:string}) {
  const tx = useAccountText();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [enabled,setEnabled] = useState<boolean|null>(null);
  const [code,setCode] = useState<string|null>(null);
  const preview = Platform.OS === 'android' && Updates.channel === 'preview';
  React.useEffect(() => {
    if (!userId || !preview) return;
    let current = true;
    setEnabled(null);
    void supabase.rpc('preview_inbox_phone',{p_action:'status'}).then(({data,error})=>{
      if (current && !error && typeof data === 'boolean') setEnabled(data);
    });
    return () => { current = false; };
  },[userId,preview]);
  if (!userId || !preview) return null;

  async function toggle() {
    if (enabled === null || busy) return;
    setBusy(true);
    try {
      const confirming = code !== null;
      const token = confirming ? code.trim().toUpperCase() : enabled ? null : await deviceToken();
      if (!enabled && !token) return setStatus('Allow device notifications in Android settings first.');
      if ((await supabase.auth.getSession()).data.session?.user.id !== userId) throw Error();
      const {data,error} = await supabase.rpc('preview_inbox_phone',{
        p_action:confirming ? 'confirm' : enabled ? 'disable' : 'enable', p_token:token,
      });
      if (error || typeof data !== 'boolean') throw Error();
      if (!confirming && !enabled) {
        setCode('');
        return setStatus('Enter the six characters from your Android notification within five minutes. You can request another code after one minute.');
      }
      setCode(null);
      if (confirming && !data) return setStatus('Code not accepted. Request another code after one minute.');
      setEnabled(data);
      setStatus(data ? 'Message and inbox alerts enabled on this phone.' : 'Alerts disabled on this phone.');
    } catch { setStatus('Could not confirm your alert settings. Reopen this screen to check.'); }
    finally { setBusy(false); }
  }

  async function test() {
    setBusy(true);
    setStatus('Connecting to Expo…');
    try {
      const token = await deviceToken();
      if (!token) return setStatus('Allow device notifications and the Wantiss inbox channel in Android settings first.');
      if ((await supabase.auth.getSession()).data.session?.user.id !== userId) throw Error();
      const result = await pushRequest('send', [{
        to: token, channelId, priority: 'high', sound: 'default', title: 'Wantiss',
        body: tx('Test received. Push notifications work on this phone.'),
      }]);
      const ticket = result?.[0];
      if (ticket?.status !== 'ok' || !ticket.id) return setStatus('Expo declined the test. Check push registration.');
      setStatus('Expo accepted the test. Check your notification tray.');
      for (const delay of [3000, 7000, 15000]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        const receipts = await pushRequest('getReceipts', { ids: [ticket.id] }).catch(() => null);
        const receipt = receipts?.[ticket.id];
        if (!receipt) continue;
        if (receipt.status === 'ok') return setStatus('Firebase accepted the test. Check your notification tray.');
        return setStatus(receipt.details?.error === 'InvalidCredentials'
          ? 'Check the Firebase push credentials in Expo.'
          : 'Android push delivery failed. Check device registration.');
      }
    } catch { setStatus('Could not confirm the push test. Check your connection and Expo push setup.'); }
    finally { setBusy(false); }
  }

  return <View style={{marginVertical:12}}>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void test()}
      style={{padding:14, borderRadius:12, backgroundColor:'#FCE4F1', opacity:busy ? 0.65 : 1}}>
      <Text style={{color:'#1E1B3A',fontWeight:'600',textAlign:'center'}}>{tx(busy ? 'Checking…' : 'Send test to this phone')}</Text>
    </Pressable>
    {enabled !== null &&
      (code !== null ? <View style={{marginTop:12}}>
        <TextInput accessibilityLabel={tx('Confirmation code')} autoCapitalize="characters" autoCorrect={false}
          value={code} onChangeText={setCode} maxLength={6} style={{color,borderBottomColor:color,borderBottomWidth:1,padding:10}} />
        <Pressable accessibilityRole="button" disabled={busy || code.length!==6} onPress={()=>void toggle()} style={{paddingVertical:12}}>
          <Text style={{color,fontWeight:'600'}}>{tx('Confirm alerts')}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setCode(null);setStatus('');}} style={{paddingVertical:10}}>
          <Text style={{color}}>{tx('Cancel')}</Text>
        </Pressable>
      </View> : <Pressable accessibilityRole="switch" accessibilityState={{checked:enabled,disabled:busy}}
        disabled={busy} onPress={()=>void toggle()} style={{paddingVertical:14}}>
        <Text style={{color,fontWeight:'600'}}>{tx(enabled ? 'Turn off message and inbox alerts' : 'Turn on message and inbox alerts')}</Text>
        <Text style={{color}}>{tx('Generic alerts on this phone until sign-out. Message contents stay private.')}</Text>
      </Pressable>)}
    {!!status && <Text accessibilityLiveRegion="polite" style={{color,marginTop:8}}>{tx(status)}</Text>}
  </View>;
}
