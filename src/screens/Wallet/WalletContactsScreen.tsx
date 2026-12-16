import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { connectionPageSize, readConnections, type ConnectionCursor, type ConnectionPerson } from '../Main/profilePreview/connections';

type Props = {
  onBack: () => void;
  onScan: () => void;
  onOpenContact: (person: ConnectionPerson) => void;
};

export default function WalletContactsScreen({ onBack, onScan, onOpenContact }: Props) {
  const { styles, dark } = useWalletTheme(lightStyles);
  const [people, setPeople] = useState<ConnectionPerson[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<ConnectionCursor>();
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      setFailed(false);
      try {
        const result = await readConnections('friends', page * connectionPageSize, undefined, cursor);
        if (!active) return;
        setPeople(previous => {
          const seen = new Set(previous.map(person => person.id));
          return [...previous, ...result.people.filter(person => !seen.has(person.id))];
        });
        setHasMore(result.hasMore);
        setNextCursor(result.cursor);
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [page, attempt, cursor]);

  const [nextCursor, setNextCursor] = useState<ConnectionCursor>();
  return (
    <View style={styles.page}>
      <WalletPageHeader title="Wallet contacts" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable accessibilityRole="button" accessibilityLabel="Scan a Wallet QR" onPress={onScan} style={styles.row}>
          <Feather name="maximize" size={20} color={walletForeground('#385F30', dark)} />
          <Text style={styles.name}>Scan a Wallet QR</Text>
          <Feather name="chevron-right" size={16} color={walletForeground('#647160', dark)} />
        </Pressable>
        {people.map(person => (
          <Pressable key={person.id} accessibilityRole="button" onPress={() => onOpenContact(person)} style={styles.row}>
            {person.avatar_url ? <Image source={{ uri: person.avatar_url }} style={styles.avatar} />
              : <Feather name="user" size={20} color={walletForeground('#385F30', dark)} />}
            <Text style={styles.name}>{person.name || 'Wantiss friend'}</Text>
            <Feather name="chevron-right" size={16} color={walletForeground('#647160', dark)} />
          </Pressable>
        ))}
        {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} /> : failed ? (
          <View accessibilityRole="alert" style={styles.row}>
            <Text style={styles.name}>Contacts could not load.</Text>
            <Pressable accessibilityRole="button" onPress={() => setAttempt(value => value + 1)}>
              <Text style={styles.muted}>Try again</Text>
            </Pressable>
          </View>
        ) : hasMore ? <Pressable accessibilityRole="button" style={styles.row} onPress={() => { setCursor(nextCursor); setPage(value => value + 1); }}>
          <Text style={styles.name}>Load more</Text>
        </Pressable> : people.length === 0 ? <Text style={styles.muted}>No Wantiss friends yet.</Text> : null}
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 16, gap: 10 },
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderRadius: 10, padding: 12 },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  name: { flex: 1, color: '#1A2517', fontSize: 15, fontWeight: '500' },
  muted: { color: '#5F6B5A', fontSize: 14 },
});
