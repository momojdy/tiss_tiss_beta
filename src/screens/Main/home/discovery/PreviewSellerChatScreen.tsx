import React, {useState} from 'react';
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PreviewHeader, PreviewImage, colors} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct} from './previewTypes';

/** Consumer-only seller conversation mock. No messages are transmitted or stored. */
export function PreviewSellerChatScreen({product, context = 'product', onBack, onShop, onProduct}: {
  product: PreviewProduct;
  context?: 'product' | 'shop';
  onBack: () => void;
  onShop: (sellerId: string) => void;
  onProduct: (productId: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const prompts = context === 'shop' ? ['Can you help with an order?', 'What is your shop policy?', 'What products are available?'] : ['Is this available?', 'What is the delivery time?', 'Can I see more photos?'];
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    testID="preview-seller-chat-screen" style={s.screen}>
    <PreviewHeader title={product.sellerName} onBack={onBack}>
      <Pressable accessibilityRole="button" accessibilityLabel="Visit seller shop" onPress={() => onShop(product.sellerId)}
        style={s.shop}><MaterialCommunityIcons name="storefront-outline" size={21} color={colors.accent}/></Pressable>
    </PreviewHeader>
    <ScrollView keyboardShouldPersistTaps="handled" style={s.body}
      contentContainerStyle={[s.bodyContent, {paddingBottom: 22}]}>
      <Text style={s.demo}>{context === 'shop' ? 'SHOP SUPPORT' : 'PRODUCT INQUIRY'} · DESIGN PREVIEW</Text>
      <View style={s.bubble}><Text style={s.bubbleText}>Hi! Welcome to {product.sellerName}. This conversation is a sample. No messages are sent.</Text></View>
      {context === 'product' ? <Pressable accessibilityRole="button" accessibilityLabel={`View ${product.title}`}
        onPress={() => onProduct(product.id)} style={s.productCard}>
        <PreviewImage source={product.images[0]} style={s.photo}/>
        <View style={s.productText}>
          <Text numberOfLines={2} style={s.title}>{product.title}</Text>
          <Text style={s.price}>{formatPreviewPrice(product.price)}</Text>
          <Text style={s.note}>Sample product context · not sent</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted}/>
      </Pressable> : null}
      <Text style={s.heading}>Quick questions</Text>
      <View style={s.promptList}>{prompts.map(text => <Pressable key={text}
        accessibilityRole="button" accessibilityLabel={`Compose ${text}`}
        onPress={() => {setDraft(text); setNotice('');}} style={s.prompt}>
        <Text style={s.promptText}>{text}</Text>
      </Pressable>)}</View>
      {notice ? <Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text> : null}
    </ScrollView>
    <View style={[s.composer, {paddingBottom: Math.max(10, insets.bottom)}]}>
      <TextInput testID="preview-chat-draft" style={s.input} placeholder="Message the seller…"
        placeholderTextColor={colors.muted} value={draft} onChangeText={setDraft}
        accessibilityLabel="Draft a message to the seller" multiline maxLength={400}/>
      <Pressable testID="preview-chat-send" accessibilityRole="button" accessibilityLabel="Preview sending message"
        onPress={() => setNotice(draft.trim() ? 'Preview only — your message was not sent.' : 'Type a message first.')}
        style={s.send}><MaterialCommunityIcons name="send" size={20} color="#fff"/></Pressable>
    </View>
  </KeyboardAvoidingView>;
}

const s = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#FFF'},
  shop: {width: 44, height: 44, justifyContent: 'center', alignItems: 'center'},
  body: {flex: 1},
  bodyContent: {paddingHorizontal: 16, paddingTop: 22, gap: 14},
  demo: {fontSize: 10, color: colors.accent, fontWeight: '600', letterSpacing: 0.5},
  bubble: {alignSelf: 'flex-start', maxWidth: '90%', backgroundColor: '#F6F0F3', borderRadius: 14, padding: 12},
  bubbleText: {fontSize: 13, lineHeight: 19, color: colors.ink},
  productCard: {flexDirection: 'row', alignItems: 'center', gap: 11, borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, padding: 9},
  photo: {width: 62, height: 62, borderRadius: 6},
  productText: {flex: 1, gap: 4},
  title: {fontSize: 12, color: colors.ink, fontWeight: '600'},
  price: {fontSize: 14, fontWeight: '700', color: colors.accent},
  note: {fontSize: 10, color: colors.muted},
  heading: {fontSize: 12, fontWeight: '600', color: colors.ink, marginTop: 5},
  promptList: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  prompt: {paddingVertical: 8, paddingHorizontal: 11, borderRadius: 18,
    backgroundColor: colors.pink},
  promptText: {fontSize: 11, color: colors.accent},
  notice: {color: colors.accent, fontSize: 12, lineHeight: 18},
  composer: {flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingHorizontal: 10, gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, backgroundColor: '#FFF'},
  input: {flex: 1, minHeight: 42, maxHeight: 105, backgroundColor: '#F6F0F3', borderRadius: 22,
    paddingHorizontal: 14, paddingVertical: 9, fontSize: 13, color: colors.ink},
  send: {width: 42, height: 42, backgroundColor: colors.accent, borderRadius: 21,
    justifyContent: 'center', alignItems: 'center'},
});
