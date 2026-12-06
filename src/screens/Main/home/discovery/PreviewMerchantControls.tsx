import React from 'react';
import {Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {type PreviewProduct} from './previewTypes';

export type MerchantMenuSection = 'options' | 'why' | 'share' | 'report' | null;

export function PreviewMerchantHeader({product, context, following, cartCount, menuOpen, onBack, onShop, onFollow, onCart, onMore}: {
  product: PreviewProduct;
  context: string;
  following: boolean;
  cartCount: number;
  menuOpen: boolean;
  onBack: () => void;
  onShop: () => void;
  onFollow: () => void;
  onCart: () => void;
  onMore: () => void;
}) {
  const insets = useSafeAreaInsets();
  return <View testID="preview-merchant-header" style={[s.header, {height: 54 + insets.top, paddingTop: insets.top}]}>
    <Pressable testID="preview-immersive-back" accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} style={s.iconButton}>
      <MaterialCommunityIcons name="chevron-left" size={26} color="#352638"/>
    </Pressable>
    <Pressable testID="preview-merchant-profile" accessibilityRole="button" accessibilityLabel={`Visit ${product.sellerName} sample shop`}
      onPress={onShop} style={s.identity}>
      <View style={s.avatar}><Text style={s.avatarText}>{product.sellerName.slice(0, 1)}</Text></View>
      <View style={s.identityText}>
        <Text numberOfLines={1} style={s.sellerName}>{product.sellerName}</Text>
        <Text numberOfLines={1} style={s.context}>{context}</Text>
      </View>
    </Pressable>
    <Pressable testID="preview-merchant-follow" accessibilityRole="button"
      accessibilityLabel={`${following ? 'Unfollow' : 'Follow'} ${product.sellerName} (preview)`}
      aria-pressed={following} accessibilityState={{selected: following}}
      onPress={onFollow} style={[s.followButton, following && s.following]}>
      <Text style={s.followText}>{following ? 'Following' : '+ Follow'}</Text>
    </Pressable>
    <Pressable testID="preview-discovery-cart" accessibilityRole="button" accessibilityLabel={`Preview cart, ${cartCount} items`}
      onPress={onCart} style={s.iconButton}>
      <MaterialCommunityIcons name="cart-outline" size={22} color="#352638"/>
      {cartCount > 0 ? <View style={s.count}><Text style={s.countText}>{cartCount > 99 ? '99+' : cartCount}</Text></View> : null}
    </Pressable>
    <Pressable testID="preview-discovery-more" accessibilityRole="button" accessibilityLabel="More product options"
      aria-expanded={menuOpen} accessibilityState={{expanded: menuOpen}}
      onPress={onMore} style={s.iconButton}>
      <MaterialCommunityIcons name="dots-horizontal" size={25} color="#352638"/>
    </Pressable>
  </View>;
}

