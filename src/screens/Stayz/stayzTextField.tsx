import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { useStayzTheme } from './stayzThemeContext';
import { StayzTxt } from './stayzTxt';
import { useStayzCopy } from './stayzContent';

interface Props extends TextInputProps {
  labelKey?: string;
  placeholderKey?: string;
  label?: string;
  error?: string;
}

export const StayzTextField = ({ label, labelKey, placeholderKey, error, style, ...rest }: Props) => {
  const { colors } = useStayzTheme();
  const placeholder = useStayzCopy(placeholderKey, rest.placeholder ?? '');
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <StayzTxt cmsKey={labelKey} v="small" bold>
          {label}
        </StayzTxt>
      ) : null}
      <TextInput
        placeholderTextColor={colors.sub}
        {...rest}
        placeholder={placeholder}
        style={[styles.input, { backgroundColor: colors.card, borderColor: error ? colors.danger : colors.line, color: colors.text }, rest.multiline && styles.multi, style]}
      />
      {error ? (
        <StayzTxt v="small" color={colors.danger}>
          {error}
        </StayzTxt>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  input: { minHeight: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  multi: { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' },
});
