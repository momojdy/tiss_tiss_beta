import { useEffect, useRef, useState, type RefObject } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { CreatorSignature, workSignatureOpacity } from '../../../shared/member/CreatorSignature';
import { signatureColor, type SignatureChoice } from '../../../shared/member/work-artwork';
import { WorkArtworkEditor } from './WorkArtworkEditor';
import { loadWorkImage, workSignatureInk, type WorkImage } from './work-image';
import { WorkSourceChoices } from './ProfileWorkMedia';
import { Header, Pill, s, type Palette } from './profilePrimitives';

export async function chooseProfileWorkPhoto() {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return picked.canceled ? undefined : picked.assets[0]?.uri;
}

export type WorkComposition = {
  caption: string;
  privateWork: boolean;
  signed: boolean;
  ink: string | null;
  choice: SignatureChoice;
  photo?: WorkImage;
};

export type WorkComposerInput = {
  editing?: boolean;
  hasPhoto?: boolean;
  uri?: string;
  startWith?: 'photo' | 'canvas';
  caption?: string;
  privateWork?: boolean;
  signed?: boolean;
  ink?: string | null;
  choice?: SignatureChoice | null;
};

const choices = [
  ['auto', 'Automatic'],
  ['dark', 'Dark'],
  ['white', 'White'],
  ['pink', 'Pink'],
] as const;

export function WorkComposer({ c, t, input, signature, back, save, message, editorBack }: {
  c: Palette;
  t: (source: string) => string;
  input: WorkComposerInput;
  signature?: string | null;
  back: () => void;
  save: (composition: WorkComposition) => Promise<void>;
  message?: string;
  editorBack?: RefObject<(() => boolean) | null>;
}) {
  const { bottom } = useSafeAreaInsets();
  const [caption, setCaption] = useState(input.caption ?? '');
  const [privateWork, setPrivateWork] = useState(input.privateWork ?? true);
  const [signed, setSigned] = useState(!!input.signed);
  const [choice, setChoice] = useState<SignatureChoice>(input.choice ?? 'auto');
  const [artwork, setArtwork] = useState<WorkImage>();
  const [editor, setEditor] = useState<{ uri?: string } | undefined>(
    input.startWith === 'canvas' ? {} : input.startWith === 'photo' ? { uri: input.uri } : undefined,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sample, setSample] = useState<{ uri: string; ink: string }>();
  const busy = useRef(false);
  const image = artwork?.uri ?? (input.editing ? input.uri : undefined);
  const savedAutoInk = input.choice === 'auto' ? input.ink ?? undefined : undefined;
  const automaticInk = artwork?.automaticInk ?? savedAutoInk ?? (sample?.uri === image ? sample?.ink : undefined);
  const ink = workSignatureInk(choice, automaticInk, image ? '#FFFFFF' : c.ink);

  useEffect(() => {
    if (!image || !signed || choice !== 'auto' || artwork || savedAutoInk) return;
    let active = true;
    void loadWorkImage(image).then(({ pixels }) => {
      if (active) setSample({ uri: image, ink: signatureColor(pixels) });
    }).catch(() => undefined);
    return () => { active = false; };
  }, [image, signed, choice, artwork, savedAutoInk]);

  useEffect(() => {
    if (!editorBack) return;
    const handler = () => {
      if (busy.current) return true;
      if (!editor) return false;
      setEditor(undefined);
      return true;
    };
    editorBack.current = handler;
    return () => { if (editorBack.current === handler) editorBack.current = null; };
  }, [editor, editorBack]);

  async function pick() {
    if (busy.current) return;
    busy.current = true;
    setError('');
    try {
      const uri = await chooseProfileWorkPhoto();
      if (uri) setEditor({ uri });
    } catch {
      setError('Unable to choose a photo.');
    } finally {
      busy.current = false;
    }
  }

  async function submit() {
    if (busy.current || (!image && !input.hasPhoto && !caption.trim())) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const sampleUri = signed && choice === 'auto' && !automaticInk ? image : undefined;
      const sampled = sampleUri ? signatureColor((await loadWorkImage(sampleUri)).pixels) : undefined;
      const confirmedInk = workSignatureInk(choice, artwork?.automaticInk ?? sampled ?? automaticInk, '#221926');
      await save({ caption: caption.trim(), privateWork, signed, choice, ink: signed ? confirmedInk : null, photo: artwork });
    } catch {
      setError('Could not save this Work. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  if (editor) return <WorkArtworkEditor c={c} uri={editor.uri} t={t} back={() => setEditor(undefined)}
    apply={photo => { setArtwork(photo); setEditor(undefined); }} />;

  const disabled = saving || (!image && !input.hasPhoto && !caption.trim());
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header title={t(input.editing ? 'Edit work' : 'Unleash creativity')} c={c} back={() => { if (!busy.current) back(); }} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: bottom + 18 }]}>
      {image ? <View style={[styles.preview, { backgroundColor: c.surface }]}>
        <Image source={{ uri: image }} resizeMode="contain" style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />
        {signed ? <CreatorSignature path={signature} color={ink} opacity={workSignatureOpacity} /> : null}
      </View> : null}
      <WorkSourceChoices c={c} t={t} options={[
        ...(image ? [{ title: 'Edit photo', icon: 'crop' as const, onPress: () => { if (!busy.current) setEditor({ uri: image }); } }] : []),
        { title: image ? 'Replace photo' : 'Photo', icon: 'image-outline', onPress: () => void pick() },
        { title: 'Blank canvas', icon: 'draw', onPress: () => { if (!busy.current) setEditor({}); } },
      ]}/>
      <TextInput accessibilityLabel={t('Caption (optional with artwork)')} multiline value={caption}
        onChangeText={setCaption} maxLength={1000} editable={!saving}
        placeholder={t('Caption (optional with artwork)')} placeholderTextColor={c.muted}
        style={[s.input, styles.caption, { backgroundColor: c.surface, color: c.ink, borderColor: c.line }]} />
      <View style={styles.setting}>
        <Text style={[styles.label, { color: c.ink }]}>{t('Private work')}</Text>
        <Switch accessibilityLabel={t('Private work')} value={privateWork} onValueChange={setPrivateWork} disabled={saving} />
      </View>
      {signature ? <>
        <View style={styles.setting}>
          <Text style={[styles.label, { color: c.ink }]}>{t('Add creator signature')}</Text>
          <Switch accessibilityLabel={t('Add creator signature')} value={signed} onValueChange={setSigned} disabled={saving} />
        </View>
        {signed ? <>
          <Text style={{ color: c.ink }}>{t('Signature color')}</Text>
          <View style={styles.actions}>
            {choices.map(([value, label]) => <Pill key={value} c={c} label={t(label)}
              selected={choice === value} onPress={() => { if (!saving) setChoice(value); }} />)}
          </View>
          {!image ? <CreatorSignature path={signature} color={choice === 'auto' ? c.ink : ink} opacity={workSignatureOpacity} inline /> : null}
        </> : null}
      </> : null}
      {(error || message) ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t(error || message || '')}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: saving }} disabled={disabled}
        onPress={() => void submit()} style={[s.primary, { backgroundColor: c.accent, opacity: disabled ? 0.5 : 1 }]}>
        {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.save}>{t('Save work')}</Text>}
      </Pressable>
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  content: { padding: 14, gap: 14 },
  preview: { aspectRatio: 4 / 3, borderRadius: 12, overflow: 'hidden' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  caption: { minHeight: 88, textAlignVertical: 'top' },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { flex: 1 },
  save: { color: '#FFF', fontWeight: '600' },
});
