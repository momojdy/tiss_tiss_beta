import { useAccountText, useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import { supabase } from '../../lib/supabase';
import { label as cmsLabel } from '../../features/Goodies/content';
import { S } from '../../features/Goodies/store';
import { MAIN_DARK, useMainStyles } from '../../shared/appearance/mainStyles';
import { useMainAppearance } from '../../shared/appearance/useAppearance';
import {readSavedAddresses, readWishlistAddressPreference, savedAddressPresentation} from '../../lib/savedAddresses';
import {SavedAddressRow} from '../../shared/addresses/SavedAddressRow';
import { MainSettingsHeader } from './MainSettingsHeader';

const emptyAddress = {
  recipient_name: '', phone_number: '', country: 'Haiti', department: '', city: '', street_address: '',
  apartment: '', postal_code: '', delivery_notes: '', latitude: null as number | null, longitude: null as number | null,
};
type AddressFields = typeof emptyAddress;
type FieldName = Exclude<keyof AddressFields, 'latitude' | 'longitude'>;
type Address = AddressFields & { id: string; is_default: boolean; pinned_at: string | null; created_at: string };
type AddressForm = { id: string; create: boolean; initial: AddressFields; makeDefault: boolean };

const formFields: [FieldName, string][] = [
  ['recipient_name', 'Recipient name'], ['phone_number', 'Phone number'], ['country', 'Country'],
  ['department', 'Department / State'], ['city', 'City'], ['street_address', 'Street address'],
  ['apartment', 'Apartment / Unit (optional)'], ['postal_code', 'Postal code (optional)'], ['delivery_notes', 'Delivery notes (optional)'],
];
const requiredFields: FieldName[] = ['recipient_name', 'phone_number', 'country', 'city', 'street_address'];
const locationFields: FieldName[] = ['country', 'department', 'city', 'street_address', 'postal_code'];
const INK = '#1E1B3A', MUTED = '#746F7D', PINK = '#FCE4F1', LINE = '#F0EDF0', ACCENT = '#BF008E';

function newAddressId() {
  return globalThis.crypto?.randomUUID?.() ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 3) | 8).toString(16);
  });
}

function fieldsFromAddress(address: Address): AddressFields {
  return {
    recipient_name: address.recipient_name, phone_number: address.phone_number, country: address.country,
    department: address.department, city: address.city, street_address: address.street_address, apartment: address.apartment,
    postal_code: address.postal_code, delivery_notes: address.delivery_notes, latitude: address.latitude ?? null, longitude: address.longitude ?? null,
  };
}

