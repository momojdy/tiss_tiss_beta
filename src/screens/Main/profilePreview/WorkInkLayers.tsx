import { useId, type ReactNode } from 'react';
import { Circle, Defs, G, Mask, Path, Rect } from 'react-native-svg';
import type { WorkBounds, WorkStroke } from '../../../shared/member/work-artwork';

function Mark({ stroke, mask = false }: { stroke: WorkStroke; mask?: boolean }) {
  const { points, brush, width } = stroke;
  if (!points.length) return null;
  const color = mask ? '#000' : stroke.color;
  const opacity = mask ? 1 : (stroke.opacity ?? 1) * (brush === 'pencil' ? 0.78 : 1);
  if (points.length === 1) return <Circle cx={points[0].x} cy={points[0].y} r={width / 2} fill={color} opacity={opacity} />;
  return <Path d={points.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')}
    stroke={color} strokeWidth={width} strokeOpacity={opacity}
    strokeLinecap={brush === 'marker' && !mask ? 'square' : 'round'} strokeLinejoin="round" fill="none" />;
}

export function WorkInkLayers({ strokes, bounds }: { strokes: WorkStroke[]; bounds: WorkBounds }) {
  const root = 'work-ink-' + useId().replace(/[^a-z0-9-]/gi, '');
  const masks: ReactNode[] = [];
  let visible: ReactNode[] = [];
  let erasures: WorkStroke[] = [];

  function applyErasures() {
    if (!erasures.length || !visible.length) { erasures = []; return; }
    const id = root + '-' + masks.length;
    masks.push(<Mask key={id} id={id} x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height}
      maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" maskType="luminance">
      <Rect x={bounds.x} y={bounds.y} width={bounds.width} height={bounds.height} fill="#FFF" />
      {erasures.map((stroke, index) => <Mark key={index} stroke={stroke} mask />)}
    </Mask>);
    visible = [<G key={id} mask={'url(#' + id + ')'}>{visible}</G>];
    erasures = [];
  }

  for (const [index, stroke] of strokes.entries()) {
    if (stroke.erase) {
      erasures.push(stroke);
    } else {
      applyErasures();
      visible.push(<Mark key={index} stroke={stroke} />);
    }
  }
  applyErasures();

  return <>{masks.length ? <Defs>{masks}</Defs> : null}{visible}</>;
}
