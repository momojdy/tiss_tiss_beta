import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from '../../../theme';
import { originColors } from '../../../shared/featurePalette/contract';
import { WALLET_DARK } from '../../../shared/appearance/walletStyles';
import { shadeInk, type WorkBrush } from '../../../shared/member/work-artwork';
import { ACCENT, type Palette } from './profilePrimitives';

export type DrawingTool = WorkBrush | 'eraser' | 'pan';

const tools = [
  ['pencil', 'Pencil'],
  ['pen', 'Ink pen'],
  ['brush', 'Brush'],
  ['marker', 'Marker'],
  ['highlighter', 'Highlighter'],
  ['eraser', 'Eraser'],
] as const;
export const inkFamilies = [
  { label: 'Neutral', stops: ['#19131C', '#77717D', '#FFFFFF'] },
  { label: 'Pink', stops: ['#790050', ACCENT, '#FFE2F2'] },
  { label: 'Yellow', stops: ['#87530A', colors.gold, '#FFF3BE'] },
  { label: 'Green', stops: [WALLET_DARK.action, originColors.wallet ?? WALLET_DARK.accent, '#E4F3DB'] },
  { label: 'Blue', stops: ['#17325C', '#235CD4', '#DAEBFF'] },
] as const;

const atlas = require('../../../assets/work/creator-tool-atlas.png');
const toolWidth = 43;
const toolHeight = 82;

function ToolArtwork({ index, selected }: { index: number; selected: boolean }) {
  return <View pointerEvents="none" style={[styles.artwork, selected && styles.activeArtwork]}>
    <Image source={atlas} accessibilityIgnoresInvertColors resizeMode="stretch"
      style={[styles.atlas, { left: -index * toolWidth }]} />
  </View>;
}

export function Adjustment({ c, label, value, display, gradient, change }: {
  c: Palette; label: string; value: number; display?: string;
  gradient?: readonly [string, string, ...string[]]; change: (value: number) => void;
}) {
  const [width, setWidth] = useState(1);
  const update = (value: number) => change(Math.max(0, Math.min(1, value)));
  const move = ({ nativeEvent }: GestureResponderEvent) => update((nativeEvent.locationX - 11) / Math.max(1, width - 22));
  return <View style={styles.control}>
    <View style={styles.controlLabel}>
      <Text style={{ color: c.ink }}>{label}</Text>
      {display ? <Text style={{ color: c.muted, fontVariant: ['tabular-nums'] }}>{display}</Text> : null}
    </View>
    <View accessibilityRole="adjustable" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => update(value + (event.nativeEvent.actionName === 'increment' ? 0.05 : -0.05))}
      onLayout={({ nativeEvent }) => setWidth(Math.max(1, nativeEvent.layout.width))}
      onStartShouldSetResponder={() => true} onResponderGrant={move} onResponderMove={move}
      onResponderTerminationRequest={() => false} style={styles.adjustment}>
      <View pointerEvents="none" style={[styles.track, { backgroundColor: c.line }]}>
        {gradient ? <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /> :
          <View style={[styles.progress, { width: value * width, backgroundColor: c.accent }]} />}
      </View>
      <View pointerEvents="none" style={[styles.thumb, {
        left: 2 + value * Math.max(0, width - 24), backgroundColor: c.surface, borderColor: c.ink,
      }]} />
    </View>
  </View>;
}

export function WorkDrawingTools({
  c, t, tool, family, tone, size, opacity, eraserSize, onTool, onFamily, onTone, onSize, onOpacity, onEraserSize,
}: {
  c: Palette; t: (source: string) => string; tool: DrawingTool; family: number; tone: number; size: number;
  opacity: number; eraserSize: number; onTool: (value: Exclude<DrawingTool, 'pan'>) => void;
  onFamily: (value: number) => void; onTone: (value: number) => void; onSize: (value: number) => void;
  onOpacity: (value: number) => void; onEraserSize: (value: number) => void;
}) {
  const current = inkFamilies[family];
  const ink = shadeInk(current.stops, tone);
  const active = tools.find(([key]) => key === tool);
  const draws = tool !== 'pan' && tool !== 'eraser';
  return <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.line }]}>
    <LinearGradient colors={[c.raised, c.bg]} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }}
      style={[styles.tray, { borderBottomColor: c.line }]}>
      {tools.map(([key, label], index) => <Pressable key={key} testID={'work-tool-' + key} accessibilityRole="button"
        accessibilityLabel={t(label)} accessibilityState={{ selected: key === tool }} onPress={() => onTool(key)}
        style={({ pressed }) => [
          styles.tool,
          { backgroundColor: key === tool || pressed ? c.surface : 'transparent',
            borderColor: key === tool ? c.line : 'transparent', opacity: pressed ? 0.8 : 1 },
        ]}>
        <ToolArtwork index={index} selected={key === tool} />
        <View style={[styles.selectionMark, { backgroundColor: key === tool ? c.accent : 'transparent' }]} />
      </Pressable>)}
    </LinearGradient>
    {active ? <View style={styles.controls}>
      <View style={[styles.controlsHeader, { borderBottomColor: c.line }]}>
        <Text style={[styles.toolName, { color: c.ink }]}>{t(active[1])}</Text>
        {draws ? <View style={[styles.indicator, { backgroundColor: ink, borderColor: c.line }]} /> : null}
      </View>
      {tool === 'eraser' ? <Adjustment c={c} label={t('Eraser size')} value={eraserSize} change={onEraserSize} /> : null}
      {draws ? <>
        <View style={styles.swatches}>
          {inkFamilies.map(({ label, stops }, index) => <Pressable key={label} accessibilityRole="button"
            accessibilityLabel={t(label)} accessibilityState={{ selected: index === family }} onPress={() => onFamily(index)}
            style={[styles.swatch, { borderColor: index === family ? c.accent : c.line }]}>
            <View style={[styles.ink, { backgroundColor: index === family ? ink : stops[1] }]} />
          </Pressable>)}
        </View>
        <Adjustment c={c} label={t('Shade')} value={tone} gradient={current.stops} change={onTone}/>
        <Adjustment c={c} label={t('Stroke width')} value={size} change={onSize}/>
        <Adjustment c={c} label={t('Ink opacity')} value={opacity} display={Math.round(opacity * 100) + '%'}
          gradient={[c.surface, ink]} change={onOpacity}/>
      </> : null}
    </View> : null}
  </View>;
}

const styles = StyleSheet.create({
  panel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 23, overflow: 'hidden' },
  tray: { flexDirection: 'row', justifyContent: 'space-between', gap: 3, padding: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  tool: { flex: 1, minWidth: 32, height: 104, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden', paddingBottom: 7 },
  artwork: { width: toolWidth, height: toolHeight, overflow: 'hidden' },
  activeArtwork: { transform: [{ translateY: -3 }] },
  atlas: { position: 'absolute', top: 0, width: toolWidth * 6, height: toolHeight },
  selectionMark: { width: 12, height: 2, borderRadius: 2, marginTop: 2 },
  controls: { paddingHorizontal: 13, paddingBottom: 5 },
  controlsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 10, marginBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  toolName: { fontSize: 14, fontWeight: '600' },
  indicator: { width: 14, height: 14, borderRadius: 7, borderWidth: StyleSheet.hairlineWidth },
  swatches: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', marginBottom: 9 },
  swatch: { minHeight: 41, minWidth: 41, padding: 5, borderWidth: 1.5, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  ink: { height: 27, width: 27, borderRadius: 15 },
  control: { marginHorizontal: 4 },
  controlLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  adjustment: { height: 36, justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 4 },
  thumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 1 },
});
