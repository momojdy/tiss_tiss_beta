import React, { useMemo } from 'react';
import { KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStayzTheme } from './stayzThemeContext';
import { StayzTxt } from './stayzTxt';

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  pinned?: React.ReactNode;
}

export const StayzSheet = ({ visible, title, onClose, children, pinned }: Props) => {
  const { colors } = useStayzTheme();
  const insets = useSafeAreaInsets();
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_: any, gesture: any) => gesture.dy > 8 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
    onPanResponderRelease: (_: any, gesture: any) => { if (gesture.dy > 65 || gesture.vy > 1.1) onClose(); },
  }), [onClose]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.fill}>
        <Pressable style={[styles.fill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.bg, paddingBottom: insets.bottom + 12 }]}>
          <View {...pan.panHandlers}>
          <View style={[styles.grab, { backgroundColor: colors.line }]} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <StayzTxt v="h2" style={[styles.title, { flex: 1 }]}>
              {title}
            </StayzTxt>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12} style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
              <StayzTxt v="h2">×</StayzTxt>
            </Pressable>
          </View>
        </View>
          {pinned ? <View style={{ paddingBottom: 10 }}>{pinned}</View> : null}
          <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="none" contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  sheet: { flexShrink: 1, maxHeight: '86%', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#F0E4DF', shadowColor: '#20130F', shadowOpacity: 0.14, shadowRadius: 22, shadowOffset: { width: 0, height: -5 }, elevation: 12 },
  grab: { width: 42, height: 4, borderRadius: 3, alignSelf: 'center', marginBottom: 14 },
  title: { marginBottom: 14 },
  body: { paddingBottom: 12, gap: 12 },
});
