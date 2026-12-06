import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {type PreviewProduct} from './previewTypes';

export type MerchantMenuSection = 'options' | 'why' | 'share' | 'poster' | 'account' | 'orders' | 'history' | 'saved' | 'support' | 'feedback' | 'report' | 'audio' | null;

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
  return <View testID="preview-merchant-header" style={[s.header, {height: insets.top + 54, paddingTop: insets.top}]}>
    <Pressable testID="preview-immersive-back" accessibilityRole="button" accessibilityLabel="Go back"
      onPress={onBack} style={s.headerIcon}><MaterialCommunityIcons name="chevron-left" color="#fff" size={26}/></Pressable>
    <Pressable testID="preview-merchant-profile" accessibilityRole="button" accessibilityLabel={`Visit ${product.sellerName} sample shop. ${context}`}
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
    <Pressable testID="preview-discovery-more" accessibilityRole="button" accessibilityLabel="More product options"
      aria-expanded={menuOpen} accessibilityState={{expanded: menuOpen}} onPress={onMore} style={s.headerIcon}>
      <MaterialCommunityIcons name="dots-horizontal" size={25} color="#fff"/>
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
  if (!section) return null;

  const changePanel = (next: MerchantMenuSection) => onSection(next);
  const closeThen = (action: () => void) => {onClose(); action();};
  const iconShortcut = (label: string, icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'],
    action: () => void, highlighted = false) =>
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={action}
      style={s.shortcut} testID={`preview-utility-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
      <View style={[s.shortcutIcon, highlighted && s.highlighted]}>
        <MaterialCommunityIcons name={icon} color={highlighted ? '#fff' : '#4A3D4C'} size={23}/>
      </View>
      <Text numberOfLines={2} style={s.shortcutText}>{label}</Text>
    </Pressable>;
  const copyPreviewInfo = 'The design preview is not publicly shared. No link was copied, and no messages were sent.';
  const info: Record<Exclude<MerchantMenuSection, null | 'options'>, {title: string; description: string}> = {
    why: {title: 'Why this item?', description: kind === 'seller'
      ? 'This is a deliberately cloned sample listing from another demo merchant. No real SKU-matching service is connected.'
      : kind === 'similar' ? 'This sample product shares the previous product category. It is not claimed to be an identical SKU.'
      : 'This continuous feed reuses sample products. No personalized recommendations or external search is connected.'},
    share: {title: 'Share preview', description: copyPreviewInfo},
    poster: {title: 'Save poster', description: 'Image export is not connected in this design preview. No image was saved.'},
    account: {title: 'Account', description: 'Account navigation is represented here for layout review. The preview does not access account settings.'},
    orders: {title: 'My orders', description: 'No orders are placed by this design preview. Existing commerce orders are not accessed.'},
    history: {title: 'Browsing history', description: 'This is a local discovery preview. Permanent browsing history is not stored.'},
    saved: {title: 'My saved items', description: 'Use the star beneath each product to save or unsave it in this local preview. No account favorites are modified.'},
    support: {title: 'Official customer service', description: 'Official support is not connected in this preview. For the sample seller conversation, use Messages.'},
    feedback: {title: 'Feedback', description: 'This preview does not submit feedback to an administrator.'},
    report: {title: 'Report listing', description: 'This is a sample item. No report has been sent to a moderation system.'},
    audio: {title: 'Sound control', description: 'The product preview contains still images and has no audio output to control.'},
  };
  const panel = section === 'options' ? null : info[section];

  return <View testID="preview-merchant-menu" style={s.overlay} accessibilityViewIsModal>
    <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button"
      accessibilityLabel="Dismiss share options" onPress={onClose}/>
    <View role="dialog" accessibilityLabel={panel ? panel.title : 'Share and more options'}
      style={[s.sheet, {paddingBottom: Math.max(insets.bottom + 8, 18)}]}>
      {panel ? <>
        <Text style={s.heading}>{panel.title}</Text>
        <Text style={s.description}>{panel.description}</Text>
        <Pressable accessibilityRole="button" onPress={() => changePanel('options')} style={s.inlineBack}>
          <MaterialCommunityIcons name="arrow-left" size={17} color="#BF008E"/>
          <Text style={s.inlineBackText}>Back to options</Text>
        </Pressable>
      </> : <>
        <Text style={s.heading}>Share to</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.shortcutRow} accessibilityLabel="Share shortcuts and sample recipients">
          {iconShortcut('Copy link', 'link-variant', () => changePanel('share'), true)}
          {iconShortcut('Save poster', 'download-outline', () => changePanel('poster'), true)}
          {['Sample A', 'Sample B', 'Sample C'].map((name, idx) =>
            <Pressable key={name} accessibilityRole="button" accessibilityLabel={`Share with ${name} (demo)`}
              onPress={() => changePanel('share')} style={s.shortcut}>
              <View style={[s.demoRecipient, idx === 1 && s.demoRecipientAlt]}>
                <Text style={s.recipientText}>{name.slice(-1)}</Text>
              </View>
              <Text numberOfLines={1} style={s.shortcutText}>{name}</Text>
            </Pressable>)}
        </ScrollView>
        <View style={s.rule}/>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.shortcutRow} accessibilityLabel="Navigation shortcuts">
          {iconShortcut('Messages', 'message-outline', () => closeThen(onMessage))}
          {iconShortcut('Home', 'home-outline', () => closeThen(onExitHome))}
          {iconShortcut('Me', 'account-outline', () => changePanel('account'))}
          {iconShortcut('Cart', 'cart-outline', () => closeThen(onCart))}
          {iconShortcut('Orders', 'clipboard-text-outline', () => changePanel('orders'))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.shortcutRow} accessibilityLabel="Additional utilities">
          {iconShortcut('History', 'history', () => changePanel('history'))}
          {iconShortcut('Favorites', 'star-outline', () => changePanel('saved'))}
          {iconShortcut('Customer service', 'headset', () => changePanel('support'))}
          {iconShortcut('Feedback', 'comment-edit-outline', () => changePanel('feedback'))}
          {iconShortcut('Report', 'flag-outline', () => changePanel('report'))}
          {iconShortcut('Sound', 'volume-high', () => changePanel('audio'))}
          {iconShortcut('Visit seller shop', 'storefront-outline', () => closeThen(onShop))}
          {iconShortcut(following ? 'Unfollow' : 'Follow', 'account-plus-outline', () => closeThen(onFollow))}
          {iconShortcut(saved ? 'Remove saved item' : 'Save this item', 'star-outline', () => closeThen(onSave))}
          {kind !== 'seller' ? iconShortcut('Compare sellers', 'swap-horizontal', () => closeThen(onCompare)) : null}
          {iconShortcut('Why this item?', 'information-outline', () => changePanel('why'))}
        </ScrollView>
      </>}
      <Pressable testID="preview-share-cancel" accessibilityRole="button" accessibilityLabel="Cancel"
        onPress={onClose} style={s.cancel}><Text style={s.cancelText}>Cancel</Text></Pressable>
    </View>
  </View>;
}

const s = StyleSheet.create({
  header: {position: 'absolute', top: 0, left: 0, right: 0, zIndex: 12, elevation: 8,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 7, gap: 4,
    backgroundColor: 'rgba(38,22,37,0.28)'},
  headerIcon: {width: 34, height: 44, alignItems: 'center', justifyContent: 'center'},
  identity: {flexShrink: 1, minWidth: 65, maxWidth: 146, minHeight: 44,
    flexDirection: 'row', alignItems: 'center', gap: 5},
  avatar: {width: 27, height: 27, borderRadius: 14, backgroundColor: '#BF008E',
    justifyContent: 'center', alignItems: 'center'},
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
  overlay: {...StyleSheet.absoluteFill, zIndex: 60, elevation: 20, justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.46)'},
  sheet: {backgroundColor: '#F6F2F7', borderTopLeftRadius: 22, borderTopRightRadius: 22,
    paddingTop: 15, maxHeight: '85%'},
  heading: {fontSize: 13, fontWeight: '600', color: '#423946', marginHorizontal: 18, marginBottom: 10},
  shortcutRow: {paddingHorizontal: 11, paddingBottom: 14, gap: 7, alignItems: 'flex-start'},
  shortcut: {width: 70, alignItems: 'center', gap: 6},
  shortcutIcon: {width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center'},
  highlighted: {backgroundColor: '#BF008E'},
  shortcutText: {fontSize: 9.5, lineHeight: 12, color: '#716A73', textAlign: 'center'},
  demoRecipient: {width: 42, height: 42, backgroundColor: '#E4C2D9', borderRadius: 21,
    justifyContent: 'center', alignItems: 'center'},
  demoRecipientAlt: {backgroundColor: '#EBD1A9'},
  recipientText: {color: '#6A3658', fontSize: 15, fontWeight: '700'},
  rule: {height: StyleSheet.hairlineWidth, backgroundColor: '#E2D9E4', marginHorizontal: 16, marginBottom: 12},
  description: {fontSize: 13, lineHeight: 20, color: '#655867', marginHorizontal: 18, marginBottom: 14},
  inlineBack: {minHeight: 42, flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 18},
  inlineBackText: {fontSize: 12, color: '#BF008E'},
  cancel: {height: 47, marginHorizontal: 12, marginTop: 4, borderRadius: 25,
    justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff'},
  cancelText: {fontWeight: '600', fontSize: 13, color: '#352638'},
});
