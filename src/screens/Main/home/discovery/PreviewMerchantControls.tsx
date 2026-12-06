import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {type PreviewProduct} from './previewTypes';

export type MerchantMenuSection =
  'options' | 'expanded' | 'why' | 'share' | 'poster' | 'account' | 'orders' | 'history' |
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
  const [expandedContacts, setExpandedContacts] = React.useState(false);
  if (!section) return null;
  const closeThen = (action: () => void) => {onClose(); action();};
  const recipients = ['Sample A', 'Sample B', 'Sample C', 'Sample D', 'Sample E'];
  const shortcut = (label: string, icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'],
    onPress: () => void, accent = false) => <Pressable key={label} testID={`preview-share-shortcut-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
    accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.shareShortcut}>
    <View style={[s.shareCircle, accent && s.shareCircleAccent]}>
      <MaterialCommunityIcons name={icon} size={24} color={accent ? '#FFF' : '#513B54'}/>
    </View>
    <Text numberOfLines={2} style={s.shareLabel}>{label}</Text>
  </Pressable>;
  const recipient = (label: string) => <Pressable key={label} accessibilityRole="button"
    accessibilityLabel={`Share to ${label} (preview)`}
    onPress={() => onSection('share')} style={s.shareShortcut}>
    <View style={s.sampleAvatar}><Text style={s.sampleInitial}>{label.slice(-1)}</Text></View>
    <Text numberOfLines={1} style={s.shareLabel}>{label}</Text>
  </Pressable>;
  const info: Record<Exclude<MerchantMenuSection, 'options' | 'expanded' | null>, {title: string; description: string}> = {
    why: {title: 'Why this item?', description: kind === 'seller'
      ? 'This is a manually created demo seller listing; no SKU matching backend is connected.'
      : 'Recommendations use local sample categories, not a production ranking engine.'},
    share: {title: 'Share preview', description: 'No link or product has been sent to another account. Sharing is a design preview.'},
    poster: {title: 'Save picture', description: 'Exporting a product image is not connected. No image was saved.'},
    account: {title: 'Account', description: 'Account navigation is not part of this sample preview.'},
    orders: {title: 'Orders', description: 'No real orders are accessed here.'},
    history: {title: 'Browsing history', description: 'This preview does not store permanent browsing history.'},
    saved: {title: 'Saved products', description: 'Use the bookmark beneath the product to save it to the local preview.'},
    support: {title: 'Customer service', description: 'Official customer service is not connected. The Message action opens demo seller chat.'},
    feedback: {title: 'Feedback', description: 'Nothing has been submitted.'},
    report: {title: 'Report', description: 'No moderation report has been submitted.'},
    audio: {title: 'Sound', description: 'Sample product images contain no sound.'},
    notifications: {title: 'Notifications', description: 'No live notifications are available in preview.'},
    wallet: {title: 'Wallet', description: 'Payment account data is not accessed.'},
    business: {title: 'Business space', description: 'This preview is limited to consumer shopping.'},
    dark: {title: 'Appearance', description: 'Existing Wantiss appearance is preserved.'},
  };
  const information = section !== 'options' && section !== 'expanded' ? info[section] : null;
  return <View testID="preview-merchant-menu" style={s.overlay} accessibilityViewIsModal>
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss sharing options"
      onPress={onClose}/>
    <View role="dialog" accessibilityLabel={information?.title ?? (section === 'expanded' ? 'More sharing options' : 'Share to')}
      style={[s.shareSheet, {paddingBottom: Math.max(15, insets.bottom + 6), maxHeight: height * 0.88}]}>
      {section === 'expanded' ? <>
        <View style={s.handle}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shareRow}>
          {shortcut('Copy link', 'link-variant', () => onSection('share'), true)}
          {shortcut('Save image', 'download-outline', () => onSection('poster'), true)}
          {shortcut('Share page', 'qrcode', () => onSection('share'), true)}
          {shortcut('SMS', 'message-text-outline', () => onSection('share'), true)}
        </ScrollView>
        <View style={s.separator}/>
        <View style={s.friendTitle}><Text style={s.sectionTitle}>Share with friends</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Show more sample contacts"
            onPress={() => setExpandedContacts(!expandedContacts)}>
            <Text style={s.moreContacts}>{expandedContacts ? 'Less' : 'Add friends  ›'}</Text>
          </Pressable>
        </View>
        <ScrollView style={s.contactsScroll} showsVerticalScrollIndicator={false}>
          {(expandedContacts ? [...recipients, 'Sample F', 'Sample G'] : recipients.slice(0, 3)).map(name =>
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Share with ${name} (preview)`}
              onPress={() => onSection('share')} style={s.friendEntry}>
              <View style={s.smallAvatar}><Text style={s.sampleInitial}>{name.slice(-1)}</Text></View>
              <Text style={s.friendName}>{name}</Text>
              <MaterialCommunityIcons name="share-outline" size={21} color="#493849"/>
              <Text style={s.friendShare}>Share</Text>
            </Pressable>)}
        </ScrollView>
        <Pressable testID="preview-share-back" accessibilityRole="button" accessibilityLabel="Back to share options"
          onPress={() => onSection('options')} style={s.backShare}>
          <Text style={s.backShareText}>Back to options</Text>
        </Pressable>
      </> : information ? <>
        <Text style={s.sectionTitle}>{information.title}</Text>
        <Text style={s.description}>{information.description}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to share options"
          onPress={() => onSection('options')} style={s.backShare}><Text style={s.backShareText}>Back to options</Text></Pressable>
      </> : <>
        <Text style={s.sectionTitle}>Share to</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shareRow}
          accessibilityLabel="Sharing shortcuts and recipients">
          {shortcut('Copy link', 'link-variant', () => onSection('share'), true)}
          {shortcut('Save poster', 'download-outline', () => onSection('poster'), true)}
          {recipients.map(recipient)}
          {shortcut('More', 'dots-horizontal', () => onSection('expanded'))}
        </ScrollView>
        <View style={s.separator}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shareRow}
          accessibilityLabel="Navigation shortcuts">
          {shortcut('Messages', 'message-outline', () => closeThen(onMessage))}
          {shortcut('Home', 'home-outline', () => closeThen(onExitHome))}
          {shortcut('My Wantiss', 'account-circle-outline', () => onSection('account'))}
          {shortcut('Cart', 'cart-outline', () => closeThen(onCart))}
          {shortcut('Orders', 'clipboard-text-outline', () => onSection('orders'))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shareRow}
          accessibilityLabel="More product utilities">
          {shortcut('History', 'history', () => onSection('history'))}
          {shortcut('Saved', 'bookmark-outline', () => onSection('saved'))}
          {shortcut('Customer service', 'headset', () => onSection('support'))}
          {shortcut('Feedback', 'comment-edit-outline', () => onSection('feedback'))}
          {shortcut('Report', 'alert-outline', () => onSection('report'))}
          {shortcut('Sound', 'volume-high', () => onSection('audio'))}
          {shortcut('Seller shop', 'storefront-outline', () => closeThen(onShop))}
          {shortcut(following ? 'Unfollow' : 'Follow', 'account-plus-outline', () => closeThen(onFollow))}
          {shortcut(saved ? 'Remove saved' : 'Save item', 'bookmark-outline', () => closeThen(onSave))}
          {kind !== 'seller' ? shortcut('Other sellers', 'swap-horizontal', () => closeThen(onCompare)) : null}
          {shortcut('Why this item?', 'information-outline', () => onSection('why'))}
        </ScrollView>
      </>}
      <Pressable testID="preview-share-cancel" accessibilityRole="button" accessibilityLabel="Cancel"
        onPress={onClose} style={s.shareCancel}><Text style={s.shareCancelText}>Cancel</Text></Pressable>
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
    justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.48)'},
  shareSheet: {backgroundColor: '#F6F2F7', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    paddingTop: 16, maxHeight: '88%'},
  handle: {width: 38, height: 5, borderRadius: 4, backgroundColor: '#C6BBC4',
    alignSelf: 'center', marginBottom: 20},
  sectionTitle: {fontSize: 14, color: '#594859', paddingHorizontal: 17, fontWeight: '600', marginBottom: 16},
  shareRow: {paddingHorizontal: 12, gap: 7, paddingBottom: 18, alignItems: 'flex-start'},
  shareShortcut: {width: 70, alignItems: 'center', gap: 7},
  shareCircle: {width: 46, height: 46, backgroundColor: '#fff', borderRadius: 23,
    alignItems: 'center', justifyContent: 'center'},
  shareCircleAccent: {backgroundColor: '#BF008E'},
  shareLabel: {fontSize: 10, lineHeight: 13, textAlign: 'center', color: '#8A798A'},
  sampleAvatar: {width: 46, height: 46, borderRadius: 23, backgroundColor: '#E8D5E2',
    alignItems: 'center', justifyContent: 'center'},
  smallAvatar: {width: 43, height: 43, borderRadius: 22, backgroundColor: '#E8D5E2',
    alignItems: 'center', justifyContent: 'center'},
  sampleInitial: {fontSize: 16, color: '#774B70', fontWeight: '600'},
  separator: {height: StyleSheet.hairlineWidth, backgroundColor: '#DDD4DC', marginHorizontal: 13, marginBottom: 12},
  shareCancel: {height: 48, marginHorizontal: 12, borderRadius: 24, marginTop: 12,
    backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center'},
  shareCancelText: {color: '#352638', fontWeight: '600', fontSize: 14},
  friendTitle: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingRight: 17},
  moreContacts: {fontSize: 11, color: '#977E93'},
  contactsScroll: {flexGrow: 0, maxHeight: 310, marginHorizontal: 15},
  friendEntry: {minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 13},
  friendName: {flex: 1, fontSize: 13, color: '#433A45'},
  friendShare: {fontSize: 11, color: '#433A45'},
  description: {fontSize: 12, lineHeight: 19, marginHorizontal: 18, color: '#785D74'},
  backShare: {height: 38, marginHorizontal: 17, justifyContent: 'center'},
  backShareText: {color: '#BF008E', fontSize: 12, fontWeight: '600'},
});
