import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { validSignature } from './memberIdentity';

function signaturePreviewViewBox(path: string, strokeWidth: number) {
  const points = Array.from(path.matchAll(/[ML](\d+) (\d+)/g), ([, x, y]) => [Number(x), Number(y)]);
  if (!points.length) return '0 0 1000 400';

  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const top = Math.min(...ys);
  const bottom = Math.max(...ys);
  const padding = strokeWidth * 2;
  const width = Math.max(right - left + padding, 160);
  const height = Math.max(bottom - top + padding, 100);
  return `${(left + right - width) / 2} ${(top + bottom - height) / 2} ${width} ${height}`;
}

export function SignatureDrawing({ path, color, strokeWidth = 8, fitPreview = false }: {
  path: string; color: string; strokeWidth?: number; fitPreview?: boolean;
}) {
  return (
    <Svg width="100%" height="100%" viewBox={fitPreview ? signaturePreviewViewBox(path, strokeWidth) : '0 0 1000 400'}
      preserveAspectRatio={fitPreview ? "xMaxYMid meet" : "xMidYMid meet"}>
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
