import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { validSignature } from './memberIdentity';

export function SignatureDrawing({ path, color, strokeWidth = 8 }: { path: string; color: string; strokeWidth?: number }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 1000 400">
      <Path d={path} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CreatorSignature({ path }: { path?: string | null }) {
  if (!path || !validSignature(path)) return null;
  return (
    <View pointerEvents="none" accessible accessibilityLabel="Creator signature" style={styles.mark}>
      <SignatureDrawing path={path} color="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { position: 'absolute', right: 8, bottom: 8, width: '35%', maxWidth: 120, aspectRatio: 2.5, borderRadius: 7, backgroundColor: '#1D1529B8', padding: 3 },
});
