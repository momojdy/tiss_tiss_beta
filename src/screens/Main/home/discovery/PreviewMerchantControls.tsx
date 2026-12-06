import React from 'react';
import {Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ThinMenuIcon} from '../../../../shared/quickMenu/ThinMenuIcon';
import {primaryQuickActions, secondaryQuickActions, type QuickMenuAction} from '../../../../shared/quickMenu/menuContract';
import {type PreviewProduct} from './previewTypes';

export type MerchantMenuSection =
  'options' | 'why' | 'share' | 'poster' | 'account' | 'orders' | 'history' |
  'saved' | 'support' | 'feedback' | 'report' | 'audio' | 'notifications' |
  'wallet' | 'business' | 'dark' | null;

/** The three dots are rendered separately using Wantiss's shared floating button. */
export function PreviewMerchantHeader({product, context, following, cartCount, onBack, onShop, onFollow, onCart}: {
  product: PreviewProduct;
  context: string;
  following: boolean;
  cartCount: number;
  onBack: () => void;
  onShop: () => void;
  onFollow: () => void;
  onCart: () => void;
}) {
  const insets = useSafeAreaInsets();
  return <View testID="preview-merchant-header" style={[s.header, {height: insets.top + 54, paddingTop: insets.top}]}>
    <Pressable testID="preview-immersive-back" accessibilityRole="button" accessibilityLabel="Go back"
      onPress={onBack} style={s.headerIcon}>
      <MaterialCommunityIcons name="chevron-left" color="#fff" size={26}/>
    </Pressable>
    <Pressable testID="preview-merchant-profile" accessibilityRole="button"
      accessibilityLabel={`Visit ${product.sellerName} sample shop. ${context}`}
      onPress={onShop} style={s.identity}>
      <View style={s.avatar}><Text style={s.avatarText}>{product.sellerName.slice(0, 1)}</Text></View>
      <Text numberOfLines={1} style={s.sellerName}>{product.sellerName}</Text>
    </Pressable>
    <Pressable testID="preview-merchant-follow" accessibilityRole="button"
      accessibilityLabel={`${following ? 'Unfollow' : 'Follow'} ${product.sellerName} (preview)`}
      aria-pressed={following} accessibilityState={{selected: following}} onPress={onFollow}
      style={[s.followButton, following && s.following]}>
      <Text style={s.followText}>{following ? 'Following' : '+ Follow'}</Text>
    </Pressable>
    <View style={s.headerSpacer}/>
    <Pressable testID="preview-discovery-cart" accessibilityRole="button"
      accessibilityLabel={`Preview cart, ${cartCount} items`} onPress={onCart} style={s.headerIcon}>
      <MaterialCommunityIcons name="cart-outline" color="#fff" size={24}/>
      {cartCount > 0 ? <View style={s.count}><Text style={s.countText}>{cartCount > 99 ? '99+' : cartCount}</Text></View> : null}
    </Pressable>
  </View>;
}

