import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import {cartQuote,cartVoucherGroups} from './previewCheckoutQuote';
import type {PreviewVoucherChoice} from './previewVoucherModel';
import {VoucherEntry,PreviewVoucherSheet} from './PreviewVoucherSheet';
import { Feather } from '@expo/vector-icons';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getPreviewProduct } from './previewCatalog';
import { previewCartLineCents } from './previewState';
import { usePreviewOverlayBack } from './PreviewNavigationContext';
import { colors, PreviewEmpty, PreviewHeader, PreviewImage } from './PreviewPrimitives';
import { formatPreviewPrice, type PreviewAddress, type PreviewCartLine, type PreviewProduct, type PreviewSelection } from './previewTypes';
import {chosenDemoAddress, visibleDemoAddresses, selectDemoAddress, saveDemoAddress, type DemoDelivery, type DemoAddress} from './previewProductDisclosureModel';

type ResolvedLine = { line: PreviewCartLine; product: PreviewProduct; quantity: number };
type AddressErrors = Partial<Record<keyof PreviewAddress, string>>;

const EMPTY_ADDRESS: PreviewAddress = { name: '', phone: '', line: '', city: '' };
const SAMPLE_ADDRESS: PreviewAddress = { name: 'Alex Preview', phone: '0917 000 0000', line: '12 Sample Street, Barangay Sample', city: 'Quezon City' };

function resolveLines(lines: readonly PreviewCartLine[]): ResolvedLine[] {
  return lines.flatMap(line => {
    const product = getPreviewProduct(line.productId);
    if (!product) return [];
    const quantity = Number.isFinite(line.quantity) ? Math.max(1, Math.min(99, Math.floor(line.quantity))) : 1;
    return [{ line, product, quantity }];
  });
}

function lineOptions(line: PreviewCartLine, product: PreviewProduct): string {
  return product.options.map(option => line.options[option.id]).filter(Boolean).join(' · ');
}

function subtotalFor(lines: readonly ResolvedLine[]): number {
  return lines.reduce((total, { product, line, quantity }) => total + previewCartLineCents(product, {...line, quantity}), 0) / 100;
}

function validateAddress(address: PreviewAddress): AddressErrors {
  const errors: AddressErrors = {};
  if (address.name.trim().length < 2) errors.name = 'Enter a name with at least 2 characters.';
  const digits = address.phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15 || !/^\+?[\d\s().-]+$/.test(address.phone.trim())) errors.phone = 'Enter a phone number with 7–15 digits.';
  if (address.line.trim().length < 6) errors.line = 'Add a street, building, or area (at least 6 characters).';
  if (address.city.trim().length < 2) errors.city = 'Enter a city or municipality.';
  return errors;
}

function Notice({ children = 'Design preview · Sample products & prices' }: { children?: React.ReactNode }) {
 const {styles:s}=useTheme();
  return <Text style={s.notice}>{children}</Text>;
}

type PreviewCartScreenProps = {
  lines: readonly PreviewCartLine[];
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
  onCheckout: () => void;
  onProduct: (id: string, selection?: PreviewSelection) => void;
  onBack: () => void;
};

