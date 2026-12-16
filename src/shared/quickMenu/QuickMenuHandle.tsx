import { StyleSheet, View } from 'react-native';

export function QuickMenuHandle() {
  return <View testID="wantiss-quick-menu-handle" style={styles.handle} accessible={false} />;
}

const styles = StyleSheet.create({
  handle: {
    width: 38,
    height: 4,
    borderRadius: 3,
    backgroundColor: '#BF008E',
    alignSelf: 'center',
    marginBottom: 22,
  },
});
