import { useCallback, useMemo, useRef, useState } from 'react';
import type { View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { snap } from './walls';

type Touch = { absoluteX: number; absoluteY: number };

export function useWallDrag(enabled: boolean, wall: number | null, select: (v: number) => void) {
  const gridRef = useRef<View>(null);
  const origin = useRef<{ x: number; y: number; width: number } | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const active = enabled && wall !== null;
  const vertical = (wall ?? 0) >= 200;

  // Both gestures use window coordinates, including after scrolling or resizing.
  const measure = useCallback(() => {
    origin.current = null;
    gridRef.current?.measureInWindow((x, y, width) => {
      if (width > 0) origin.current = { x, y, width };
    });
  }, []);
  const target = useCallback(
    ({ absoluteX, absoluteY }: Touch) => {
      const p = origin.current;
      return p ? snap(absoluteX - p.x, absoluteY - p.y, p.width, vertical) : null;
    },
    [vertical],
  );
  const update = useCallback((event: Touch) => setHover(target(event)), [target]);
  const drop = useCallback(
    (event: Touch, success: boolean) => {
      const value = target(event);
      if (success && value !== null) select(value);
    },
    [target, select],
  );
  const gestures = useMemo(() => {
    const pan = (allowed: boolean) =>
      Gesture.Pan()
        .runOnJS(true)
        .maxPointers(1)
        .minDistance(5)
        .enabled(allowed)
        .onBegin(measure)
        .onUpdate(update)
        .onEnd(drop)
        .onFinalize(() => setHover(null));
    return { inventory: pan(enabled), board: pan(active) };
  }, [enabled, active, measure, update, drop]);
  return { ...gestures, gridRef, hover: enabled ? hover : null };
}
