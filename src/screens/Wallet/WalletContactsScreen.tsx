import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { useManagedAccountCopy } from '../../lib/useManagedAccountCopy';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { connectionPageSize, readConnections, type ConnectionCursor, type ConnectionPerson } from '../Main/profilePreview/connections';

type Props = {
  onBack: () => void;
  onScan: () => void;
  onOpenContact: (person: ConnectionPerson) => void;
};

const searchKey = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();

export default function WalletContactsScreen({ onBack, onScan, onOpenContact }: Props) {
  const copy = useManagedAccountCopy('dictionary.account.wallet.walletcontactsscreen');
  const { styles, dark } = useWalletTheme(lightStyles);
  const ink = walletForeground('#1A2517', dark);
  const muted = walletForeground('#5F6B5A', dark);
  const accent = walletForeground('#3F6B37', dark);
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<ConnectionPerson[]>([]);
  const [request, setRequest] = useState<{ offset: number; cursor?: ConnectionCursor }>({ offset: 0 });
  const [next, setNext] = useState<typeof request | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let active = true;
    void readConnections('friends', request.offset, undefined, request.cursor).then(result => {
      if (!active) return;
      setPeople(previous => [...new Map(
        [...(request.offset ? previous : []), ...result.people].map(person => [person.id, person]),
      ).values()]);
      setNext(result.hasMore ? { offset: request.offset + connectionPageSize, cursor: result.cursor } : null);
      setStatus('ready');
    }, () => {
      if (active) setStatus('failed');
    });
    return () => { active = false; };
  }, [request]);

  const search = searchKey(query.trim());
  const nameOf = copy('copy_wallet_contacts_friend', 'Wantiss friend');
  const sections = useMemo(() => {
    const name = (person: ConnectionPerson) => person.name?.trim() || nameOf;
    const matches = people.filter(person => !search
      || searchKey(name(person)).includes(search) || person.wantiss_number?.includes(search));
    const groups = new Map<string, ConnectionPerson[]>();
    for (const person of matches.sort((a, b) => name(a).localeCompare(name(b)))) {
      const initial = searchKey(name(person))[0]?.toUpperCase() || '#';
      const letter = /\p{L}/u.test(initial) ? initial : '#';
      const group = groups.get(letter) ?? [];
      group.push(person);
      groups.set(letter, group);
    }
    return [...groups].map(([title, data]) => ({ title, data }));
  }, [people, search, nameOf]);

  function loadPage(page: typeof request) {
    setStatus('loading');
    setRequest({ ...page });
  }

  useEffect(() => {
    if (!search || !next || status !== 'ready') return;
    const timer = setTimeout(() => {
      setStatus('loading');
      setRequest(next);
    }, 220);
    return () => clearTimeout(timer);
  }, [search, next, status]);

  const scanLabel = copy('copy_da21eaa1c1c9', 'Scan a Wallet QR');
  const searchLabel = copy('copy_wallet_contacts_search', 'Search contacts');
  return (
    <View style={styles.page}>
      <WalletPageHeader title={copy('copy_58e5c81c0b67', 'Wallet contacts')} onBack={onBack} right={
        <Pressable accessibilityRole="button" accessibilityLabel={scanLabel} onPress={onScan} hitSlop={5} style={styles.scan}>
          <WalletNavIcon name="scan" size={22} color={ink} />
        </Pressable>
      } />
      <View style={styles.search}>
        <WalletNavIcon name="search" size={17} color={muted} />
        <TextInput accessibilityLabel={searchLabel} placeholder={searchLabel} placeholderTextColor={muted}
          autoCorrect={false} returnKeyType="search" value={query} onChangeText={setQuery} style={styles.searchInput} />
        {query.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel={copy('copy_wallet_contacts_clear', 'Clear search')}
          onPress={() => setQuery('')} hitSlop={8}>
          <WalletNavIcon name="x" size={18} color={muted} />
        </Pressable>}
      </View>
      <SectionList sections={sections} keyExtractor={person => person.id} stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled" contentContainerStyle={styles.list}
        renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={styles.letter}>{section.title}</Text>}
        renderItem={({ item, index }) => (
          <Pressable accessibilityRole="button" onPress={() => onOpenContact(item)}
            style={({ pressed }) => [styles.contact, index > 0 && styles.separator, pressed && styles.pressed]}>
            {item.avatar_url ? <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
              : <View style={styles.avatar}><Text style={styles.initials}>
                {item.name?.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase() || 'W'}
              </Text></View>}
            <Text style={styles.name}>{item.name?.trim() || nameOf}</Text>
          </Pressable>
        )}
        ListEmptyComponent={status === 'ready' && !next ? (
          <Text style={styles.empty}>{search ? copy('copy_wallet_contacts_none', 'No matching contacts.') : copy('copy_a1085d7eaeea', 'No Wantiss friends yet.')}</Text>
        ) : null}
        ListFooterComponent={status === 'loading' ? <ActivityIndicator style={styles.footer} color={accent} />
          : status === 'failed' ? <View style={styles.footer}>
            <Text accessibilityRole="alert" style={styles.empty}>{copy('copy_708ad7b7e0a3', 'Contacts could not load.')}</Text>
            <Pressable accessibilityRole="button" onPress={() => loadPage(request)} style={styles.more}>
              <Text style={styles.link}>{copy('copy_d8b8392e2c54', 'Try again')}</Text>
            </Pressable>
          </View> : next && !search ? (
            <Pressable accessibilityRole="button" onPress={() => loadPage(next)} style={styles.more}>
              <Text style={styles.link}>{copy('copy_ac8991ef0101', 'Load more')}</Text>
            </Pressable>
          ) : null}
      />
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  scan: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#DCE8D2', alignItems: 'center', justifyContent: 'center' },
  search: { minHeight: 44, marginHorizontal: 18, marginTop: 16, marginBottom: 8, paddingHorizontal: 12, backgroundColor: '#E6EDE1', borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, minHeight: 44, color: '#1A2517', fontSize: 15, paddingVertical: 8 },
  list: { paddingHorizontal: 18, paddingBottom: 28 },
  letter: { paddingTop: 14, paddingBottom: 4, color: '#5F6B5A', fontSize: 12, fontWeight: '500' },
  contact: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1' },
  pressed: { opacity: 0.65 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#DCE8D2', alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#3F6B37', fontSize: 14, fontWeight: '500' },
  name: { flex: 1, color: '#1A2517', fontSize: 16 },
  empty: { color: '#5F6B5A', fontSize: 14, textAlign: 'center', marginTop: 18, lineHeight: 21 },
  footer: { marginTop: 12 },
  more: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 20, marginTop: 6 },
  link: { color: '#3F6B37', fontSize: 15, fontWeight: '500' },
});
