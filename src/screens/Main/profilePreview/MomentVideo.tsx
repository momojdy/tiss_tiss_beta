import {rememberCurrentVideoFootprint} from '../../../lib/searchFootprint';
import { createElement,useEffect } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { CreatorSignature } from '../../../shared/member/CreatorSignature';
import { Header, palette } from './profilePrimitives';

export function momentVideoDuration(ms: unknown) {
  return typeof ms === 'number' && Number.isFinite(ms) && ms > 0 && ms <= 45000 ? Math.ceil(ms) : null;
}

export function MomentVideoModal({ uri, caption, signature, close,momentId }: {
  uri: string; caption: string;momentId?:string; signature?: string | null; close: () => void;
}) {
  useEffect(()=>{if(momentId&&uri)void rememberCurrentVideoFootprint(momentId).catch(()=>{});},[momentId,uri]);
  const { dark } = useMainAppearance();
  const { t } = useWantissLanguage();
  const c = palette(dark);
  const playbackUrl = /^https?:\/\//i.test(uri) ? uri : '';
  const source = playbackUrl.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return <Modal visible presentationStyle="fullScreen" animationType="slide" onRequestClose={close}>
    <SafeAreaProvider style={{ flex:1,backgroundColor:c.bg }}>
      <Header title={t('Moment')} c={c} back={close}/>
      <View style={styles.player}>
        {Platform.OS === 'web' ? createElement('video', {
          src: playbackUrl || undefined,
          controls: true,
          playsInline: true,
          preload: 'metadata',
          'aria-label': t('Play Moment video'),
          style: { display: 'block', width: '100%', height: '100%', objectFit: 'contain' },
        }) : <WebView originWhitelist={['about:blank']} onShouldStartLoadWithRequest={request=>request.url==='about:blank'}
          setSupportMultipleWindows={false} javaScriptEnabled={false} allowsInlineMediaPlayback allowsFullscreenVideo mediaPlaybackRequiresUserAction
          source={{html:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">'+
            '<body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh">'+
            '<video playsinline controls style="max-width:100%;max-height:100vh" src="'+source+'"></video></body>'}}/>}
        <CreatorSignature path={signature}/>
      </View>
      {caption?<Text style={{padding:16,color:c.ink}}>{caption}</Text>:null}
    </SafeAreaProvider>
  </Modal>;
}

const styles=StyleSheet.create({
  player:{aspectRatio:4/3,backgroundColor:'#000000'},
});
