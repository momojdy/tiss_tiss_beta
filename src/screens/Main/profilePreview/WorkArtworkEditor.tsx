import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import {
  cropHandle, moveCrop, paintWork, ratioCrop, shadeInk, tools, zoomWorkViewport,
  type WorkBounds, type WorkBrush, type WorkCropHandle, type WorkPixels, type WorkPoint, type WorkStroke, type WorkViewport,
} from '../../../shared/member/work-artwork';
import { exportWorkImage, loadWorkImage, type WorkImage } from './work-image';
import { ACCENT, Header, Pill, s, type Palette } from './profilePrimitives';
import { Adjustment, inkFamilies, WorkDrawingTools, type DrawingTool } from './WorkDrawingTools';
import { WorkInkLayers } from './WorkInkLayers';

const canvas = { width: 1024, height: 1024 };
function canvasPixels(color: string) {
  const data = new Uint8Array(canvas.width * canvas.height * 4);
  const rgb = Number.parseInt(color.slice(1), 16);
  const rgba = [rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255];
  for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
  return { ...canvas, data };
}
const identity = { zoom: 1, x: 0, y: 0 };
const ratios = ['Free', '1:1', '4:5', '16:9'] as const;
const workspaceGap = 12;
type Ratio = typeof ratios[number];
type Photo = { pixels: WorkPixels; uri: string };
type Gesture =
  | { kind: 'crop'; point: WorkPoint; bounds: WorkBounds; handle: WorkCropHandle }
  | { kind: 'pinch'; center: WorkPoint; span: number; viewport: WorkViewport }
  | { kind: 'pan'; start: WorkPoint; viewport: WorkViewport }
  | { kind: 'stroke' };

function touch(event: GestureResponderEvent) {
  return { x: event.nativeEvent.locationX, y: event.nativeEvent.locationY };
}

function pinch(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches ?? [];
  if (!a || !b) return undefined;
  return {
    center: { x: (a.locationX + b.locationX) / 2, y: (a.locationY + b.locationY) / 2 },
    span: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)),
  };
}