export function PreviewMerchantMenu({section, product, kind, following, saved, onClose, onSection, onShop, onFollow, onSave, onCompare}: {
  section: MerchantMenuSection;
  product: PreviewProduct;
  kind: 'seller' | 'similar' | 'showcase' | 'explore';
  following: boolean;
  saved: boolean;
  onClose: () => void;
  onSection: (section: MerchantMenuSection) => void;
  onShop: () => void;
  onFollow: () => void;
  onSave: () => void;
  onCompare: () => void;
}) {
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  if (!section) return null;
  const moreOption = (label: string, icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'], action: () => void) =>
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={action} style={s.option}>
      <MaterialCommunityIcons name={icon} size={17} color="#5F4A62"/>
      <Text style={s.optionText}>{label}</Text>
      <MaterialCommunityIcons name="chevron-right" size={14} color="#9A8B98"/>
    </Pressable>;
  const message = section === 'why' ? kind === 'seller'
    ? 'This is a manually created demo merchant offer for the same sample item. No real merchant matching or inventory is connected.'
    : kind === 'similar'
      ? 'This is another demo product in the same category, not an identical SKU or seller offer.'
      : 'The continuous feed reuses the local sample catalogue. No ranking or personalization service is connected.'
    : section === 'share'
      ? 'This is a visual preview. Nothing has been copied, sent or posted to another app.'
      : 'This is a visual preview. No report has been sent to an administrator.';
  const heading = section === 'why' ? 'About this recommendation'
    : section === 'share' ? 'Share preview'
    : section === 'report' ? 'Report preview' : 'More options';
  const closeThen = (action: () => void) => {onClose(); action();};
  return <View testID="preview-merchant-menu" style={s.overlay} accessibilityViewIsModal>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss more options" onPress={onClose} style={StyleSheet.absoluteFill}/>
    <View role="dialog" accessibilityLabel={heading} style={[s.panel, {top: insets.top + 54, width: Math.min(width - 20, 280)}]}>
      <Text style={s.heading}>{heading}</Text>
      {section === 'options' ? <>
        {moreOption('Visit seller shop', 'storefront-outline', () => closeThen(onShop))}
        {moreOption(following ? 'Unfollow seller' : 'Follow seller', 'account-plus-outline', () => closeThen(onFollow))}
        {moreOption(saved ? 'Remove saved item' : 'Save this item', saved ? 'heart' : 'heart-outline', () => closeThen(onSave))}
        {kind !== 'seller' ? moreOption('Compare sellers', 'swap-horizontal', () => closeThen(onCompare)) : null}
        {moreOption('Why this item?', 'information-outline', () => onSection('why'))}
        {moreOption('Share item', 'share-variant-outline', () => onSection('share'))}
        {moreOption('Report listing', 'flag-outline', () => onSection('report'))}
      </> : <>
        <Text style={s.description}>{message}</Text>
        {moreOption('Back to options', 'arrow-left', () => onSection('options'))}
        {moreOption('Close', 'close', onClose)}
      </>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  header: {backgroundColor: '#fff', flexDirection: 'row', gap: 3, alignItems: 'center', paddingHorizontal: 7, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#EDE5E9'},
  iconButton: {width: 35, height: 44, justifyContent: 'center', alignItems: 'center'},
  identity: {flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', height: 44, gap: 5},
  avatar: {width: 27, height: 27, borderRadius: 14, backgroundColor: '#FBEAF0', justifyContent: 'center', alignItems: 'center'},
  avatarText: {color: '#BF008E', fontWeight: '700', fontSize: 12},
  identityText: {flex: 1, minWidth: 0},
  sellerName: {fontSize: 12, color: '#352638', fontWeight: '600'},
  context: {fontSize: 9, color: '#716A73'},
  followButton: {minWidth: 57, minHeight: 28, borderRadius: 6, borderWidth: 1, borderColor: '#BF008E', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4},
  following: {backgroundColor: '#FBEAF0'},
  followText: {color: '#BF008E', fontSize: 9, fontWeight: '600'},
  count: {position: 'absolute', right: 0, top: 2, minWidth: 14, height: 14, borderRadius: 7, backgroundColor: '#BF008E', paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center'},
  countText: {fontSize: 8, fontWeight: '700', color: '#fff'},
  overlay: {...StyleSheet.absoluteFillObject, zIndex: 60, elevation: 10},
  panel: {position: 'absolute', right: 9, backgroundColor: '#fff', borderWidth: StyleSheet.hairlineWidth, borderColor: '#EDE5E9', borderRadius: 10, paddingVertical: 10, shadowColor: '#352638', shadowRadius: 10, shadowOpacity: 0.16, shadowOffset: {width: 0, height: 5}, elevation: 12},
  heading: {fontSize: 13, fontWeight: '600', color: '#352638', marginHorizontal: 14, marginBottom: 7},
  option: {minHeight: 43, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13},
  optionText: {flex: 1, color: '#352638', fontSize: 12},
  description: {fontSize: 12, lineHeight: 18, color: '#716A73', paddingHorizontal: 14, marginBottom: 8},
});