export function PreviewCartScreen({ lines, onQuantity, onRemove, onCheckout, onProduct, onBack }: PreviewCartScreenProps) {
 const {styles:s,colors}=useTheme();
  const insets = useSafeAreaInsets();
  const resolved = useMemo(() => resolveLines(lines), [lines]);
  const subtotal = subtotalFor(resolved);
  const quantity = resolved.reduce((total, entry) => total + entry.quantity, 0);

  return (
    <View style={s.screen} testID="preview-cart-screen">
      <PreviewHeader title="Your cart" onBack={onBack}>
        <Text style={s.headerCount}>{quantity}</Text>
      </PreviewHeader>
      {resolved.length ? (
        <>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.cartContent}>
            <Notice />
            {resolved.map(({ line, product, quantity: itemQuantity }) => (
              <View key={line.key} style={s.cartRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`View ${product.title}`}
                  onPress={() => onProduct(product.id, {options: {...line.options}, quantity: itemQuantity, mediaIndex: 0})}
                  style={s.cartImageButton}
                >
                  <PreviewImage source={product.images[0]} style={s.cartImage} accessibilityLabel={product.title} />
                </Pressable>
                <View style={s.flex}>
                  <Text style={s.sellerLabel} numberOfLines={1}>{product.sellerName}</Text>
                  <Pressable accessibilityRole="button" onPress={() => onProduct(product.id, {options: {...line.options}, quantity: itemQuantity, mediaIndex: 0})} style={s.productTitleButton}>
                    <Text style={s.productTitle} numberOfLines={2}>{product.title}</Text>
                  </Pressable>
                  {!!lineOptions(line, product) && <Text style={s.optionsText} numberOfLines={2}>{lineOptions(line, product)}</Text>}
                  <Text style={s.itemPrice}>{formatPreviewPrice(previewCartLineCents(product, {...line, quantity: itemQuantity}) / (100 * itemQuantity))}</Text>
                  <View style={s.cartControls}>
                    <View style={s.stepper}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Decrease quantity of ${product.title}`}
                        accessibilityState={{ disabled: itemQuantity <= 1 }}
                        disabled={itemQuantity <= 1}
                        onPress={() => onQuantity(line.key, Math.max(1, itemQuantity - 1))}
                        style={s.stepperButton}
                      >
                        <Feather name="minus" size={15} color={itemQuantity <= 1 ? colors.line : colors.ink} />
                      </Pressable>
                      <Text accessibilityLabel={`Quantity ${itemQuantity}`} accessibilityLiveRegion="polite" style={s.quantity}>{itemQuantity}</Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Increase quantity of ${product.title}`}
                        accessibilityState={{ disabled: itemQuantity >= 99 }}
                        disabled={itemQuantity >= 99}
                        onPress={() => onQuantity(line.key, Math.min(99, itemQuantity + 1))}
                        style={s.stepperButton}
                      >
                        <Feather name="plus" size={15} color={itemQuantity >= 99 ? colors.line : colors.ink} />
                      </Pressable>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${product.title} from cart`}
                      onPress={() => onRemove(line.key)}
                      style={s.removeButton}
                    >
                      <Feather name="trash-2" size={16} color={colors.muted} />
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
            <View style={s.cartAside}>
              <Feather name="shopping-bag" size={17} color={colors.accent} />
              <Text style={s.asideText}>Your selections stay in this preview session.</Text>
            </View>
          </ScrollView>
          <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
            <View style={s.totalRow}>
              <View>
                <Text style={s.totalLabel}>Sample subtotal</Text>
                <Text style={s.totalDetail}>{quantity} {quantity === 1 ? 'item' : 'items'}</Text>
              </View>
              <Text style={s.totalValue} accessibilityLiveRegion="polite">{formatPreviewPrice(subtotal)}</Text>
            </View>
            <Pressable testID="preview-cart-checkout" accessibilityRole="button" onPress={onCheckout} style={s.primaryButton}>
              <Text style={s.primaryButtonText}>Preview checkout</Text>
              <Feather name="arrow-right" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </>
      ) : (
        <View style={s.emptyState}>
          <Notice />
          <PreviewEmpty
            title="Make room for a good find"
            message="Choose a sample product and add it to your preview cart."
            onAction={onBack}
            actionLabel="Keep exploring"
          />
        </View>
      )}
    </View>
  );
}

type PreviewCheckoutScreenProps = {
  lines: readonly PreviewCartLine[];
  delivery: DemoDelivery;
  onDelivery: (next: DemoDelivery) => void;
  onBack: () => void;
  onFinish: () => void;
  voucherChoice:PreviewVoucherChoice;onVoucherChoice:(value:PreviewVoucherChoice)=>void;
};

const fromDemoAddress = (row: DemoAddress): PreviewAddress => ({name:row.name, phone:row.contact, line:row.line, city:row.region});

export function PreviewCheckoutScreen({ lines, delivery, onDelivery, onBack, onFinish, voucherChoice, onVoucherChoice }: PreviewCheckoutScreenProps) {
 const {styles:s,colors}=useTheme();
  const insets = useSafeAreaInsets();
  const resolved = useMemo(() => resolveLines(lines), [lines]);
  const voucherGroups = cartVoucherGroups(lines);
  const quote = cartQuote(lines, [], undefined, {}, voucherChoice);
  const subtotal = quote.net / 100;
  const [voucherOpen, setVoucherOpen] = useState(false);
  const quantity = resolved.reduce((total, entry) => total + entry.quantity, 0);
  const [address, setAddress] = useState<PreviewAddress | null>(() => {
    const row = chosenDemoAddress(delivery); return row ? fromDemoAddress(row) : null;
  });
  const [draft, setDraft] = useState<PreviewAddress>(() => {
    const row = chosenDemoAddress(delivery); return row ? fromDemoAddress(row) : EMPTY_ADDRESS;
  });
  const [addressOpen, setAddressOpen] = useState(false);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [complete, setComplete] = useState(false);
  const addressScroll = useRef<ScrollView>(null);
  const phoneInput = useRef<TextInput>(null);
  const streetInput = useRef<TextInput>(null);
  const cityInput = useRef<TextInput>(null);

  const closeAddress = useCallback(() => { Keyboard.dismiss(); setAddressOpen(false); }, []);
  usePreviewOverlayBack(useCallback(() => {
    if (complete) {
      onFinish();
      return true;
    }
    if(voucherOpen){setVoucherOpen(false);return true;}
    if (!addressOpen) return false;
    closeAddress();
    return true;
  }, [addressOpen, closeAddress, complete, onFinish,voucherOpen]));

  const editField = (field: keyof PreviewAddress, value: string) => {
    setDraft(previous => ({ ...previous, [field]: value }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
  };
  const saveAddress = () => {
    const nextErrors = validateAddress(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      addressScroll.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const trimmedAddress = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])) as PreviewAddress;
    const current = chosenDemoAddress(delivery);
    const saved = saveDemoAddress(delivery, {
      id:current?.id ?? 'checkout-'+(delivery.addresses.length+1),
      name:trimmedAddress.name, region:trimmedAddress.city, line:trimmedAddress.line,
      contact:trimmedAddress.phone, source:'saved', features:['general'],
      purpose:current?.purpose, mapPin:current?.mapPin,
    });
    const next = selectDemoAddress(saved, current?.id ?? 'checkout-'+(delivery.addresses.length+1));
    onDelivery(next);
    setAddress(trimmedAddress);
    setDraft(trimmedAddress);
    closeAddress();
  };
  const finish = () => {
    if (!resolved.length) return;
    if (!address) {
      setAddressOpen(true);
      return;
    }
    Keyboard.dismiss();
    setComplete(true);
  };

  if (complete) {
    return (
      <View style={s.screen} testID="preview-checkout-success">
        <PreviewHeader title="Preview complete" onBack={onFinish} />
        <ScrollView contentContainerStyle={s.successBody}>
          <View style={s.successIcon}><Feather name="check" size={35} color={colors.accent} /></View>
          <Text style={s.successEyebrow}>A LITTLE LOOK AHEAD</Text>
          <Text accessibilityRole="header" style={s.successTitle}>That’s the journey.</Text>
          <Text style={s.successMessage}>You explored the checkout design with {quantity} sample {quantity === 1 ? 'item' : 'items'}.</Text>
          <View style={s.successSummary}>
            <Text style={s.totalLabel}>Sample subtotal</Text>
            <Text style={s.totalValue}>{formatPreviewPrice(subtotal)}</Text>
          </View>
          <Text style={s.successReassurance}>No order was placed and no payment was taken.</Text>
        </ScrollView>
        <View style={[s.successFooter, { paddingBottom: Math.max(insets.bottom, 18) }]}>
          <Pressable testID="preview-checkout-done" accessibilityRole="button" onPress={onFinish} style={s.primaryButton}>
            <Text style={s.primaryButtonText}>Back to exploring</Text>
            <Feather name="arrow-right" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={s.screen} testID="preview-checkout-screen">
      <View style={s.screen} aria-hidden={addressOpen||voucherOpen} accessibilityElementsHidden={addressOpen||voucherOpen} importantForAccessibility={addressOpen||voucherOpen ? 'no-hide-descendants' : 'auto'}>
        <PreviewHeader title="Checkout preview" onBack={onBack} />
        {resolved.length ? (
          <>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.checkoutContent}>
              <Notice>Design preview · No order or payment</Notice>
              <Text style={s.sectionTitle}>Delivery address</Text>
              <Pressable
                testID="preview-address-open"
                accessibilityRole="button"
                accessibilityLabel={address ? 'Edit preview delivery address' : 'Add a sample delivery address'}
                onPress={() => setAddressOpen(true)}
                style={s.addressSummary}
              >
                <View style={s.addressIcon}><Feather name="map-pin" size={20} color={colors.accent} /></View>
                <View style={s.flex}>
                  <Text style={s.addressName}>{address?.name ?? 'Add a sample address'}</Text>
                  <Text style={s.addressText}>{address ? `${address.line}\n${address.city}` : 'Try the delivery details form.'}</Text>
                  {address && <Text style={s.addressText}>{address.phone}</Text>}
                </View>
                <Feather name={address ? 'edit-2' : 'plus'} size={18} color={colors.ink} />
              </Pressable>
              <View style={s.sectionDivider} />
              <View style={s.sectionTitleRow}>
                <Text style={s.sectionTitle}>Your selection</Text>
                <Text style={s.sectionCount}>{quantity} {quantity === 1 ? 'item' : 'items'}</Text>
              </View>
              {resolved.map(({ line, product, quantity: itemQuantity }) => (
                <View key={line.key} style={s.checkoutItem}>
                  <PreviewImage source={product.images[0]} style={s.checkoutImage} accessibilityLabel={product.title} />
                  <View style={s.flex}>
                    <Text style={s.checkoutItemTitle} numberOfLines={2}>{product.title}</Text>
                    {!!lineOptions(line, product) && <Text style={s.optionsText}>{lineOptions(line, product)}</Text>}
                    <Text style={s.checkoutItemQuantity}>Qty {itemQuantity} · {formatPreviewPrice(previewCartLineCents(product, {...line, quantity: itemQuantity}) / (100 * itemQuantity))} each</Text>
                    <Text style={s.checkoutItemTotal}>{formatPreviewPrice(previewCartLineCents(product, {...line, quantity: itemQuantity}) / 100)}</Text>
                  </View>
                </View>
              ))}
              <View style={s.sectionDivider} />
              <Text style={s.sectionTitle}>Summary</Text>
              <VoucherEntry groups={voucherGroups} value={voucherChoice} testID="preview-legacy-checkout-vouchers" onPress={()=>setVoucherOpen(true)}/>
              <View style={s.summaryRow}><Text style={s.summaryLabel}>Items before discount</Text><Text style={s.summaryValue}>{formatPreviewPrice(quote.gross/100)}</Text></View>
              {([{label:'Price reduction',value:quote.merchantSaving},{label:'Multi-item discount',value:quote.platformSaving},{label:'Shop vouchers',value:quote.coupon},{label:'Wantiss voucher',value:quote.wantiss}]).filter(row=>row.value>0).map(row=><View key={row.label} style={s.summaryRow}><Text style={s.summaryLabel}>{row.label}</Text><Text style={[s.summaryValue,{color:colors.accent}]}>−{formatPreviewPrice(row.value/100)}</Text></View>)}
              <View style={s.summaryRow}><Text style={s.summaryLabel}>Items after discounts</Text><Text style={s.summaryValue}>{formatPreviewPrice(subtotal)}</Text></View>
              <View style={s.summaryRow}><Text style={s.summaryLabel}>Delivery</Text><Text style={s.summaryMuted}>Not calculated</Text></View>
              <View style={s.checkoutNote}>
                <Feather name="info" size={16} color={colors.muted} />
                <Text style={s.checkoutNoteText}>Prices are samples. Delivery, payment, and order processing are not connected in this preview.</Text>
              </View>
            </ScrollView>
            <View style={[s.footer, { paddingBottom: Math.max(insets.bottom, 14) }]}>
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>Sample subtotal</Text>
                <Text style={s.totalValue}>{formatPreviewPrice(subtotal)}</Text>
              </View>
              <Pressable testID="preview-checkout-finish" accessibilityRole="button" onPress={finish} style={s.primaryButton}>
                <Text style={s.primaryButtonText}>Finish preview</Text>
                <Feather name="check" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </>
        ) : (
          <PreviewEmpty title="Nothing to preview yet" message="Add a sample product to try the checkout design." onAction={onBack} actionLabel="Go back" />
        )}
      </View>
      {voucherOpen?<PreviewVoucherSheet groups={voucherGroups} value={voucherChoice} onApply={value=>{onVoucherChoice(value);setVoucherOpen(false);}} onClose={()=>setVoucherOpen(false)}/>:null}
      {addressOpen && (
        <KeyboardAvoidingView style={[s.sheetLayer, { paddingTop: insets.top + 12 }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close address editor" onPress={closeAddress} style={s.backdrop} />
          <View testID="preview-address-sheet" style={[s.addressSheet, { paddingBottom: Math.max(insets.bottom, 14) }]} role="dialog" aria-modal accessibilityViewIsModal>
            <View style={s.sheetHandle} />
            <View style={s.sheetHeader}>
              <Text accessibilityRole="header" style={s.sheetTitle}>Delivery details</Text>
              <Pressable testID="preview-address-close" accessibilityRole="button" accessibilityLabel="Close address editor" onPress={closeAddress} style={s.sheetClose}>
                <Feather name="x" size={20} color={colors.ink} />
              </Pressable>
            </View>
            <ScrollView ref={addressScroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.addressForm}>
              <Text style={s.formHelp}>Choose an existing sample address or edit below. This session is not saved to your account.</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.addressSuggestions}>
                {visibleDemoAddresses(delivery).map(row => <Pressable key={row.id} testID={'preview-checkout-saved-address-'+row.id}
                  accessibilityRole="button" accessibilityLabel={'Use sample address in '+row.region}
                  onPress={() => {const selected=selectDemoAddress(delivery,row.id);onDelivery(selected);setAddress(fromDemoAddress(row));setDraft(fromDemoAddress(row));setErrors({});closeAddress();}}
                  style={s.addressSuggestion}><Feather name="map-pin" size={13} color={colors.accent}/><Text numberOfLines={1} style={s.sampleButtonText}>{row.region}</Text></Pressable>)}
              </ScrollView>
              <Pressable
                testID="preview-address-sample"
                accessibilityRole="button"
                onPress={() => { setDraft({ ...SAMPLE_ADDRESS }); setErrors({}); Keyboard.dismiss(); }}
                style={s.sampleButton}
              >
                <Feather name="zap" size={14} color={colors.accent} />
                <Text style={s.sampleButtonText}>Use sample details</Text>
              </Pressable>
              <Text style={s.fieldLabel}>Full name</Text>
              <TextInput
                testID="preview-address-name"
                accessibilityLabel="Full name"
                value={draft.name}
                onChangeText={value => editField('name', value)}
                placeholder="e.g. Alex Preview"
                placeholderTextColor={colors.muted}
                autoComplete="off"
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => phoneInput.current?.focus()}
                maxLength={80}
                style={[s.fieldInput, !!errors.name && s.fieldInvalid]}
              />
              {errors.name && <Text accessibilityRole="alert" style={s.fieldError}>{errors.name}</Text>}
              <Text style={s.fieldLabel}>Phone number</Text>
              <TextInput
                ref={phoneInput}
                testID="preview-address-phone"
                accessibilityLabel="Phone number"
                value={draft.phone}
                onChangeText={value => editField('phone', value)}
                placeholder="e.g. 0917 000 0000"
                placeholderTextColor={colors.muted}
                keyboardType="phone-pad"
                autoComplete="off"
                returnKeyType="next"
                onSubmitEditing={() => streetInput.current?.focus()}
                maxLength={25}
                style={[s.fieldInput, !!errors.phone && s.fieldInvalid]}
              />
              {errors.phone && <Text accessibilityRole="alert" style={s.fieldError}>{errors.phone}</Text>}
              <Text style={s.fieldLabel}>Street, building, or area</Text>
              <TextInput
                ref={streetInput}
                testID="preview-address-line"
                accessibilityLabel="Street, building, or area"
                value={draft.line}
                onChangeText={value => editField('line', value)}
                placeholder="House number, street, barangay"
                placeholderTextColor={colors.muted}
                autoComplete="off"
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => cityInput.current?.focus()}
                maxLength={180}
                style={[s.fieldInput, !!errors.line && s.fieldInvalid]}
              />
              {errors.line && <Text accessibilityRole="alert" style={s.fieldError}>{errors.line}</Text>}
              <Text style={s.fieldLabel}>City or municipality</Text>
              <TextInput
                ref={cityInput}
                testID="preview-address-city"
                accessibilityLabel="City or municipality"
                value={draft.city}
                onChangeText={value => editField('city', value)}
                placeholder="e.g. Quezon City"
                placeholderTextColor={colors.muted}
                autoComplete="off"
                autoCapitalize="words"
                returnKeyType="done"
                onSubmitEditing={saveAddress}
                maxLength={80}
                style={[s.fieldInput, !!errors.city && s.fieldInvalid]}
              />
              {errors.city && <Text accessibilityRole="alert" style={s.fieldError}>{errors.city}</Text>}
              <Text style={s.draftNotice}>Your draft stays here when you close this sheet.</Text>
            </ScrollView>
            <View style={s.addressActions}>
              <Pressable testID="preview-address-save" accessibilityRole="button" onPress={saveAddress} style={s.primaryButton}>
                <Text style={s.primaryButtonText}>Use this address</Text>
                <Feather name="check" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const useTheme=()=>useCommerceTheme(s,colors);
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1, minWidth: 0 },
  notice: { fontSize: 10, color: colors.muted, lineHeight: 16, paddingVertical: 12 },
  headerCount: { minWidth: 26, height: 26, borderRadius: 13, overflow: 'hidden', textAlign: 'center', lineHeight: 26, paddingHorizontal: 6, backgroundColor: colors.blush, color: colors.accent, fontSize: 11, fontWeight: '600' },
  cartContent: { paddingHorizontal: 16, paddingBottom: 20 },
  cartRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 18, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  cartImageButton: { width: 88, borderRadius: 12, overflow: 'hidden' },
  cartImage: { width: 88, height: 112, backgroundColor: colors.soft },
  sellerLabel: { fontSize: 9, color: colors.muted, letterSpacing: 0.3, marginBottom: 5 },
  productTitleButton: { paddingBottom: 3 },
  productTitle: { fontSize: 13, lineHeight: 19, fontWeight: '500', color: colors.ink },
  optionsText: { fontSize: 10, lineHeight: 16, color: colors.muted, marginTop: 3 },
  itemPrice: { fontSize: 16, fontWeight: '600', color: colors.ink, marginTop: 9 },
  cartControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, marginTop: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.soft, borderRadius: 10 },
  stepperButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 23, textAlign: 'center', fontSize: 12, color: colors.ink, fontWeight: '600' },
  removeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  cartAside: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingTop: 24, paddingBottom: 7 },
  asideText: { flex: 1, fontSize: 11, lineHeight: 17, color: colors.muted },
  footer: { paddingHorizontal: 18, paddingTop: 15, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, backgroundColor: colors.surface, gap: 15 },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  totalLabel: { fontSize: 12, color: colors.ink },
  totalDetail: { fontSize: 10, color: colors.muted, marginTop: 4 },
  totalValue: { fontSize: 22, color: colors.ink, fontWeight: '600', letterSpacing: -0.5 },
  primaryButton: { minHeight: 48, paddingHorizontal: 20, paddingVertical: 13, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 11, backgroundColor: colors.accent },
  primaryButtonText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  emptyState: { flex: 1, paddingHorizontal: 18 },
  checkoutContent: { paddingHorizontal: 18, paddingBottom: 23 },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: colors.ink, marginTop: 7, marginBottom: 13 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionCount: { fontSize: 11, color: colors.muted },
  addressSummary: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 9, minHeight: 74 },
  addressIcon: { width: 34, height: 38, justifyContent: 'center', alignItems: 'center' },
  addressName: { color: colors.ink, fontSize: 13, fontWeight: '500', lineHeight: 19 },
  addressText: { fontSize: 11, lineHeight: 18, color: colors.muted, marginTop: 3 },
  sectionDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginTop: 17, marginBottom: 18 },
  checkoutItem: { flexDirection: 'row', gap: 13, alignItems: 'flex-start', paddingVertical: 10 },
  checkoutImage: { width: 68, height: 83, borderRadius: 10, backgroundColor: colors.soft },
  checkoutItemTitle: { fontSize: 12, fontWeight: '500', color: colors.ink, lineHeight: 18 },
  checkoutItemQuantity: { fontSize: 10, color: colors.muted, marginTop: 6 },
  checkoutItemTotal: { color: colors.ink, fontSize: 14, fontWeight: '600', marginTop: 7 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 9 },
  summaryLabel: { fontSize: 12, color: colors.muted },
  summaryValue: { fontSize: 13, color: colors.ink, fontWeight: '500' },
  summaryMuted: { fontSize: 11, color: colors.muted },
  checkoutNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingTop: 19 },
  checkoutNoteText: { flex: 1, fontSize: 11, lineHeight: 18, color: colors.muted },
  sheetLayer: { ...StyleSheet.absoluteFill, zIndex: 20, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(18, 13, 23, 0.42)' },
  addressSheet: { maxHeight: '100%', flexShrink: 1, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
  sheetHandle: { height: 4, width: 34, backgroundColor: colors.line, borderRadius: 2, alignSelf: 'center', marginTop: 10 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 8, paddingTop: 2, paddingBottom: 2 },
  sheetTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  sheetClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  addressForm: { paddingHorizontal: 20, paddingBottom: 10 },
  formHelp: { fontSize: 11, lineHeight: 17, color: colors.muted, marginBottom: 8 },
  sampleButton: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', minHeight: 38, marginBottom: 6 },
  addressSuggestions: {flexDirection:'row',gap:8,paddingVertical:7},
  addressSuggestion: {flexDirection:'row',alignItems:'center',gap:5,minHeight:34,borderRadius:8,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,paddingHorizontal:10},
  sampleButtonText: { fontSize: 12, color: colors.accent, fontWeight: '500' },
  fieldLabel: { fontSize: 11, color: colors.ink, fontWeight: '500', marginTop: 10, marginBottom: 7 },
  fieldInput: { borderWidth: 1, borderColor: colors.line, borderRadius: 11, minHeight: 45, paddingVertical: 11, paddingHorizontal: 12, fontSize: 13, color: colors.ink, backgroundColor: colors.surface },
  fieldInvalid: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: 10, lineHeight: 15, marginTop: 5 },
  draftNotice: { color: colors.muted, fontSize: 10, lineHeight: 16, marginTop: 17, marginBottom: 3 },
  addressActions: { paddingHorizontal: 20, paddingTop: 12 },
  successBody: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 22 },
  successIcon: { width: 86, height: 86, borderRadius: 43, backgroundColor: colors.blush, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  successEyebrow: { color: colors.accent, fontSize: 9, letterSpacing: 1.8, fontWeight: '600', marginBottom: 12 },
  successTitle: { color: colors.ink, fontSize: 28, lineHeight: 35, fontWeight: '600', textAlign: 'center', letterSpacing: -0.6 },
  successMessage: { color: colors.muted, fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 13, maxWidth: 320 },
  successSummary: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 21, marginTop: 25, gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
  successReassurance: { color: colors.muted, fontSize: 11, lineHeight: 18, textAlign: 'center', marginTop: 20 },
  successFooter: { paddingHorizontal: 20, paddingTop: 14 },
});
