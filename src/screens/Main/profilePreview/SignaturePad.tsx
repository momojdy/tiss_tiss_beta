import { useRef, useState } from 'react';
import { Platform, View, type GestureResponderEvent, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { SIGNATURE_LIMIT } from '../../../shared/member/memberIdentity';
import { SignatureDrawing } from '../../../shared/member/CreatorSignature';
import type { Palette } from './profilePrimitives';

export function SignaturePad({ value, change, c, disabled }: {
  value: string; change: (path: string) => void; c: Palette; disabled: boolean;
}) {
  const size = useRef({ width: 0, height: 0 });
  const stroke = useRef('');
  const lastPoint = useRef('');
  const [active, setActive] = useState('');
  const [canvasWidth, setCanvasWidth] = useState(0);

  function fit(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setCanvasWidth(Math.min(width, height * 2.5));
  }

  function point({ nativeEvent }: GestureResponderEvent) {
    const { width, height } = size.current;
    if (!width || !height) return '';
    const x = Math.round(Math.max(0, Math.min(1000, nativeEvent.locationX / width * 1000)));
    const y = Math.round(Math.max(0, Math.min(400, nativeEvent.locationY / height * 400)));
    return Number.isFinite(x) && Number.isFinite(y) ? x + ' ' + y : '';
  }

  function start(event: GestureResponderEvent) {
    const first = point(event);
    if (!first) return;
    lastPoint.current = first;
    stroke.current = 'M' + first;
    setActive(stroke.current);
  }

  function move(event: GestureResponderEvent) {
    const next = point(event);
    if (!stroke.current || !next || next === lastPoint.current) return;
    const updated = stroke.current + ' L' + next;
    if (value.length + 1 + updated.length > SIGNATURE_LIMIT) return;
    lastPoint.current = next;
    stroke.current = updated;
    setActive(updated);
  }

  function finish() {
    const complete = stroke.current;
    if (complete.includes(' L')) change([value, complete].filter(Boolean).join(' '));
    stroke.current = '';
    setActive('');
  }

  function layout(event: LayoutChangeEvent) {
    size.current = event.nativeEvent.layout;
  }

  return <View onLayout={fit} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
    <View
      testID="member-signature-pad"
      accessibilityLabel="Draw your creator signature"
      onLayout={layout}
      onStartShouldSetResponder={() => !disabled}
      onResponderTerminationRequest={() => false}
      onResponderGrant={start}
      onResponderMove={move}
      onResponderRelease={finish}
      onResponderTerminate={finish}
      style={[
        { width: canvasWidth, aspectRatio: 2.5, borderWidth: 1, borderRadius: 10, borderColor: c.line, backgroundColor: c.surface },
        Platform.OS === 'web' ? { touchAction: 'none' } as ViewStyle : null,
      ]}
    >
      <View pointerEvents="none" style={{ flex: 1 }}>
        <SignatureDrawing path={[value, active].filter(Boolean).join(' ')} color={c.ink} />
      </View>
    </View>
  </View>;
}
