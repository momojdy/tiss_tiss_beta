import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { validSignature } from './memberIdentity';

export const workSignatureOpacity = 0.85;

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

export function CreatorSignature({ path, inline = false, color, opacity = 1 }: {
  path?: string | null; inline?: boolean; color?: string | null; opacity?: number;
}) {
  if (!path || !validSignature(path)) return null;
  return (
    <View pointerEvents="none" accessible accessibilityLabel="Creator signature" style={[styles.mark, inline ? styles.inline : styles.overlay, { opacity }]}>
      <SignatureDrawing path={path} color={color ?? '#FFFFFF'} strokeWidth={10} fitPreview />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { padding: 3 },
  overlay: { position: 'absolute', right: 8, bottom: 8, width: '35%', maxWidth: 120, aspectRatio: 2.5 },
  inline: { width: 96, height: 32, alignSelf: 'flex-end', marginVertical: 4 },
});