function EditorIcon({ c, name, label, press, disabled = false }: {
  c: Palette; name: ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string; press: () => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={press} disabled={disabled}
    style={[styles.icon, { backgroundColor: c.raised, opacity: disabled ? 0.36 : 1 }]}>
    <MaterialCommunityIcons name={name} size={22} color={c.ink} />
  </Pressable>;
}

function CropFrame({ frame, image, scale }: { frame: WorkBounds; image: { width: number; height: number }; scale: number }) {
  const { x, y, width, height } = frame;
  const r = x + width;
  const b = y + height;
  const edge = 2 / scale;
  const corner = Math.min(width / 4, height / 4, 18 / scale);
  const mx = x + width / 2;
  const my = y + height / 2;
  const inset = edge;
  const corners = [
    'M' + (x + corner) + ' ' + (y + inset) + ' H' + (x + inset) + ' V' + (y + corner),
    'M' + (r - corner) + ' ' + (y + inset) + ' H' + (r - inset) + ' V' + (y + corner),
    'M' + (x + corner) + ' ' + (b - inset) + ' H' + (x + inset) + ' V' + (b - corner),
    'M' + (r - corner) + ' ' + (b - inset) + ' H' + (r - inset) + ' V' + (b - corner),
  ].join(' ');
  return <>
    <Path d={'M0 0 H' + image.width + ' V' + image.height + ' H0 Z M' + x + ' ' + y + ' H' + r + ' V' + b + ' H' + x + ' Z'}
      fill="#141019" fillOpacity={0.67} fillRule="evenodd" />
    {[1, 2].map(part => <Path key={part}
      d={'M' + (x + width * part / 3) + ' ' + y + ' V' + b + ' M' + x + ' ' + (y + height * part / 3) + ' H' + r}
      stroke="#FFF" strokeOpacity={0.62} strokeWidth={1 / scale} />)}
    <Rect x={x + inset / 2} y={y + inset / 2} width={Math.max(0, width - inset)} height={Math.max(0, height - inset)}
      stroke={ACCENT} strokeWidth={1.3 / scale} fill="none" />
    <Path d={corners} stroke={ACCENT} strokeWidth={3 / scale} fill="none" strokeLinejoin="round" />
    <Path d={
      'M' + (mx - corner / 2) + ' ' + (y + inset) + ' H' + (mx + corner / 2) +
      ' M' + (mx - corner / 2) + ' ' + (b - inset) + ' H' + (mx + corner / 2) +
      ' M' + (x + inset) + ' ' + (my - corner / 2) + ' V' + (my + corner / 2) +
      ' M' + (r - inset) + ' ' + (my - corner / 2) + ' V' + (my + corner / 2)
    } stroke={ACCENT} strokeWidth={3 / scale} strokeLinecap="round" fill="none"/>
  </>;
}

export function WorkArtworkEditor({ c, uri, t, back, apply }: {
  c: Palette; uri?: string; t: (source: string) => string; back: () => void; apply: (image: WorkImage) => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [backgroundFamily, setBackgroundFamily] = useState(0);
  const [backgroundTone, setBackgroundTone] = useState(1);
  const backgroundStops = inkFamilies[backgroundFamily].stops;
  const background = shadeInk(backgroundStops, backgroundTone);
  const [showBackgrounds, setShowBackgrounds] = useState(false);
  const [photo, setPhoto] = useState<Photo>();
  const [loading, setLoading] = useState(!!uri);
  const [error, setError] = useState('');
  const [strokes, setStrokes] = useState<WorkStroke[]>([]);
  const [preview, setPreview] = useState<WorkStroke>();
  const [crop, setCrop] = useState<WorkBounds>();
  const [draftCrop, setDraftCrop] = useState<WorkBounds>();
  const [mode, setMode] = useState<'draw' | 'crop'>(uri ? 'crop' : 'draw');
  const [ratio, setRatio] = useState<Ratio>('Free');
  const [tool, setTool] = useState<DrawingTool>('pencil');
  const [family, setFamily] = useState(0);
  const [tone, setTone] = useState(0.06);
  const [size, setSize] = useState(0.23);
  const [eraserSize, setEraserSize] = useState(0.28);
  const lastDrawingTool = useRef<Exclude<DrawingTool, 'pan'>>('pencil');
  const [inkOpacity, setInkOpacity] = useState<Partial<Record<WorkBrush, number>>>({});
  const [camera, setCamera] = useState<WorkViewport>(identity);
  const [rendering, setRendering] = useState(false);
  const [workspaceHeight, setWorkspaceHeight] = useState(0);
  const [toolbarHeight, setToolbarHeight] = useState(44);
  const [shelfHeight, setShelfHeight] = useState(0);
  const busy = useRef(false);
  const gesture = useRef<Gesture | undefined>(undefined);
  const trackStroke = useRef<WorkStroke | undefined>(undefined);
  const trackCrop = useRef<WorkBounds | undefined>(undefined);
  const history = useRef<WorkStroke[][]>([]);

  useEffect(() => {
    if (!uri) return;
    let active = true;
    void loadWorkImage(uri).then(image => {
      if (active) setPhoto(image);
    }).catch(() => {
      if (active) setError('Could not open the photo.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [uri]);

  const activeBrush = tool === 'pan' || tool === 'eraser' ? undefined : tool;
  const opacity = activeBrush ? inkOpacity[activeBrush] ?? tools[activeBrush].opacity : 1;
  const source = photo?.pixels ?? canvas;
  const full = { x: 0, y: 0, width: source.width, height: source.height };
  const bounds = crop ?? full;
  const shown = mode === 'crop' ? full : bounds;
  const preferredHeight = Math.max(175, Math.min(window.height * (mode === 'crop' ? 0.59 : 0.39), 540));
  const shelfSpacing = workspaceGap * 3;
  const visibleControls = Math.min(120, workspaceHeight * 0.3);
  const availableHeight = workspaceHeight
    ? Math.max(1, workspaceHeight - toolbarHeight - shelfSpacing - visibleControls)
    : preferredHeight;
  const scale = Math.min(Math.max(1, Math.min(window.width - 28, 530)) / shown.width,
    Math.min(preferredHeight, availableHeight) / shown.height);
  const viewport = { width: shown.width * scale, height: shown.height * scale };
  const view = mode === 'crop' ? identity : camera;
  const factor = scale * view.zoom;
  const pointAt = (position: WorkPoint) => ({
    x: Math.max(shown.x, Math.min(shown.x + shown.width, shown.x + (position.x - view.x) / factor)),
    y: Math.max(shown.y, Math.min(shown.y + shown.height, shown.y + (position.y - view.y) / factor)),
  });

  function changeZoom(level: number) {
    const center = { x: viewport.width / 2, y: viewport.height / 2 };
    setCamera(previous => zoomWorkViewport(previous, level, center, center, viewport));
  }

  function editStrokes(next: WorkStroke[]) {
    history.current = [...history.current.slice(-29), strokes];
    setStrokes(next);
  }

  function begin(event: GestureResponderEvent) {
    const position = touch(event);
    const point = pointAt(position);
    if (mode === 'crop') {
      const handle = cropHandle(bounds, point, 26 / scale);
      if (handle) gesture.current = { kind: 'crop', point, bounds, handle };
      return;
    }
    const two = pinch(event);
    if (two) {
      gesture.current = { kind: 'pinch', ...two, viewport: camera };
    } else if (tool === 'pan') {
      gesture.current = { kind: 'pan', start: position, viewport: camera };
    } else if (strokes.length < 180) {
      gesture.current = { kind: 'stroke' };
      const edge = Math.min(source.width, source.height);
      const stroke: WorkStroke = tool === 'eraser'
        ? { erase: true, color: '#000000', width: edge * (0.013 + eraserSize * 0.105), points: [point] }
        : { brush: tool, color: shadeInk(inkFamilies[family].stops, tone),
            width: edge * (0.003 + size * 0.026) * tools[tool].width, opacity, points: [point] };
      trackStroke.current = stroke;
      setPreview(stroke);
    }
  }

  function move(event: GestureResponderEvent) {
    const current = gesture.current;
    if (mode === 'draw') {
      const two = pinch(event);
      if (two) {
        if (current?.kind === 'pinch') {
          setCamera(zoomWorkViewport(current.viewport, current.viewport.zoom * two.span / current.span,
            current.center, two.center, viewport));
        } else {
          gesture.current = { kind: 'pinch', ...two, viewport: camera };
          trackStroke.current = undefined;
          setPreview(undefined);
        }
        return;
      }
    }
    const position = touch(event);
    const point = pointAt(position);
    if (current?.kind === 'crop') {
      const next = moveCrop(current.bounds, current.handle, { x: point.x - current.point.x, y: point.y - current.point.y },
        source.width, source.height);
      trackCrop.current = next;
      setDraftCrop(next);
    } else if (current?.kind === 'pan') {
      setCamera(zoomWorkViewport(current.viewport, current.viewport.zoom, current.start, position, viewport));
    } else if (current?.kind === 'stroke' && trackStroke.current && trackStroke.current.points.length < 1800) {
      const stroke = trackStroke.current;
      const last = stroke.points[stroke.points.length - 1];
      if (Math.hypot(last.x - point.x, last.y - point.y) < Math.max(0.8, 1.6 / factor)) return;
      const next = { ...stroke, points: [...stroke.points, point] };
      trackStroke.current = next;
      setPreview(next);
    }
  }

  function end(commit: boolean) {
    if (commit && trackCrop.current) { setCrop(trackCrop.current); setRatio('Free'); }
    if (commit && trackStroke.current) editStrokes([...strokes, trackStroke.current]);
    gesture.current = undefined;
    trackStroke.current = undefined;
    trackCrop.current = undefined;
    setPreview(undefined);
    setDraftCrop(undefined);
  }

  function selectRatio(next: Ratio) {
    setRatio(next);
    if (next === 'Free') { setCrop(undefined); return; }
    const [w, h] = next.split(':').map(Number);
    setCrop(ratioCrop(full, w / h));
  }

  async function reorient(operation: 'rotate' | 'flip') {
    if (!photo || busy.current || loading) return;
    busy.current = true;
    setLoading(true);
    setError('');
    try {
      const transformed = await loadWorkImage(photo.uri, operation);
      const mapPoint = ({ x, y }: WorkPoint) => operation === 'rotate' ? { x: source.height - y, y: x } : { x: source.width - x, y };
      const mapStrokes = (items: WorkStroke[]) => items.map(stroke => ({ ...stroke, points: stroke.points.map(mapPoint) }));
      setStrokes(mapStrokes(strokes));
      history.current = history.current.map(mapStrokes);
      if (crop) {
        setCrop(operation === 'rotate'
          ? { x: source.height - crop.y - crop.height, y: crop.x, width: crop.height, height: crop.width }
          : { ...crop, x: source.width - crop.x - crop.width });
      }
      setRatio('Free');
      setPhoto(transformed);
      setCamera(identity);
    } catch {
      setError('Could not open the photo.');
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }

  async function finish() {
    if (busy.current || loading || (uri && !photo)) return;
    busy.current = true;
    setRendering(true);
    setError('');
    try {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      apply(await exportWorkImage(paintWork(photo?.pixels ?? canvasPixels(background), bounds, strokes)));
    } catch {
      setError('Could not save the artwork.');
      busy.current = false;
      setRendering(false);
    }
  }

  const disabled = loading || rendering || (!!uri && !photo);
  const frame = draftCrop ?? bounds;
  const visibleStrokes = preview ? [...strokes, preview] : strokes;
  const eraserPoint = preview?.erase ? preview.points[preview.points.length - 1] : undefined;
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header title={t(uri ? 'Edit photo' : 'Blank canvas')} c={c} back={() => { if (!busy.current) back(); }} />
    <View style={styles.workspace} onLayout={({ nativeEvent }) => setWorkspaceHeight(nativeEvent.layout.height)}>
      <View testID="work-editor-shelf" onLayout={({ nativeEvent }) => setShelfHeight(nativeEvent.layout.height)}
        style={[styles.shelf, { backgroundColor: c.bg, borderBottomColor: c.line }]}>
        <View style={styles.tools} onLayout={({ nativeEvent }) => setToolbarHeight(nativeEvent.layout.height)}>
          {uri ? <>
            <Pill c={c} label={t('Crop')} selected={mode === 'crop'} onPress={() => { if (!busy.current) { setMode('crop'); setCamera(identity); } }} />
            <Pill c={c} label={t('Draw')} selected={mode === 'draw'} onPress={() => { if (!busy.current) setMode('draw'); }} />
          </> : null}
          {!uri ? <Pressable accessibilityRole="button" accessibilityLabel={t('Canvas color')}
            accessibilityState={{ expanded: showBackgrounds, disabled }} disabled={disabled}
            onPress={() => setShowBackgrounds(value => !value)}
            style={[styles.icon, { borderWidth: 1, borderColor: c.line, backgroundColor: background }]} /> : <View style={styles.spacer}/>}
          {mode === 'crop' ? <>
            <EditorIcon c={c} name="flip-horizontal" label={t('Flip photo')} disabled={disabled} press={() => void reorient('flip')}/>
            <EditorIcon c={c} name="rotate-right" label={t('Rotate photo')} disabled={disabled} press={() => void reorient('rotate')}/>
          </> : <>
            <EditorIcon c={c} name="undo" label={t('Undo stroke')} disabled={!history.current.length || disabled}
              press={() => { const previous = history.current.pop(); if (previous) setStrokes(previous); }}/>
            {camera.zoom > 1 || tool === 'pan' ? <Pill c={c} label={t('Pan')} selected={tool === 'pan'}
              onPress={() => setTool(current => current === 'pan' ? lastDrawingTool.current : 'pan')} /> : null}
            <EditorIcon c={c} name="minus" label={t('Zoom out')} disabled={camera.zoom <= 1 || disabled}
              press={() => changeZoom(camera.zoom / 1.35)}/>
            <Text accessibilityLabel={t('Canvas zoom')} style={{ color: c.muted, fontVariant: ['tabular-nums'] }}>{Math.round(camera.zoom * 100)}%</Text>
            <EditorIcon c={c} name="plus" label={t('Zoom in')} disabled={camera.zoom >= 4 || disabled}
              press={() => changeZoom(camera.zoom * 1.35)}/>
          </>}
        </View>
        {!uri && showBackgrounds ? <View style={styles.backgroundPicker}>
          <View style={styles.canvasColors}>
            {inkFamilies.map(({ label, stops }, index) => <Pressable key={label} accessibilityRole="button"
              accessibilityLabel={t(label)} accessibilityState={{ selected: backgroundFamily === index }}
              disabled={disabled} onPress={() => setBackgroundFamily(index)}
              style={[styles.icon, { backgroundColor: shadeInk(stops, backgroundTone), borderWidth: 2,
                borderColor: backgroundFamily === index ? c.accent : c.line }]} />)}
          </View>
          <Adjustment c={c} label={t('Background shade')} value={backgroundTone}
            gradient={backgroundStops} change={value => { if (!disabled) setBackgroundTone(value); }}/>
        </View> : null}
        {loading ? <ActivityIndicator color={c.accent} style={{ minHeight: Math.min(170, availableHeight) }} /> :
          !uri || photo ? <View testID="work-artboard" style={[styles.canvas, viewport, !uri && { backgroundColor: background }]}
            onStartShouldSetResponder={() => !disabled} onMoveShouldSetResponder={() => !disabled}
            onResponderGrant={begin} onResponderMove={move} onResponderRelease={() => end(true)}
            onResponderTerminate={() => end(false)} onResponderTerminationRequest={() => false}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {photo ? <Image source={{ uri: photo.uri }} resizeMode="stretch" style={{
                position: 'absolute', left: view.x - shown.x * factor, top: view.y - shown.y * factor,
                width: source.width * factor, height: source.height * factor,
              }} /> : null}
              <Svg width={shown.width * factor} height={shown.height * factor} style={{ position: 'absolute', left: view.x, top: view.y }}
                viewBox={[shown.x, shown.y, shown.width, shown.height].join(' ')}>
                <WorkInkLayers strokes={visibleStrokes} bounds={shown} />
                {eraserPoint && preview ? <>
                  <Circle cx={eraserPoint.x} cy={eraserPoint.y} r={preview.width / 2} fill="none" stroke="#211926" strokeWidth={3 / factor} />
                  <Circle cx={eraserPoint.x} cy={eraserPoint.y} r={preview.width / 2} fill="none" stroke="#FFFFFF" strokeWidth={1.25 / factor} />
                </> : null}
                {mode === 'crop' ? <CropFrame frame={frame} image={source} scale={scale} /> : null}
              </Svg>
            </View>
          </View> : null}
      </View>
      <ScrollView key={mode} testID="work-editor-controls" style={StyleSheet.absoluteFill}
        contentContainerStyle={[styles.body, {
          paddingTop: (shelfHeight || toolbarHeight + viewport.height + shelfSpacing) + workspaceGap,
          paddingBottom: bottom + 18,
        }]}>
        {mode === 'crop' ? <>
          <View style={styles.tools}>
            {ratios.map(item => <Pill key={item} c={c} label={item === 'Free' ? t(item) : item} selected={ratio === item}
              onPress={() => { if (!busy.current) selectRatio(item); }}/>)}
          </View>
        </> : <WorkDrawingTools c={c} t={t} tool={tool} family={family} tone={tone} size={size} opacity={opacity}
          eraserSize={eraserSize} onEraserSize={setEraserSize}
          onTool={next => { lastDrawingTool.current = next; setTool(next); }}
          onFamily={index => { setFamily(index); setTone(index === 0 ? 0.06 : 0.5); }}
          onTone={setTone} onSize={setSize}
          onOpacity={value => { if (activeBrush) setInkOpacity(previous => ({ ...previous, [activeBrush]: value })); }} />}
        {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t(error)}</Text> : null}
        <Pressable accessibilityRole="button" disabled={disabled}
          onPress={() => void finish()} style={[s.primary, { backgroundColor: c.accent, opacity: disabled ? 0.55 : 1 }]}>
          {rendering ? <ActivityIndicator color="#FFF" /> : <Text style={styles.action}>{t('Use artwork')}</Text>}
        </Pressable>
      </ScrollView>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  workspace: { flex: 1 },
  shelf: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2, elevation: 5,
    paddingHorizontal: 14, paddingVertical: workspaceGap, gap: workspaceGap,
    borderBottomWidth: StyleSheet.hairlineWidth, shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8,
  },
  body: { paddingHorizontal: 14, gap: workspaceGap },
  tools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  spacer: { flex: 1 },
  icon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  backgroundPicker: { alignSelf: 'stretch', paddingHorizontal: 14, gap: 6 },
  canvasColors: { flexDirection: 'row', alignSelf: 'center', gap: 8 },
  canvas: { alignSelf: 'center', overflow: 'hidden', borderRadius: 3, backgroundColor: '#FFF', touchAction: 'none' } as ViewStyle,
  action: { color: '#FFF', fontWeight: '600' },
});
