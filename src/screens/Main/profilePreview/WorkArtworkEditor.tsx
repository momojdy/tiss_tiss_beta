import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { cropBounds, paintWork, type WorkBounds, type WorkPixels, type WorkPoint, type WorkStroke } from '../../../shared/member/work-artwork';
import { exportWorkImage, loadWorkImage, type WorkImage } from './work-image';
import { Header, Pill, s, type Palette } from './profilePrimitives';

const canvas = { width: 1024, height: 1024 };
const brushColors = [
  ['Dark', '#221926'],
  ['White', '#FFFFFF'],
  ['Pink', '#B30081'],
  ['Blue', '#235CD4'],
] as const;

export function WorkArtworkEditor({ c, uri, t, back, apply }: {
  c: Palette; uri?: string; t: (source: string) => string; back: () => void; apply: (image: WorkImage) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [photo, setPhoto] = useState<{ pixels: WorkPixels; uri: string }>();
  const [loading, setLoading] = useState(!!uri);
  const [error, setError] = useState('');
  const [strokes, setStrokes] = useState<WorkStroke[]>([]);
  const [preview, setPreview] = useState<WorkStroke>();
  const [crop, setCrop] = useState<WorkBounds>();
  const [previewCrop, setPreviewCrop] = useState<WorkBounds>();
  const [mode, setMode] = useState<'draw' | 'crop'>('draw');
  const [color, setColor] = useState<string>(brushColors[0][1]);
  const [thick, setThick] = useState(false);
  const [rendering, setRendering] = useState(false);
  const renderingLock = useRef(false);
  const start = useRef<WorkPoint | undefined>(undefined);
  const currentStroke = useRef<WorkStroke | undefined>(undefined);
  const currentCrop = useRef<WorkBounds | undefined>(undefined);

  useEffect(() => {
    if (!uri) return;
    let alive = true;
    void loadWorkImage(uri).then(image => {
      if (alive) setPhoto(image);
    }).catch(() => {
      if (alive) setError('Could not open the photo.');
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, [uri]);

  const source = photo?.pixels ?? canvas;
  const full = { x: 0, y: 0, width: source.width, height: source.height };
  const bounds = crop ?? full;
  const shown = mode === 'crop' ? full : bounds;
  const scale = Math.min(Math.max(1, Math.min(window.width - 28, 530)) / shown.width,
    Math.max(180, Math.min(window.height * 0.49, 510)) / shown.height);
  const viewport = { width: shown.width * scale, height: shown.height * scale };
  const getPoint = ({ nativeEvent }: GestureResponderEvent): WorkPoint => ({
    x: Math.min(shown.x + shown.width, Math.max(shown.x, shown.x + nativeEvent.locationX / scale)),
    y: Math.min(shown.y + shown.height, Math.max(shown.y, shown.y + nativeEvent.locationY / scale)),
  });

  function begin(event: GestureResponderEvent) {
    const point = getPoint(event);
    start.current = point;
    if (mode === 'crop') {
      currentCrop.current = undefined;
      setPreviewCrop(undefined);
    } else if (strokes.length < 120) {
      const stroke = { color, width: Math.min(source.width, source.height) * (thick ? 0.019 : 0.0065), points: [point] };
      currentStroke.current = stroke;
      setPreview(stroke);
    }
  }

  function move(event: GestureResponderEvent) {
    const point = getPoint(event);
    if (mode === 'crop' && start.current) {
      const next = cropBounds(start.current, point, source.width, source.height);
      currentCrop.current = next;
      setPreviewCrop(next);
    } else if (currentStroke.current && currentStroke.current.points.length < 1600) {
      const stroke = currentStroke.current;
      const last = stroke.points[stroke.points.length - 1];
      if (Math.hypot(last.x - point.x, last.y - point.y) < 1.8) return;
      const next = { ...stroke, points: [...stroke.points, point] };
      currentStroke.current = next;
      setPreview(next);
    }
  }

  function end(commit: boolean) {
    const selection = currentCrop.current;
    const stroke = currentStroke.current;
    if (commit && mode === 'crop' && selection && selection.width > 12 && selection.height > 12) setCrop(selection);
    if (commit && mode === 'draw' && stroke) setStrokes(previous => [...previous, stroke]);
    start.current = undefined;
    currentStroke.current = undefined;
    currentCrop.current = undefined;
    setPreview(undefined);
    setPreviewCrop(undefined);
  }

  async function finish() {
    if (renderingLock.current || loading || (uri && !photo)) return;
    renderingLock.current = true;
    setRendering(true);
    setError('');
    try {
      // Let the progress indicator render before encoding the image on the device.
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      apply(await exportWorkImage(paintWork(source, bounds, strokes)));
    } catch {
      setError('Could not save the artwork.');
      renderingLock.current = false;
      setRendering(false);
    }
  }

  const cropFrame = previewCrop ?? crop;
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header title={t(uri ? 'Edit photo' : 'Blank canvas')} c={c} back={() => { if (!rendering) back(); }} />
    <ScrollView scrollEnabled={!preview && !previewCrop}
      contentContainerStyle={[styles.body, { paddingBottom: bottom + 18 }]}>
      <View style={styles.tools}>
        <Pill c={c} label={t('Draw')} selected={mode === 'draw'} onPress={() => setMode('draw')} />
        {uri ? <Pill c={c} label={t('Crop')} selected={mode === 'crop'} onPress={() => setMode('crop')} /> : null}
        {mode === 'crop' && crop ? <Pill c={c} label={t('Reset crop')} onPress={() => setCrop(undefined)} /> : null}
        {mode === 'draw' && strokes.length ? <Pill c={c} label={t('Undo')} onPress={() => setStrokes(items => items.slice(0, -1))} /> : null}
      </View>
      {mode === 'crop' ? <Text style={{ color: c.muted }}>{t('Drag to frame the part of the photo you want to keep.')}</Text> : null}
      {loading ? <ActivityIndicator color={c.accent} style={{ minHeight: 170 }} /> :
        !uri || photo ? <View testID="work-artboard" style={[styles.canvas, viewport]}
          onStartShouldSetResponder={() => !rendering}
          onMoveShouldSetResponder={() => !rendering}
          onResponderGrant={begin} onResponderMove={move}
          onResponderRelease={() => end(true)} onResponderTerminate={() => end(false)}
          onResponderTerminationRequest={() => false}>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {photo ? <Image source={{ uri: photo.uri }} resizeMode="stretch" style={{
              position: 'absolute', left: -shown.x * scale, top: -shown.y * scale,
              width: source.width * scale, height: source.height * scale,
            }} /> : null}
            <Svg width="100%" height="100%" viewBox={[shown.x, shown.y, shown.width, shown.height].join(' ')}>
              {[...strokes, ...(preview ? [preview] : [])].map((stroke, index) => stroke.points.length === 1 ?
                <Circle key={index} cx={stroke.points[0].x} cy={stroke.points[0].y} r={stroke.width / 2} fill={stroke.color} /> :
                <Path key={index} d={stroke.points.map(({ x, y }, point) => (point ? 'L' : 'M') + x + ' ' + y).join(' ')}
                  stroke={stroke.color} strokeWidth={stroke.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />)}
              {mode === 'crop' && cropFrame ? <Rect x={cropFrame.x} y={cropFrame.y} width={cropFrame.width} height={cropFrame.height}
                fill="none" stroke={c.accent} strokeWidth={Math.max(2, 2 / scale)} strokeDasharray={[7 / scale, 4 / scale]} /> : null}
            </Svg>
          </View>
        </View> : null}
      {mode === 'draw' ? <View style={styles.tools}>
        {brushColors.map(([label, ink]) => <Pressable key={ink} accessibilityRole="button" accessibilityLabel={t(label)}
          accessibilityState={{ selected: color === ink }} onPress={() => setColor(ink)}
          style={[styles.swatch, { borderColor: color === ink ? c.accent : c.line }]}>
          <View style={[styles.swatchCenter, { backgroundColor: ink }]} />
        </Pressable>)}
        <Pill c={c} label={t(thick ? 'Thick pen' : 'Thin pen')} selected={thick} onPress={() => setThick(value => !value)} />
      </View> : null}
      {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t(error)}</Text> : null}
      <Pressable accessibilityRole="button" disabled={loading || rendering || (!!uri && !photo)}
        onPress={() => void finish()} style={[s.primary, { backgroundColor: c.accent, opacity: loading || rendering || (!!uri && !photo) ? 0.55 : 1 }]}>
        {rendering ? <ActivityIndicator color="#FFF" /> : <Text style={styles.action}>{t('Use artwork')}</Text>}
      </Pressable>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  body: { padding: 14, gap: 14 },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  canvas: { alignSelf: 'center', overflow: 'hidden', borderRadius: 10, backgroundColor: '#FFF', touchAction: 'none' } as ViewStyle,
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, justifyContent: 'center', alignItems: 'center' },
  swatchCenter: { width: 26, height: 26, borderRadius: 13 },
  action: { color: '#FFF', fontWeight: '600' },
});
