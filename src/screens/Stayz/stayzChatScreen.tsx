import React, { useCallback, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {mergeStayzMessages} from './stayzMessageMerge';
import { Ionicons } from '@expo/vector-icons';
import { StayzScreen } from './stayzScreen';
import { StayzErrorView, StayzStateView, StayzSkeleton } from './stayzStates';
import { StayzTxt } from './stayzTxt';
import { fmtTime } from './stayzDates';
import { RootProps } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzTheme } from './stayzThemeContext';
import { ChatMessage } from './stayzTypes';

export const StayzChatScreen = ({ route }: RootProps<'Chat'>) => {
  const { id, title } = route.params;
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const [items, setItems] = useState<ChatMessage[]>([]);
  const [error, setError] = useState('');
  const [sendError,setSendError] = useState('');
  const generation=useRef(0);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const list = useRef<FlatList<ChatMessage>>(null);
  const nonce = useRef<string | null>(null);

  const load = useCallback(async () => {
    const current=generation.current;
    try {
      const incoming=await api.listMessages(id);
      if(current!==generation.current)return;
      setItems(previous=>mergeStayzMessages(previous,incoming));
      setError('');
    } catch {
      if(current===generation.current)setError('Messages could not be loaded');
    } finally {
      if(current===generation.current)setLoading(false);
    }
  }, [api, id]);

  useFocusEffect(useCallback(() => {
    generation.current++;
    void load();
    const timer=setInterval(()=>void load(),8000);
    return()=>{generation.current++;clearInterval(timer);};
  },[load]));

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError('');
    nonce.current ??= `${Date.now()}-${Math.random().toString(36).slice(2).padEnd(12, '0')}`;
    try {
      const m = await api.sendMessage(id, body, nonce.current);
      setItems(prev => mergeStayzMessages(prev,[m]));
      setText('');
      nonce.current = null;
      setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
    } catch {
      setSendError('Your message could not be confirmed. Retry to check the same message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <StayzScreen title={title} scroll={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
        {loading ? <StayzSkeleton height={160} radius={18} /> : error && items.length === 0 ? (
          <StayzErrorView message={error} onRetry={load} />
        ) : items.length === 0 ? (
          <StayzStateView icon="chatbubble-ellipses-outline" title="Start the conversation" body="Ask the property about check-in, parking or anything else." bodyKey="stayz.Chat.body.adcd8250dede" titleKey="stayz.Chat.title.e5e09a778387" />
        ) : (
          <FlatList
            ref={list}
            data={items}
            keyExtractor={m => m.id}
            contentContainerStyle={{ padding: 16, gap: 8 }}
            onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
            renderItem={({ item }) => (
              <View style={[styles.bubble, item.mine ? { alignSelf: 'flex-end', backgroundColor: colors.brand } : { alignSelf: 'flex-start', backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 }]}>
                <StayzTxt color={item.mine ? colors.onBrand : colors.text}>{item.body}</StayzTxt>
                <StayzTxt v="caption" color={item.mine ? colors.onBrand : colors.sub} style={{ opacity: 0.8 }}>
                  {fmtTime(`${new Date(item.createdAt).getHours()}:${new Date(item.createdAt).getMinutes()}`)}
                </StayzTxt>
              </View>
            )}
          />
        )}
        {sendError ? <StayzTxt color={colors.danger}>{sendError}</StayzTxt> : null}
        {error && items.length > 0 ? <StayzTxt color={colors.danger}>{error}</StayzTxt> : null}
        <View style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.line }]}>
          <TextInput value={text} editable={!sending} maxLength={2000} onChangeText={value => { nonce.current = null; setText(value); }} placeholder="Message" placeholderTextColor={colors.sub} multiline style={[styles.input, { backgroundColor: colors.chip, color: colors.text }]} />
          <Pressable accessibilityLabel="Send" onPress={send} disabled={!text.trim() || sending} style={[styles.send, { backgroundColor: colors.brand, opacity: text.trim() ? 1 : 0.4 }]}>
            <Ionicons name="send" size={18} color={colors.onBrand} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </StayzScreen>
  );
};

const styles = StyleSheet.create({
  bubble: { maxWidth: '80%', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, gap: 2 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, padding: 12, borderTopWidth: 1 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: 22, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, fontSize: 15 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
