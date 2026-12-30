import React, { forwardRef } from 'react';
import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';
import { compactFrenziesTypography } from '../../theme/frenziesTypography';
/** Only typography changes; the original JSX, text content and layout are retained. */
export const FrenziesText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  function FrenziesText({ style, ...props }, ref) {
    return <NativeText ref={ref} {...props} style={[style, compactFrenziesTypography(StyleSheet.flatten(style) ?? {})]} />;
  }
);
