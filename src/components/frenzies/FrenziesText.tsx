import React, { forwardRef } from 'react';
import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';
import { fonts } from '../../theme/frenziesFonts';
import { compactFrenziesTypography } from '../../theme/frenziesTypography';
/** Only typography changes; the original JSX, text content and layout are retained. */
export const FrenziesText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  function FrenziesText({ style, ...props }, ref) {
    return <NativeText ref={ref} {...props} style={[style, compactFrenziesTypography(StyleSheet.flatten(style) ?? {})]} />;
  }
);

/** Use the shared Wantiss heading scale without applying body text compression. */
export function FrenziesTitle({ style, ...props }: TextProps) {
  return <NativeText accessibilityRole="header" {...props} style={[heading, style]} />;
}

const heading = {
  fontFamily: fonts.medium, fontWeight: 'normal' as const, fontSize: 16, lineHeight: 22, includeFontPadding: false,
};
