import type { TextStyle } from 'react-native';
import { fonts } from './frenziesFonts';

/** Preserve small labels; reduce only oversized type in the existing screens. */
export function compactFrenziesSize(size: number): number {
  return !Number.isFinite(size) || size <= 14 ? size : Math.min(18, 14 + Math.round((size - 14) * 0.6) / 2);
}

/** Typography only: never changes colors, margins, card sizes, borders or artwork. */
export function compactFrenziesTypography(style: TextStyle): TextStyle {
  const result: TextStyle = {};
  if (typeof style.fontSize === 'number' && Number.isFinite(style.fontSize)) {
    result.fontSize = compactFrenziesSize(style.fontSize);
    if (typeof style.lineHeight === 'number' && style.fontSize > 0 && result.fontSize !== style.fontSize) {
      result.lineHeight = Math.round(style.lineHeight * result.fontSize / style.fontSize * 2) / 2;
    }
  }
  if (style.fontFamily === fonts.bold || style.fontFamily === fonts.semibold) result.fontFamily = fonts.medium;
  // Let supporting labels recede while keeping actions and headings distinct.
  if (style.fontFamily === fonts.medium && typeof style.fontSize === 'number' && style.fontSize <= 13) {
    result.fontFamily = fonts.regular;
  }
  if (style.fontWeight === 'bold' || Number(style.fontWeight) >= 600) result.fontWeight = '500';
  return result;
}
