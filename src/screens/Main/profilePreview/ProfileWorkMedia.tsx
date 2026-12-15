import { Text, View } from 'react-native';
import { Header, Row, type Palette } from './profilePrimitives';

export function ProfileWorkMedia({ c, t, back, pick, canvas, write, error }: {
  c: Palette; t: (source: string) => string; back: () => void;
  pick: () => void; canvas: () => void; write: () => void; error?: string;
}) {
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header c={c} title={t('Create a work')} back={back} />
    <Row c={c} label={t('Choose a photo')} onPress={pick} />
    <Row c={c} label={t('Blank canvas')} onPress={canvas} />
    <Row c={c} label={t('Write without a photo')} onPress={write} />
    {error ? <Text accessibilityRole="alert" style={{ color: c.ink, padding: 14 }}>{t(error)}</Text> : null}
  </View>;
}
