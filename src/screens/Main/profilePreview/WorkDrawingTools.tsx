import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Rect } from 'react-native-svg';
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
  ['pan', 'Pan canvas'],
] as const;
export const inkFamilies = [
  { label: 'Neutral', stops: ['#19131C', '#77717D', '#FFFFFF'] },
  { label: 'Pink', stops: ['#790050', ACCENT, '#FFE2F2'] },
  { label: 'Yellow', stops: ['#87530A', colors.gold, '#FFF3BE'] },
  { label: 'Green', stops: [WALLET_DARK.action, originColors.wallet ?? WALLET_DARK.accent, '#E4F3DB'] },
  { label: 'Blue', stops: ['#17325C', '#235CD4', '#DAEBFF'] },
] as const;

function ToolGlyph({ tool, ink, body, line }: { tool: DrawingTool; ink: string; body: string; line: string }) {
  if (tool === 'pan') return <Svg width={28} height={54} viewBox="0 0 28 54">
    <Path d="M6 29v-6a2 2 0 0 1 4 0v-9a2 2 0 0 1 4 0v7-11a2 2 0 0 1 4 0v11-7a2 2 0 0 1 4 0v10-4a2 2 0 0 1 4 0v9c0 7-4 11-10 11-5 0-8-4-10-8Z"
      stroke={line} strokeWidth={1.5} fill="none" strokeLinejoin="round" />
  </Svg>;
  return <Svg width={28} height={54} viewBox="0 0 28 54">
    {tool === 'pencil' ? <>
      <Path d="M8 23 14 6l6 17v25H8Z" fill={body} stroke={line} strokeWidth={1.1}/>
      <Path d="M8 23 14 6l6 17Z" fill="#EAC49E"/>
      <Path d="M12 12 14 6l2 6Z" fill={ink}/>
      <Path d="M8 26h12" stroke={ink} strokeWidth={3}/>
      <Path d="M11 31v14m6-14v14" stroke={line} strokeWidth={1.1}/>
    </> : tool === 'pen' ? <>
      <Rect x={8} y={22} width={12} height={28} rx={3} fill={body} stroke={line} strokeWidth={1.1}/>
      <Path d="m10 23 2-10h4l2 10Z" fill={line}/>
      <Path d="M14 7v7m-6 19h12" stroke={ink} strokeWidth={2.5} strokeLinecap="round"/>
    </> : tool === 'brush' ? <>
      <Path d="M12 50c-1-8-3-17-2-24h8c1 7-1 16-2 24Z" fill={body} stroke={line} strokeWidth={1.1}/>
      <Path d="M10 26c-2-10 1-15 6-20 1 6 6 12 2 20Z" fill={ink}/>
      <Path d="M10 27h8" stroke={line} strokeWidth={2}/>
    </> : tool === 'marker' ? <>
      <Path d="M7 32c0-4 2-8 4-10v-4h6v4c2 2 4 6 4 10v18H7Z" fill={body} stroke={line} strokeWidth={1.1}/>
      <Path d="M10 19v-6l8-4v10Z" fill={ink}/>
      <Path d="M8 35h12" stroke={ink} strokeWidth={4}/>
    </> : tool === 'highlighter' ? <>
      <Rect x={6} y={22} width={16} height={28} rx={3} fill={body} stroke={line} strokeWidth={1.1}/>
      <Path d="M9 22V11l10-3v14Z" fill={ink} opacity={0.65}/>
      <Rect x={7} y={32} width={14} height={10} rx={2} fill={ink} opacity={0.65}/>
    </> : <>
      <Rect x={7} y={14} width={14} height={35} rx={4} fill={body} stroke={line} strokeWidth={1.1}/>
      <Path d="M7 28V18a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v10Z" fill="#E5909F"/>
      <Path d="M10 34h8" stroke={line} strokeWidth={1.2}/>
    </>}
  </Svg>;
}

function Adjustment({ c, label, value, display, gradient, change }: {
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

export function WorkDrawingTools({ c, t, tool, family, tone, size, opacity, onTool, onFamily, onTone, onSize, onOpacity }: {
  c: Palette; t: (source: string) => string; tool: DrawingTool; family: number; tone: number; size: number; opacity: number;
  onTool: (value: DrawingTool) => void; onFamily: (value: number) => void; onTone: (value: number) => void;
  onSize: (value: number) => void; onOpacity: (value: number) => void;
}) {
  const current = inkFamilies[family];
  const color = shadeInk(current.stops, tone);
  const draws = tool !== 'pan' && tool !== 'eraser';
  return <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.line }]}>
    <View style={styles.tray}>
      {tools.map(([key, label]) => <Pressable key={key} testID={'work-tool-' + key} accessibilityRole="button"
        accessibilityLabel={t(label)} accessibilityState={{ selected: key === tool }} onPress={() => onTool(key)}
        style={[styles.tool, { backgroundColor: key === tool ? c.pink : c.raised, borderColor: key === tool ? c.accent : 'transparent' }]}>
        <ToolGlyph tool={key} ink={color} body={c.bg} line={c.muted}/>
      </Pressable>)}
    </View>
    {draws ? <>
      <View style={styles.swatches}>
        {inkFamilies.map(({ label, stops }, index) => <Pressable key={label} accessibilityRole="button"
          accessibilityLabel={t(label)} accessibilityState={{ selected: index === family }} onPress={() => onFamily(index)}
          style={[styles.swatch, { borderColor: index === family ? c.accent : c.line }]}>
          <View style={[styles.ink, { backgroundColor: index === family ? color : stops[1] }]}/>
        </Pressable>)}
      </View>
      <Adjustment c={c} label={t('Shade')} value={tone} gradient={current.stops} change={onTone}/>
      <Adjustment c={c} label={t('Stroke width')} value={size} change={onSize}/>
      <Adjustment c={c} label={t('Ink opacity')} value={opacity} display={Math.round(opacity * 100) + '%'}
        gradient={[c.surface, color]} change={onOpacity}/>
    </> : null}
  </View>;
}

const styles = StyleSheet.create({
  panel: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 18, padding: 10, gap: 8 },
  tray: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 3 },
  tool: { flexGrow: 1, maxWidth: 50, minWidth: 38, height: 64, borderRadius: 11, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  swatches: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },
  swatch: { minHeight: 41, minWidth: 41, padding: 5, borderWidth: 1.5, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  ink: { height: 27, width: 27, borderRadius: 15 },
  control: { marginHorizontal: 4 },
  controlLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  adjustment: { height: 36, justifyContent: 'center' },
  track: { height: 10, borderRadius: 6, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 6 },
  thumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 1 },
});
