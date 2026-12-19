import { useAccountText, useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { MainSettingsHeader } from './MainSettingsHeader';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import React, { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import {appearanceStore,useMainAppearance} from '../../shared/appearance/useAppearance';
import {MAIN_DARK,useMainStyles} from '../../shared/appearance/mainStyles';
import type {AppearanceMode} from '../../shared/appearance/preferences';

import {QUICK_MENU_DOT_SIZES} from '../../shared/quickMenu/FloatingQuickMenuButton';
import type {QuickMenuAction,QuickMenuInbox} from '../../shared/quickMenu/menuContract';
import {PreviewChatQuickMenu} from './home/discovery/PreviewChatQuickMenu';

const StatusBarCompat: any = StatusBar;

type Props = {
  onBack: () => void;
  onOpen: (screen: 'accountSecurity' | 'personalInformation' | 'addresses' | 'language' | 'regionCurrency' | 'notifications' | 'privacy' | 'help' | 'about') => void;
  onSwitchAccount: (destination: 'vendor' | 'buyer') => void;
  onLogOut: () => void;
  inbox?: QuickMenuInbox;
  onQuickMenuAction: (action: Exclude<QuickMenuAction,'dark'>) => void;
};

const INK = '#1E1B3A';
const MUTED = '#8D8997';
const PINK = '#FCE4F1';
const SECTIONS = [
  { title: 'ACCOUNT', rows: [{ label: 'Account & Security', screen: 'accountSecurity' }, { label: 'Personal Information', screen: 'personalInformation' }, { label: 'Addresses', screen: 'addresses' }] },
  { title: 'PREFERENCES', rows: [{ label: 'Language', screen: 'language' }, { label: 'Region & Currency', screen: 'regionCurrency' }, { label: 'Notifications', screen: 'notifications' }] },
  { title: 'PRIVACY & SUPPORT', rows: [{ label: 'Privacy & Permissions', screen: 'privacy' }, { label: 'Help Center', screen: 'help' }, { label: 'About Wantiss', screen: 'about' }] },
] as const;

export default function SettingsScreen({ onBack, onOpen, onSwitchAccount, onLogOut, inbox, onQuickMenuAction }: Props) {
  const tx = useAccountText();
  const accountCopy = useManagedAccountCopy("dictionary.account.me.mainsettingsscreen");

  const {t}=useWantissLanguage();
  const insets = useSafeAreaInsets();
  const appearance=useMainAppearance(),styles=useMainStyles(lightStyles);
  const [appearanceOpen,setAppearanceOpen]=useState(false),[draftMode,setDraftMode]=useState<AppearanceMode>('light'),[applyAll,setApplyAll]=useState(false),[savingAppearance,setSavingAppearance]=useState(false);
  const openAppearance=()=>{setDraftMode(appearance.mode);setApplyAll(false);setAppearanceOpen(true);if(!appearance.ready)void appearanceStore.hydrate();};
  const saveAppearance=async()=>{if(savingAppearance||!appearance.ready)return;setSavingAppearance(true);const ok=await appearanceStore.setMain(draftMode,applyAll);setSavingAppearance(false);if(ok)setAppearanceOpen(false);};
  const closeAppearance=()=>{if(!savingAppearance)setAppearanceOpen(false);};
  const ink=appearance.dark?MAIN_DARK.ink:INK,muted=appearance.dark?MAIN_DARK.muted:MUTED;
  const [quickMenuOpen,setQuickMenuOpen]=useState(false);
  const [switchModalVisible, setSwitchModalVisible] = useState(false);
  const [vendorIdSuffix, setVendorIdSuffix] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data, error } = await supabase
          .from('business_members')
          .select('businesses(id,vendor_id)')
          .eq('user_id', user.id)
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        const related = (data as any)?.businesses;
        const business = Array.isArray(related) ? related[0] : related;
        const id = typeof business?.vendor_id === 'string' ? business.vendor_id : '';
        if (active) setVendorIdSuffix(id || null);
      } catch {
        if (active) setVendorIdSuffix(null);
      }
    })();
    return () => { active = false; };
  }, []);

  const chooseSwitchDestination = (destination: 'vendor' | 'buyer') => {
    setSwitchModalVisible(false);
    onSwitchAccount(destination);
  };

  const confirmLogOut = () => {
    const title = accountCopy("copy_49616145514e", t('Log out'));
    const message = accountCopy("copy_1857707d3476", t('Are you sure you want to log out of Wantiss?'));
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n\n${message}`)) onLogOut();
      return;
    }
    Alert.alert(title, message, [
      { text: accountCopy("copy_19766ed6ccb2", t('Cancel')), style: 'cancel' },
      { text: accountCopy("copy_d57d48b71020", t('Log Out')), style: 'destructive', onPress: onLogOut },
    ]);
  };

  return (
    <View style={styles.page}>
      <StatusBarCompat barStyle={appearance.dark?"light-content":"dark-content"} backgroundColor={appearance.dark?MAIN_DARK.background:"#FFFFFF"} />
      <MainSettingsHeader title={accountCopy("copy_74a883a037bc", t('Settings'))} onBack={onBack} backLabel={accountCopy("copy_76900f1bfd16", t('Back'))} right={
        <Pressable testID="main-settings-quick-menu" accessibilityRole="button" accessibilityLabel={accountCopy("copy_5d1aa9dacb38", "Open Wantiss quick menu")}
          onPress={()=>setQuickMenuOpen(true)} style={styles.quickMenuButton}>
          {QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:ink}}/>)}
        </Pressable>
      } />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {SECTIONS.map((section, index) => (
          <React.Fragment key={section.title}>
            {index > 0 && <View style={styles.sectionStripe} />}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{t(section.title)}</Text>
              {section.rows.map((row, rowIndex) => (
                <Pressable key={row.label} onPress={() => onOpen(row.screen)} style={[styles.row, rowIndex < section.rows.length - 1 && styles.rowDivider]} accessibilityRole="button">
                  <Text style={styles.rowLabel}>{t(row.label)}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#B8B4BD" />
                </Pressable>
              ))}
              {section.title==='PREFERENCES'?<Pressable testID="main-appearance-open" onPress={openAppearance} style={styles.row} accessibilityRole="button" accessibilityLabel={tx('Appearance, ')+t(appearance.dark?'Dark':'Light')}><Text style={styles.rowLabel}>{accountCopy("copy_3907fa7f8072", t("Appearance"))}</Text><View style={styles.appearanceValue}><Text style={[styles.rowLabel,{color:muted}]}>{t(appearance.dark?'Dark':'Light')}</Text><Ionicons name="chevron-forward" size={16} color={muted}/></View></Pressable>:null}
            </View>
          </React.Fragment>
        ))}
        <View style={styles.sectionStripe} />
        <View style={styles.accountActions}>
          <Pressable onPress={() => setSwitchModalVisible(true)} style={[styles.actionRow, styles.rowDivider]} accessibilityRole="button">
            <Text style={styles.rowLabel}>{accountCopy("copy_4ecda5e7a644", t("Switch Account"))}</Text>
            <Ionicons name="chevron-forward" size={16} color="#B8B4BD" />
          </Pressable>
          <Pressable testID="main-settings-logout" onPress={confirmLogOut} style={styles.actionRow} accessibilityRole="button" accessibilityLabel={accountCopy("copy_d57d48b71020", t('Log Out'))}>
            <Text style={styles.logoutLabel}>{accountCopy("copy_d57d48b71020", t("Log Out"))}</Text>
            <Ionicons name="chevron-forward" size={16} color="#B8B4BD" />
          </Pressable>
        </View>
      </ScrollView>
      <Modal visible={quickMenuOpen} transparent animationType="none" statusBarTranslucent onRequestClose={()=>setQuickMenuOpen(false)}>
        {quickMenuOpen?<PreviewChatQuickMenu page="menu" dark={appearance.dark} inbox={inbox} reducedMotion={false} testID="main-settings-quick-menu-sheet" onClose={()=>setQuickMenuOpen(false)} onAction={action=>{setQuickMenuOpen(false);if(action!=='dark')onQuickMenuAction(action);}}/>:null}
      </Modal>
      <Modal visible={appearanceOpen} transparent animationType="fade" statusBarTranslucent onRequestClose={closeAppearance}>
        <Pressable style={styles.modalBackdrop} onPress={closeAppearance}>
          <Pressable style={[styles.switchModal,{marginBottom:Math.max(insets.bottom,12)}]} onPress={()=>undefined}>
            <View style={styles.modalHandle}/>
            <View style={styles.modalHeader}><Text style={styles.modalTitle}>{accountCopy("copy_3907fa7f8072", t("Appearance"))}</Text><Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_a4c30c450c0e", "Close appearance")} onPress={closeAppearance} hitSlop={10}><Ionicons name="close" size={22} color={ink}/></Pressable></View>
            <Text style={styles.appearanceHelper}>{accountCopy("copy_a0f435f55486", t("Choose how Main Wantiss looks. Features keep their own appearance unless you apply this choice to all of them."))}</Text>
            <View accessibilityRole="radiogroup" style={styles.appearanceChoices}>
              {(['light','dark'] as const).map(mode=><Pressable key={mode} testID={'main-appearance-'+mode} accessibilityRole="radio" accessibilityState={{checked:draftMode===mode,disabled:savingAppearance}} disabled={savingAppearance} onPress={()=>setDraftMode(mode)} style={[styles.appearanceOption,draftMode===mode&&{borderColor:appearance.dark?MAIN_DARK.accent:'#BF008E'}]}>
                <View style={[styles.appearancePreview,{backgroundColor:mode==='dark'?'#221C27':'#FFF7FC',borderColor:mode==='dark'?'#413548':'#E9D8E4'}]}><View style={{width:'72%',height:5,borderRadius:3,backgroundColor:mode==='dark'?'#AD779D':'#D6A9CA'}}/><View style={{width:'100%',height:16,borderRadius:4,backgroundColor:mode==='dark'?'#3C3341':'#FFFFFF'}}/><View style={{width:'100%',height:7,borderRadius:4,backgroundColor:mode==='dark'?'#3C3341':'#F1E2EB'}}/></View>
                <View style={styles.appearanceValue}><Text style={styles.rowLabel}>{t(mode==='dark'?'Dark':'Light')}</Text><Ionicons name={draftMode===mode?'checkmark-circle':'ellipse-outline'} size={18} color={draftMode===mode?(appearance.dark?MAIN_DARK.accent:'#BF008E'):muted}/></View>
              </Pressable>)}
            </View>
            <Pressable testID="main-appearance-all-features" disabled={savingAppearance} accessibilityRole="checkbox" accessibilityState={{checked:applyAll,disabled:savingAppearance}} style={styles.appearanceCheck} onPress={()=>setApplyAll(v=>!v)}><View style={[styles.appearanceBox,applyAll&&{backgroundColor:'#BF008E',borderColor:'#BF008E'}]}>{applyAll?<Ionicons name="checkmark" size={15} color="#FFFFFF"/>:null}</View><View style={{flex:1}}><Text style={styles.rowLabel}>{accountCopy("copy_df7f58734228", t("Apply to all features"))}</Text><Text style={styles.appearanceHelper}>{accountCopy("copy_0ea7e9acab6d", t("You can still change each feature separately."))}</Text></View></Pressable>
            {appearance.error?<Pressable accessibilityRole="button" onPress={()=>void appearanceStore.hydrate()}><Text style={styles.appearanceError}>{appearance.error}</Text></Pressable>:null}
            <Pressable testID="main-appearance-save" accessibilityRole="button" accessibilityState={{disabled:savingAppearance||!appearance.ready}} disabled={savingAppearance||!appearance.ready} style={[styles.appearanceSave,(savingAppearance||!appearance.ready)&&{opacity:.5}]} onPress={()=>void saveAppearance()}><Text style={styles.appearanceSaveText}>{t(savingAppearance?'Saving…':'Apply')}</Text></Pressable>
          </Pressable>
        </Pressable>
      </Modal>
      <Modal
        visible={switchModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSwitchModalVisible(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setSwitchModalVisible(false)}>
          <Pressable style={[styles.switchModal, { marginBottom: Math.max(insets.bottom, 12) }]} onPress={() => undefined}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{accountCopy("copy_4ecda5e7a644", t("Switch Account"))}</Text>
              <Pressable onPress={() => setSwitchModalVisible(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel={accountCopy("copy_bc98b26cea5d", "Close switch account window")}>
                <Ionicons name="close" size={22} color={ink} />
              </Pressable>
            </View>
            <Pressable onPress={() => chooseSwitchDestination('buyer')} style={styles.switchOption} accessibilityRole="button">
              <View style={styles.switchOptionText}>
                <Text style={styles.switchOptionTitle}>{accountCopy("copy_9abb00b8fd86", t("Other buyer account"))}</Text>
                <Text style={styles.switchOptionSubtitle}>{accountCopy("copy_db8f17c2e37c", t("Sign in with another buyer account"))}</Text>
              </View>
              <View style={styles.addAccountButton}>
                <Ionicons name="add" size={23} color="#FFFFFF" />
              </View>
            </Pressable>
            <View style={styles.modalDivider} />
            <Pressable onPress={() => chooseSwitchDestination('vendor')} style={styles.switchOption} accessibilityRole="button">
              <View style={styles.switchOptionText}>
                <Text style={styles.switchOptionTitle}>{accountCopy("copy_4c6e42ad0de6", t("Business Space"))}</Text>
                <Text style={styles.switchOptionSubtitle}>{vendorIdSuffix ? `Vendor ID · ${vendorIdSuffix}` : accountCopy("copy_ef95ab723fee", t('Vendor dashboard for this email'))}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#B8B4BD" />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF' },
  quickMenuButton: { width: 38, height:38, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:3 },
  content: { paddingBottom: 28 },
  section: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 8, backgroundColor: '#FFFFFF' },
  sectionTitle: { color: MUTED, fontSize: 11, lineHeight: 15, fontWeight: '500', letterSpacing: 0.45, marginBottom: 4 },
  row: { minHeight: 51, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F2F0F2' },
  rowLabel: { color: '#262626', fontSize: 15, lineHeight: 21, fontWeight: '400' },
  logoutLabel: { color: '#B3261E', fontSize: 15, lineHeight: 21, fontWeight: '400' },
  sectionStripe: { height: 10, width: '100%', backgroundColor: PINK },
  accountActions: { paddingHorizontal: 18, paddingTop: 4, paddingBottom: 8, backgroundColor: '#FFFFFF' },
  actionRow: { minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(22, 18, 32, 0.32)', justifyContent: 'flex-end', paddingHorizontal: 12, paddingBottom: 12 },
  switchModal: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, borderRadius: 22, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 5 }, elevation: 12 },
  modalHandle: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: '#E5E0E7', marginBottom: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  modalTitle: { color: INK, fontSize: 17, lineHeight: 24, fontWeight: '500' },
  switchOption: { minHeight: 68, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingVertical: 12 },
  switchOptionText: { flex: 1, gap: 4 },
  switchOptionTitle: { color: '#262626', fontSize: 15, lineHeight: 21, fontWeight: '500' },
  switchOptionSubtitle: { color: MUTED, fontSize: 12, lineHeight: 17 },
  addAccountButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#BF008E', alignItems: 'center', justifyContent: 'center' },
  modalDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#EEEAF0' },
  appearanceValue:{flexDirection:'row',alignItems:'center',gap:8},appearanceHelper:{color:MUTED,fontSize:12,lineHeight:18},appearanceChoices:{flexDirection:'row',gap:12,marginVertical:14},appearanceOption:{flex:1,borderWidth:1,borderColor:'#EAE5EB',borderRadius:10,padding:10,gap:8},appearancePreview:{height:65,padding:9,borderWidth:1,borderRadius:6,justifyContent:'center',gap:5},appearanceCheck:{flexDirection:'row',alignItems:'flex-start',gap:10,paddingVertical:8},appearanceBox:{height:20,width:20,borderRadius:4,borderWidth:1,borderColor:'#B8B4BD',alignItems:'center',justifyContent:'center',marginTop:1},appearanceSave:{height:44,borderRadius:9,backgroundColor:'#BF008E',alignItems:'center',justifyContent:'center',marginVertical:10},appearanceSaveText:{color:'#FFFFFF',fontSize:14,fontWeight:'500'},appearanceError:{color:'#BE4456',fontSize:12,lineHeight:18,paddingTop:6},
});