export default function AddressesScreen({ onBack, backLabel = 'Back to Settings', initialAdd = false, initialAddressId, initialManage = false, embedded = false, editorOnly = false, deliveryOnly = false, accountOwner, onAddressSaved, onAddressesChanged }: {
  onBack: () => void; backLabel?: string; initialAdd?: boolean; initialAddressId?: string; initialManage?: boolean;
  embedded?: boolean; editorOnly?: boolean; deliveryOnly?: boolean; accountOwner?: string;
  onAddressSaved?: (id: string) => void; onAddressesChanged?: () => void;
}) {
  const tx = useAccountText();
  const accountCopy = useManagedAccountCopy("dictionary.account.me.mainaddressesscreen");

  const { dark } = useMainAppearance();
  const styles = useMainStyles(lightStyles);
  const ink = dark ? MAIN_DARK.ink : INK;
  const muted = dark ? MAIN_DARK.muted : MUTED;
  const accent = dark ? MAIN_DARK.accent : ACCENT;
  const addressColors = {ink, muted, accent, line:dark?MAIN_DARK.line:LINE, blush:dark?MAIN_DARK.pink:PINK};
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Address[]>([]);
  const [goodiesNumbers, setGoodiesNumbers] = useState<{ id: string; phone_number: string; label: string }[]>([]);
  const [goodiesAddressId, setGoodiesAddressId] = useState('');
  const [wishlistAddressId, setWishlistAddressId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [form, setForm] = useState<AddressForm | null>(() => initialAdd ? {
    id: newAddressId(), create: true, initial: emptyAddress, makeDefault: false,
  } : null);
  const [managing, setManaging] = useState(initialManage);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [loadProblem, setLoadProblem] = useState('');
  const [tagProblem, setTagProblem] = useState(false);
  const [formProblem, setFormProblem] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const owner = useRef<string | null>(null);
  const loadGeneration = useRef(0);
  const loadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutation = useRef(false);
  const initialEditOpened = useRef(false);

  const load = useCallback(async () => {
    const request = ++loadGeneration.current;
    setLoading(true);
    setLoadProblem('');
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (request !== loadGeneration.current) return;
      if (authError || !user || (accountOwner && user.id !== accountOwner)) throw new Error('Account unavailable');
      if (owner.current !== user.id) {
        owner.current = user.id;
        setRows([]);
        setGoodiesNumbers([]);
        setGoodiesAddressId('');
        setWishlistAddressId('');
      }
      const [addresses, contacts, wishlist] = await Promise.all([
        readSavedAddresses(user.id),
        deliveryOnly ? {data:[],error:null} : supabase.from('goodies_contact_numbers').select('id,phone_number,label').eq('user_id', user.id).order('created_at',{ascending:true}),
        readWishlistAddressPreference(user.id),
      ]);
      if (request !== loadGeneration.current || owner.current !== user.id) return;
      if (addresses.error || contacts.error) throw new Error('Saved details unavailable');
      setRows((addresses.data ?? []) as Address[]);
      setGoodiesNumbers(contacts.data ?? []);
      setGoodiesAddressId(String(user.user_metadata?.goodies_default_address_id || ''));
      setWishlistAddressId(wishlist.error ? '' : wishlist.data?.wishlist_delivery_address_id ?? '');
      setTagProblem(!!wishlist.error);
    } catch {
      if (request === loadGeneration.current) setLoadProblem(deliveryOnly ? 'Could not load your saved addresses. Please retry.' : cmsLabel('lbl.sharedAddressLoadFailed','Could not load your saved addresses and Goodies contact numbers. Please retry.'));
    } finally {
      if (request === loadGeneration.current) setLoading(false);
    }
  }, [accountOwner, deliveryOnly]);

  useEffect(() => {
    void load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION' || owner.current === (session?.user.id ?? null)) return;
      ++loadGeneration.current;
      owner.current = null;
      setRows([]);
      setGoodiesNumbers([]);
      setGoodiesAddressId('');
      setWishlistAddressId('');
      setSelected([]);
      setTagProblem(false);
      setForm(null);
      setFormProblem('');
      setActionNotice('');
      if (loadTimer.current) clearTimeout(loadTimer.current);
      if (session?.user) loadTimer.current = setTimeout(() => void load(), 0);
      else {
        setLoading(false);
        setLoadProblem(cmsLabel('lbl.sharedAddressSignIn','Sign in to view your saved addresses.'));
      }
    });
    return () => {
      ++loadGeneration.current;
      owner.current = null;
      if (loadTimer.current) clearTimeout(loadTimer.current);
      subscription.unsubscribe();
    };
  }, [load]);

  const openNew = () => {
    setFormProblem('');
    setForm({ id: newAddressId(), create: true, initial: emptyAddress, makeDefault: false });
  };
  const openEdit = (address: Address) => {
    setFormProblem('');
    setForm({ id: address.id, create: false, initial: fieldsFromAddress(address), makeDefault: address.is_default });
  };
  useEffect(() => {
    if (!initialAddressId || initialEditOpened.current || loading || loadProblem) return;
    initialEditOpened.current = true;
    const address = rows.find(row => row.id === initialAddressId);
    if (address) openEdit(address);
    else setActionNotice('This address is no longer saved.');
  }, [initialAddressId, loading, loadProblem, rows]);
  const closeForm = () => {
    if (mutation.current || locating) return;
    setForm(null);
    if (editorOnly) onBack();
  };
  const update = (key: FieldName, value: string) => {
    setFormProblem('');
    setForm(previous => previous && ({
      ...previous,
      initial: { ...previous.initial, [key]: value, ...(locationFields.includes(key) ? { latitude: null, longitude: null } : {}) },
    }));
  };

  const fillCurrentAddress = async () => {
    if (!form || locating || mutation.current) return;
    setLocating(true);
    setFormProblem('');
    const accountId = owner.current;
    const formId = form.id;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (owner.current !== accountId) return;
      if (permission.status !== 'granted') {
        setFormProblem('Allow location access or enter your address manually.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const [place] = await Location.reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude });
      if (owner.current !== accountId) return;
      if (!place) {
        setFormProblem('Could not find a street address for this location. Enter it manually.');
        return;
      }
      const street = [place.streetNumber, place.street].filter(Boolean).join(' ') || place.name || '';
      setForm(previous => previous?.id === formId ? { ...previous, initial: {
        ...previous.initial, street_address: street || previous.initial.street_address,
        city: place.city || place.subregion || place.district || previous.initial.city,
        department: place.region || previous.initial.department, country: place.country || previous.initial.country,
        postal_code: place.postalCode || previous.initial.postal_code,
        latitude: coords.latitude, longitude: coords.longitude,
      } } : previous);
      S.currentLocation = { latitude: coords.latitude, longitude: coords.longitude, capturedAt: Date.now(),
        addressText: [street, place.city, place.region, place.country].filter(Boolean).join(', ') };
    } catch {
      if (owner.current === accountId) setFormProblem('Could not use your current location. Enter your address manually or try again.');
    } finally {
      setLocating(false);
    }
  };

  const write = async (operation: () => Promise<void>, failure: string, editingForm = false) => {
    const accountId = owner.current;
    if (!accountId || mutation.current) return;
    mutation.current = true;
    setBusy(true);
    setActionNotice('');
    setFormProblem('');
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error || user?.id !== accountId || owner.current !== accountId) throw new Error('Account changed');
      await operation();
    } catch {
      if (owner.current === accountId) {
        if (editingForm) setFormProblem(failure);
        else setActionNotice(failure);
      }
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  };

  const save = () => {
    if (!form || locating || loading || loadProblem) return;
    if (requiredFields.some(key => !form.initial[key].trim())) {
      setFormProblem('Enter a recipient, phone number, country, city and street address.');
      return;
    }
    const accountId = owner.current;
    void write(async () => {
      const { data, error } = await supabase.rpc('save_my_user_address', {
        p_id: form.id, p_create: form.create, p_details: form.initial, p_make_default: form.makeDefault,
      });
      if (error || data !== form.id) throw new Error('Address not saved');
      if (owner.current !== accountId) return;
      setForm(null);
      onAddressesChanged?.();
      if (onAddressSaved) onAddressSaved(form.id);
      else await load();
    }, 'Could not save the address. Please try again.', true);
  };

  const change = (address: Address, action: 'default' | 'pin') => {
    const accountId = owner.current;
    void write(async () => {
      const result = action === 'default'
        ? await supabase.rpc('set_default_user_address', { p_address_id: address.id })
        : await supabase.rpc('set_user_address_pin', { p_address_id: address.id, p_pinned: !address.pinned_at });
      if (result.error) throw result.error;
      if (owner.current === accountId) {onAddressesChanged?.(); await load();}
    }, 'Could not update the address. Please try again.');
  };

  const remove = (ids: string[]) => {
    if (busy || !ids.length) return;
    const title = ids.length === 1 ? tx('Delete this address?') : tx('Delete {count} addresses?').replace('{count}', String(ids.length));
    const message = tx('Any feature using a deleted address may need a new one.');
    const accountId = owner.current;
    const confirm = () => {
      if (owner.current !== accountId) return;
      void write(async () => {
        const { error } = await supabase.rpc('delete_my_user_addresses', { p_ids: ids });
        if (error) throw error;
        if (owner.current !== accountId) return;
        setSelected(previous => previous.filter(id => !ids.includes(id)));
        onAddressesChanged?.();
        await load();
      }, 'Could not delete the selected addresses. Please retry.');
    };
    if (Platform.OS === 'web') {
      if (window.confirm(title + '\n\n' + message)) confirm();
    } else Alert.alert(title, message, [{ text: tx('Cancel'), style: 'cancel' }, { text: tx('Delete'), style: 'destructive', onPress: confirm }]);
  };

  const copy = async (address: Address) => {
    const accountId = owner.current;
    try {
      const copied = await Clipboard.setStringAsync([
        [address.recipient_name, address.phone_number].filter(Boolean).join(' '),
        [address.street_address, address.apartment].filter(Boolean).join(', '),
        [address.city, address.department, address.postal_code, address.country].filter(Boolean).join(', '),
      ].filter(Boolean).join('\n'));
      if (owner.current === accountId) setActionNotice(copied ? 'Address copied.' : 'Could not copy the address.');
    } catch {
      if (owner.current === accountId) setActionNotice('Could not copy the address.');
    }
  };

  const toggleSelected = (id: string) => setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
  const exitManage = () => { setManaging(false); setSelected([]); };
  useEffect(() => {
    if (!managing && !searchOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (managing) { setManaging(false); setSelected([]); }
      else { setSearchOpen(false); setQuery(''); }
      return true;
    });
    return () => subscription.remove();
  }, [managing, searchOpen]);
  const goBack = () => {
    if (managing) exitManage();
    else if (searchOpen) { setSearchOpen(false); setQuery(''); }
    else onBack();
  };
  const search = query.trim().toLowerCase();
  const visibleRows = rows.filter(address => !search ||
    [address.recipient_name, address.phone_number, address.street_address, address.apartment, address.department, address.city, address.country, address.postal_code]
      .join(' ').toLowerCase().includes(search));
  const selectedIds = selected.filter(id => rows.some(address => address.id === id));
  const allSelected = rows.length > 0 && selectedIds.length === rows.length;
  const control = (title: string, onPress: () => void, color = ink, disabled = busy) =>
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} hitSlop={5} style={styles.control}>
      <Text style={[styles.controlText, { color, opacity: disabled ? 0.5 : 1 }]}>{tx(title)}</Text>
    </Pressable>;

  return <View style={[styles.page, editorOnly && form && {backgroundColor:'transparent'}]} testID="wantiss-address-book">
    {(!editorOnly || !form) && <>
    {!embedded ? <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <MainSettingsHeader title={accountCopy("copy_76179aafc43c", "Addresses")} onBack={goBack} backLabel={managing || searchOpen ? accountCopy("copy_aa7c76dcf332", "Back to addresses") : tx(backLabel)}
        right={managing ? control('Done', exitManage) : <View style={styles.toolbar}>
          <Pressable accessibilityRole="button" accessibilityLabel={searchOpen ? accountCopy("copy_55656b5e434f", "Close search") : accountCopy("copy_f73d31a1a979", "Search addresses")} style={styles.iconButton}
            onPress={() => { setSearchOpen(!searchOpen); setQuery(''); }}>
            <Ionicons name={searchOpen ? 'close-outline' : 'search-outline'} size={22} color={ink} />
          </Pressable>
          {control('Manage', () => { setManaging(true); setSearchOpen(false); setQuery(''); }, ink, busy || loading || !rows.length)}
          <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_8be5aa33840b", "Add address")} disabled={busy || loading || !!loadProblem}
            onPress={openNew} style={styles.control}>
            <Text style={[styles.controlText, { color: accent, opacity: busy || loading || loadProblem ? 0.5 : 1 }]}>{accountCopy("copy_9fd728c66c9a", "Add")}</Text>
          </Pressable>
        </View>} />
    </> : null}
    {embedded && !editorOnly ? <View style={[styles.toolbar,styles.embeddedToolbar]}>
      {control(searchOpen ? 'Close search' : 'Search', () => {setSearchOpen(!searchOpen);setQuery('');exitManage();})}
      {managing ? control('Done',exitManage) : control('Manage',()=>{setManaging(true);setSearchOpen(false);setQuery('');},ink,busy||loading||!rows.length)}
      {control('Add address',openNew,accent,busy||loading||!!loadProblem)}
    </View> : null}
    {editorOnly ? control('Back',onBack) : null}
    {searchOpen ? <TextInput autoFocus accessibilityLabel={accountCopy("copy_ff869576f7f8", "Find a saved address")} value={query} onChangeText={setQuery}
      placeholder={accountCopy("copy_5d486a805877", "Search name, phone or address")} placeholderTextColor={muted} keyboardAppearance={dark ? 'dark' : 'light'} style={styles.search} /> : null}
    {actionNotice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{tx(actionNotice)}</Text> : null}
    {tagProblem ? <View style={styles.inlineNotice}><Text style={styles.notice}>{accountCopy("copy_8fed157129ab", "Wishlist tag unavailable.")}</Text>{control('Retry', () => void load(), accent)}</View> : null}
    {loading && rows.length === 0 ? <View style={styles.empty}><ActivityIndicator color={accent} /><Text style={styles.muted}>{accountCopy("copy_c8b4371aaf72", "Loading saved addresses…")}</Text></View>
      : loadProblem ? <View style={styles.empty}><Text accessibilityRole="alert" style={styles.muted}>{tx(loadProblem)}</Text>{control('Try again', () => void load(), accent)}</View>
      : <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
        {!visibleRows.length ? <View style={styles.empty}><Text style={styles.muted}>{search ? accountCopy("copy_e988e702d176", "No addresses match your search.") : accountCopy("copy_c6b9cb45e6d7", "No saved addresses yet.")}</Text>
          {embedded && !search ? control('Add address', openNew, accent) : null}</View> : null}
        {visibleRows.map(address => {
          const isSelected = selectedIds.includes(address.id);
          return <View key={address.id} testID={'saved-address-' + address.id} style={styles.entry}>
            <View style={styles.entryTop}>
              {managing ? <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: isSelected }} accessibilityLabel={tx('Select address for ') + address.recipient_name}
                onPress={() => toggleSelected(address.id)} disabled={busy} style={styles.select}>
                <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={isSelected ? accent : muted} />
              </Pressable> : null}
              <View style={styles.address}>
                <SavedAddressRow address={savedAddressPresentation(address,goodiesAddressId,wishlistAddressId)}
                  colors={addressColors} defaultAddress={address.is_default} onEdit={busy?undefined:()=>openEdit(address)}
                  editLabel={tx('Edit address for ')+address.recipient_name}/>
              </View>
            </View>
            {managing ? <View style={styles.manageRow}>
              {control(address.is_default ? 'Default' : 'Set default', () => change(address, 'default'), address.is_default ? accent : ink, busy || address.is_default)}
              {control(address.pinned_at ? 'Unpin' : 'Pin', () => change(address, 'pin'))}
              {control('Copy', () => void copy(address))}
              {control('Delete', () => remove([address.id]), dark ? '#F48B9A' : '#B3261E')}
            </View> : null}
          </View>;
        })}
        {!managing && !search && goodiesNumbers.length ? <View style={styles.contacts}>
          <Text style={styles.street}>{tx(cmsLabel('lbl.sharedAddressNumbersTitle', 'Goodies contact numbers'))}</Text>
          {goodiesNumbers.map(number => <Text key={number.id} style={styles.recipient}>{[number.label, number.phone_number].filter(Boolean).join('  ')}</Text>)}
        </View> : null}
      </ScrollView>}
    {managing && rows.length > 0 ? <View style={[styles.footer, { paddingBottom: insets.bottom + 10 }]}>
      <Pressable accessibilityRole="checkbox" accessibilityLabel={accountCopy("copy_fad22945aafc", "Select all addresses")} accessibilityState={{ checked: allSelected }} disabled={busy}
        onPress={() => setSelected(allSelected ? [] : rows.map(address => address.id))} style={styles.selectAll}>
        <Ionicons name={allSelected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={allSelected ? accent : muted}/>
        <Text style={styles.recipient}>{accountCopy("copy_1fc9a387654d", "Select all")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy || selectedIds.length === 0} onPress={() => remove(selectedIds)}
        style={[styles.primary, (!selectedIds.length || busy) && styles.disabled]}><Text style={styles.primaryLabel}>
          {selectedIds.length ? tx('Delete (') + selectedIds.length + ')' : accountCopy("copy_e2d0a54968ea", "Delete")}
        </Text></Pressable>
    </View> : null}
    </>}
    <Modal visible={!!form} transparent animationType="slide" onRequestClose={closeForm}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeForm} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.sheetPosition}>
          {form ? <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 18) }]}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{form.create ? accountCopy("copy_8be5aa33840b", "Add address") : accountCopy("copy_84712853b0ae", "Edit address")}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_457423249e5d", "Close address form")} onPress={closeForm} disabled={busy || locating} style={styles.iconButton}>
                <Ionicons name="close" size={22} color={muted} />
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
              {control(locating ? 'Getting your location…' : 'Use my current location', () => void fillCurrentAddress(), accent, locating || busy)}
              {formFields.map(([key, label]) => <View style={styles.field} key={key}>
                <Text style={styles.fieldLabel}>{tx(label)}</Text>
                <TextInput accessibilityLabel={tx(label)} editable={!busy && !locating} value={form.initial[key]} onChangeText={value => update(key, value)}
                  keyboardAppearance={dark ? 'dark' : 'light'} keyboardType={key === 'phone_number' ? 'phone-pad' : 'default'}
                  style={[styles.input, key === 'delivery_notes' && styles.multiline]} multiline={key === 'delivery_notes'} />
              </View>)}
              <Pressable accessibilityRole="checkbox" accessibilityLabel={accountCopy("copy_8ee4bf90e508", "Set as default address")} accessibilityState={{ checked: form.makeDefault }} disabled={busy || locating}
                onPress={() => setForm(previous => previous && ({ ...previous, makeDefault: !previous.makeDefault }))} style={styles.selectAll}>
                <Ionicons name={form.makeDefault ? 'checkbox' : 'square-outline'} size={21} color={form.makeDefault ? accent : muted} />
                <Text style={styles.recipient}>{accountCopy("copy_8ee4bf90e508", "Set as default address")}</Text>
              </Pressable>
              {formProblem ? <Text accessibilityRole="alert" style={styles.notice}>{tx(formProblem)}</Text> : null}
              <Pressable accessibilityRole="button" disabled={busy || locating || loading || !!loadProblem} onPress={save} style={[styles.primary, styles.save]}>
                <Text style={styles.primaryLabel}>{busy ? accountCopy("copy_23e39291d613", "Saving…") : accountCopy("copy_0cbb913f07d2", "Save address")}</Text>
              </Pressable>
            </ScrollView>
          </View> : null}
        </KeyboardAvoidingView>
      </View>
    </Modal>
  </View>;
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF' },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 38 },
  iconButton: { minWidth: 36, minHeight: 38, alignItems: 'center', justifyContent: 'center' },
  control: { minHeight: 36, paddingHorizontal: 5, justifyContent: 'center' },
  controlText: { fontSize: 13, fontWeight: '500' },
  search: { marginHorizontal: 16, marginVertical: 8, paddingHorizontal: 12, minHeight: 42, borderRadius: 9, borderWidth: 1, borderColor: LINE, color: INK },
  entry: { paddingHorizontal: 10 },
  entryTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  address: { flex: 1, minWidth:0 },
  embeddedToolbar: {height:'auto',minHeight:42,paddingHorizontal:12,justifyContent:'flex-end'},
  select: { minWidth: 28, minHeight: 40, justifyContent: 'center' },
  street: { color: INK, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  recipient: { color: INK, fontSize: 13, lineHeight: 19 },
  manageRow: { flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  contacts: { paddingHorizontal: 16, paddingVertical: 15, gap: 7 },
  empty: { alignItems: 'center', padding: 22, gap: 8 },
  muted: { color: MUTED, fontSize: 13 },
  notice: { marginHorizontal: 16, marginVertical: 8, color: INK, fontSize: 13 },
  inlineNotice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, padding: 12, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: LINE },
  selectAll: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 8 },
  primary: { backgroundColor: ACCENT, borderRadius: 10, minHeight: 42, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  primaryLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '500' },
  disabled: { opacity: 0.55 },
  save: { marginTop: 8 },
  scrim: { flex: 1, backgroundColor: 'rgba(30,27,58,.28)', justifyContent: 'flex-end' },
  sheetPosition: { width: '100%' },
  sheet: { maxHeight: '94%', paddingHorizontal: 18, paddingTop: 10, backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: LINE },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 6 },
  sheetTitle: { color: INK, fontSize: 17, fontWeight: '500' },
  field: { gap: 6, marginBottom: 10 },
  fieldLabel: { color: MUTED, fontSize: 12, fontWeight: '500' },
  input: { minHeight: 44, paddingHorizontal: 10, borderRadius: 8, borderWidth: 1, borderColor: LINE, color: INK, fontSize: 14 },
  multiline: { minHeight: 66, paddingTop: 8, textAlignVertical: 'top' },
});