export function PreviewMerchantMenu({section, product, kind, following, saved,
  onClose, onSection, onShop, onFollow, onSave, onCompare, onMessage, onCart, onExitHome,
}: {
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
  onMessage: () => void;
  onCart: () => void;
  onExitHome: () => void;
}) {
  const insets = useSafeAreaInsets();
  const {height} = useWindowDimensions();
  if (!section) return null;
  const closeThen = (action: () => void) => {onClose(); action();};
  const primaryAction = (action: QuickMenuAction) => {
    switch (action) {
      case 'home': closeThen(onExitHome); break;
      case 'messages': closeThen(onMessage); break;
      case 'notifications': onSection('notifications'); break;
      case 'wallet': onSection('wallet'); break;
      case 'saved': onSection('saved'); break;
      case 'orders': onSection('orders'); break;
      case 'activity': onSection('history'); break;
      case 'help': onSection('support'); break;
      case 'feedback': onSection('feedback'); break;
      case 'business': onSection('business'); break;
      case 'dark': onSection('dark'); break;
    }
  };
  const quickTile = ([key, label, icon]: readonly [QuickMenuAction, string, string], primary: boolean) =>
    <Pressable key={key} testID={`preview-quick-menu-${key}`} accessibilityRole="button"
      accessibilityLabel={label} onPress={() => primaryAction(key)}
      style={[s.quickTile, primary ? s.primaryTile : s.secondaryTile]}>
      {key === 'home' ?
        <View style={s.homeCircle}>
          <Image source={require('../../../../assets/icon.png')} accessible={false}
            style={s.homeImage} resizeMode="contain"/>
        </View> :
        <ThinMenuIcon name={icon} color="#8F337A"/>}
      {key !== 'home' ? <Text numberOfLines={2} style={s.quickText}>{label}</Text> : null}
    </Pressable>;
  const productTile = (label: string,
    icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'], action: () => void) =>
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={action}
      style={s.productTile} testID={`preview-product-option-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
      <View style={s.productIcon}>
        <MaterialCommunityIcons name={icon} color="#8F337A" size={24}/>
      </View>
      <Text numberOfLines={2} style={s.quickText}>{label}</Text>
    </Pressable>;
  const info: Record<Exclude<MerchantMenuSection, 'options' | null>, {title: string; description: string}> = {
    why: {title: 'Why this item?', description: kind === 'seller'
      ? 'These are deliberately created demo offers. This is not a live merchant-matching service.'
      : kind === 'similar' ? 'The sample product shares a category, but is not asserted to be an identical SKU.'
      : 'The continuous preview cycles through local demo listings; no production ranking is connected.'},
    share: {title: 'Share item', description: 'Sharing is a design preview. No link is copied or sent to another app.'},
    poster: {title: 'Save image', description: 'Image export is not connected in this preview; nothing has been saved.'},
    account: {title: 'My Account', description: 'Account changes are outside the sample shopping preview.'},
    orders: {title: 'My Orders', description: 'No real orders are created by this sample checkout.'},
    history: {title: 'Recent Activity', description: 'History is not synchronized with your account in preview mode.'},
    saved: {title: 'Saved items', description: 'Saved items can be browsed from Wantiss Favs. For this sample listing, use the bookmark button beneath the photo.'},
    support: {title: 'Help Center', description: 'Official support is not connected here. Use Messages for the sample seller conversation.'},
    feedback: {title: 'Feedback', description: 'No feedback is submitted from this local design preview.'},
    report: {title: 'Report listing', description: 'No moderation report is submitted by this sample menu.'},
    audio: {title: 'Sound', description: 'Sample images have no sound. Audio is available only for real eligible media.'},
    notifications: {title: 'Notifications', description: 'Live unread notifications are not available in the local preview.'},
    wallet: {title: 'Wallet', description: 'Wallet balances and payments are not connected in this design preview.'},
    business: {title: 'Business Space', description: 'Business Space does not use sample merchant data from this preview.'},
    dark: {title: 'Appearance', description: 'The feature theme remains unchanged in this preview. Change appearance through Wantiss settings.'},
  };
  const information = section === 'options' ? null : info[section];

  // Like the Arts & Lits detail menu, stay in the parent presentation layer:
  // a nested native Modal would compete with HomePreviewJourney's Modal.
  return <View testID="preview-merchant-menu" style={s.overlay} accessibilityViewIsModal>
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
      accessibilityLabel="Close quick menu" onPress={onClose}/>
    <View role="dialog" accessibilityLabel={information?.title ?? 'Wantiss quick menu'}
      style={[s.sheet, {paddingBottom: Math.max(18, insets.bottom + 12), maxHeight: height * .88}]}>
      <View style={s.handle}/>
      {information ? <>
        <Text style={s.title}>{information.title}</Text>
        <Text style={s.description}>{information.description}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to quick menu" onPress={() => onSection('options')}
          style={s.backAction}>
          <MaterialCommunityIcons name="arrow-left" size={18} color="#8F337A"/>
          <Text style={s.backText}>Back to options</Text>
        </Pressable>
      </> : <ScrollView bounces={false} showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" contentContainerStyle={s.menuContent}>
        <View style={s.primaryRow}>{primaryQuickActions.map(item => quickTile(item, true))}</View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          snapToInterval={76} decelerationRate="fast"
          contentContainerStyle={s.secondaryRow} accessibilityLabel="Wantiss feature shortcuts">
          {secondaryQuickActions.map(item => quickTile(item, false))}
        </ScrollView>
        <Text style={s.groupLabel}>This product</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.productRow} accessibilityLabel="Product actions">
          {productTile('Seller shop', 'storefront-outline', () => closeThen(onShop))}
          {productTile(following ? 'Unfollow' : 'Follow', 'account-plus-outline', () => closeThen(onFollow))}
          {productTile(saved ? 'Remove saved' : 'Save item', saved ? 'bookmark' : 'bookmark-outline', () => closeThen(onSave))}
          {kind !== 'seller' ? productTile('Other sellers', 'swap-horizontal', () => closeThen(onCompare)) : null}
          {productTile('Share item', 'share-variant-outline', () => onSection('share'))}
          {productTile('Why this item?', 'information-outline', () => onSection('why'))}
          {productTile('Report', 'flag-outline', () => onSection('report'))}
        </ScrollView>
      </ScrollView>}
      <Pressable testID="preview-share-cancel" accessibilityRole="button" accessibilityLabel="Cancel"
        onPress={onClose} style={s.cancel}>
        <Text style={s.cancelText}>Cancel</Text>
      </Pressable>
    </View>
  </View>;
}

const s = StyleSheet.create({
  header: {position: 'absolute', top: 0, left: 0, right: 0, zIndex: 12, elevation: 8,
    flexDirection: 'row', alignItems: 'center', paddingLeft: 7, paddingRight: 61, gap: 4,
    backgroundColor: 'rgba(38,22,37,0.28)'},
  headerIcon: {width: 34, height: 44, alignItems: 'center', justifyContent: 'center'},
  identity: {flexShrink: 1, minWidth: 65, maxWidth: 146, minHeight: 44,
    flexDirection: 'row', alignItems: 'center', gap: 5},
  avatar: {width: 27, height: 27, borderRadius: 14, backgroundColor: '#BF008E',
    alignItems: 'center', justifyContent: 'center'},
  avatarText: {fontSize: 12, fontWeight: '700', color: '#fff'},
  sellerName: {fontSize: 12, lineHeight: 17, color: '#fff', fontWeight: '600', flexShrink: 1},
  followButton: {minWidth: 55, minHeight: 29, paddingHorizontal: 5, alignItems: 'center',
    justifyContent: 'center', borderRadius: 6, borderWidth: 1, borderColor: '#F5D8E9'},
  following: {backgroundColor: 'rgba(191,0,142,0.55)'},
  followText: {fontSize: 10, fontWeight: '600', color: '#fff'},
  headerSpacer: {flex: 1, minWidth: 1},
  count: {position: 'absolute', top: 2, right: 0, minWidth: 14, height: 14,
    backgroundColor: '#BF008E', borderRadius: 7, paddingHorizontal: 2,
    justifyContent: 'center', alignItems: 'center'},
  countText: {color: '#fff', fontSize: 8, fontWeight: '700'},
  overlay: {...StyleSheet.absoluteFill, zIndex: 100, elevation: 30,
    justifyContent: 'flex-end', backgroundColor: 'rgba(12,8,25,0.45)'},
  sheet: {backgroundColor: 'rgba(251,237,245,0.97)',
    borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 12},
  handle: {width: 38, height: 4, borderRadius: 3, backgroundColor: '#B98BAE',
    alignSelf: 'center', marginBottom: 18},
  menuContent: {paddingBottom: 1},
  primaryRow: {flexDirection: 'row', paddingHorizontal: 12},
  secondaryRow: {paddingHorizontal: 12, paddingTop: 12, paddingBottom: 7},
  productRow: {paddingHorizontal: 12, paddingBottom: 8},
  quickTile: {alignItems: 'center', justifyContent: 'flex-start', minHeight: 78, gap: 8},
  primaryTile: {width: '20%', paddingHorizontal: 2},
  secondaryTile: {width: 76, paddingHorizontal: 2},
  quickText: {fontSize: 10, fontWeight: '600', color: '#6E4163', textAlign: 'center'},
  homeCircle: {width: 56, height: 56, borderRadius: 28, borderWidth: 1,
    borderColor: '#D8A4C1', overflow: 'hidden', alignItems: 'center', justifyContent: 'center'},
  homeImage: {width: 54, height: 54, borderRadius: 27},
  groupLabel: {fontSize: 10, color: '#96738D', fontWeight: '600', paddingHorizontal: 17,
    paddingTop: 11, paddingBottom: 8},
  productTile: {width: 76, alignItems: 'center', minHeight: 70, gap: 7},
  productIcon: {width: 46, height: 46, backgroundColor: '#fff', borderRadius: 23,
    alignItems: 'center', justifyContent: 'center'},
  title: {fontSize: 14, fontWeight: '600', color: '#483047', marginHorizontal: 16, marginBottom: 10},
  description: {fontSize: 12, lineHeight: 19, marginHorizontal: 16, marginBottom: 12, color: '#785D74'},
  backAction: {minHeight: 40, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 7},
  backText: {fontSize: 12, color: '#8F337A', fontWeight: '600'},
  cancel: {marginHorizontal: 16, marginTop: 13, minHeight: 46, padding: 12,
    backgroundColor: '#fff', borderRadius: 14, borderColor: '#E7C2D8', borderWidth: 1,
    alignItems: 'center', justifyContent: 'center'},
  cancelText: {fontSize: 13, color: '#713D62', fontWeight: '700'},
});
