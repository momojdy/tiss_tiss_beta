import {useAccountAccess} from '../../lib/useAccountAccess';
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Image,
  StyleSheet,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  KeyboardTypeOptions,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ForgotPasswordScreen from './mainForgotPasswordScreen';
import { fetchPublishedWantissContent } from '../../lib/wantissCms';

const PINK = '#BF008E';
const TOGGLE_BG = '#E0E3E7';
const TOGGLE_TEXT_OFF = '#949090';
const FIELD_BG = '#FBE8EF';
const FIELD_TEXT = '#9A4B68';
const LINK = '#9D315B';
const DARK = '#14181B';
const PAGE_BG = '#F1F4F8';
const RED = '#FF0000';

type AuthCopy = {
  headline: string;
  subtitle: string;
  logo_asset_key: string;
  google_asset_key: string;
  apple_asset_key: string;
  google_asset_url: string;
  apple_asset_url: string;
  primary_color: string;
  link_color: string;
  buyer_label: string;
  business_label: string;
  business_space_label: string;
  email_placeholder: string;
  password_placeholder: string;
  full_name_placeholder: string;
  business_name_placeholder: string;
  forgot_password_label: string;
  sign_in_button: string;
  sign_up_button: string;
  register_prompt: string;
  register_link: string;
  login_prompt: string;
  login_link: string;
};

const DEFAULT_AUTH_COPY: AuthCopy = {
  headline: '',
  subtitle: '',
  logo_asset_key: 'wantiss.auth.logo',
  google_asset_key: 'wantiss.auth.google',
  apple_asset_key: 'wantiss.auth.apple',
  google_asset_url: '',
  apple_asset_url: '',
  primary_color: PINK,
  link_color: LINK,
  buyer_label: 'Buyer',
  business_label: 'B&P 2P',
  business_space_label: 'Business Space',
  email_placeholder: 'Email',
  password_placeholder: 'Password',
  full_name_placeholder: 'Full Name',
  business_name_placeholder: 'Business Name (optional)',
  forgot_password_label: 'Forgot password?',
  sign_in_button: 'Sign in',
  sign_up_button: 'Sign Up',
  register_prompt: "Don't have an account? ",
  register_link: 'Register',
  login_prompt: 'Already have an account? ',
  login_link: 'Sign in',
};

const safeColor = (value: unknown, fallback: string) =>
  typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : fallback;

const LOGO_URL = 'https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/WantisslogoOuterless.PNG';
const GOOGLE_PNG = 'https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.png';

type AuthCardProps = {
  initialMode?: 'buyer' | 'business';
  onSignInPressed?: (email: string, password: string, mode: 'buyer' | 'business') => Promise<unknown>;
  onSignUpPressed?: (email: string, password: string, role: string, fullName: string, businessName: string) => Promise<unknown>;
  onGooglePressed?: (mode: 'buyer' | 'business', registering: boolean) => Promise<unknown>;
  onApplePressed?: () => Promise<unknown>;
  onForgotPasswordPressed?: (email: string) => Promise<unknown>;
  onForgotPasswordScreenPressed?: () => void;
  copy?: AuthCopy;
};

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type AuthFieldProps = {
  top: number;
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  icon: IconName;
  error?: string | null;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'words';
  secureTextEntry?: boolean;
  suffix?: React.ReactNode;
};

function AuthField({ top, value, onChangeText, placeholder, icon, error, keyboardType, autoCapitalize, secureTextEntry, suffix }: AuthFieldProps) {
  return (
    <View style={{ paddingTop: top, paddingBottom: 8, paddingHorizontal: 8 }}>
      <View style={[styles.fieldBox, error ? { borderWidth: 1, borderColor: RED } : null]}>
        <View style={styles.fieldInner}>
          <View style={styles.prefixIcon}><MaterialCommunityIcons name={icon} size={24} color={FIELD_TEXT} /></View>
          <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={FIELD_TEXT} keyboardType={keyboardType} autoCapitalize={autoCapitalize ?? 'none'} autoCorrect={false} secureTextEntry={secureTextEntry} style={styles.textInput} returnKeyType="done" onSubmitEditing={Keyboard.dismiss} blurOnSubmit />
          {suffix}
        </View>
      </View>
      {error ? <Text style={[styles.fieldError, { marginTop: 5 }]}>{error}</Text> : null}
    </View>
  );
}

function WantissAuthCard({ initialMode, onSignInPressed, onSignUpPressed, onGooglePressed, onApplePressed, onForgotPasswordPressed, onForgotPasswordScreenPressed, copy = DEFAULT_AUTH_COPY }: AuthCardProps) {
  const {label,failure}=useAccountAccess();
  const accent = safeColor(copy.primary_color, PINK);
  const linkAccent = safeColor(copy.link_color, LINK);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [isVendor, setIsVendor] = useState(initialMode === 'business');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [obscurePassword, setObscurePassword] = useState(true);
  const [registerStep, setRegisterStep] = useState(0);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [fullNameError, setFullNameError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [googleFailed, setGoogleFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const emailChangedAtRef = useRef(0);
  const passwordChangedAtRef = useRef(0);
  const autofillDismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCredentialChange = (field: 'email' | 'password', value: string, setter: (value: string) => void) => {
    setter(value);
    const now = Date.now();
    if (field === 'email') emailChangedAtRef.current = now;
    else passwordChangedAtRef.current = now;

    if (autofillDismissTimerRef.current) clearTimeout(autofillDismissTimerRef.current);
    if (!value) return;

    autofillDismissTimerRef.current = setTimeout(() => {
      const emailFilled = email.trim().length > 0 || (field === 'email' && value.trim().length > 0);
      const passwordFilled = password.length > 0 || (field === 'password' && value.length > 0);
      const changedTogether = Math.abs(emailChangedAtRef.current - passwordChangedAtRef.current) <= 300;
      if (emailFilled && passwordFilled && changedTogether) Keyboard.dismiss();
    }, 80);
  };

  const pagerRef = useRef<ScrollView>(null);
  const { width: screenWidth } = useWindowDimensions();
  const pageWidth = Math.max(0, screenWidth - 60);
  const isValidEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);

  const dismissKeyboard = () => Keyboard.dismiss();

  const clearErrors = () => {
    setEmailError(null);
    setPasswordError(null);
    setFullNameError(null);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const toggleRegisterMode = () => {
    if (submitLock.current) return;
    setIsRegisterMode(v => !v);
    setRegisterStep(0);
    clearErrors();
    pagerRef.current?.scrollTo({ x: 0, y: 0, animated: false });
  };

  const toggleRole = () => {
    if (submitLock.current) return;
    setIsVendor(v => !v);
    setRegisterStep(0);
    clearErrors();
    pagerRef.current?.scrollTo({ x: 0, y: 0, animated: false });
  };

  const goToRegisterStep = (step: number) => {
    setRegisterStep(step);
    clearErrors();
    pagerRef.current?.scrollTo({ x: step * pageWidth, y: 0, animated: true });
  };

  const onPagerScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    if (index !== registerStep) {
      setRegisterStep(index);
      clearErrors();
    }
  };

  const handleRegisterNext = () => {
    if (!fullName.trim()) {
      setFullNameError('Full Name is required.');
      return;
    }
    setFullNameError(null);
    setErrorMessage(null);
    goToRegisterStep(1);
  };

  const handleSubmit = async () => {
    if (submitLock.current) return;
    clearErrors();
    if (isRegisterMode && isVendor && registerStep === 0) {
      handleRegisterNext();
      return;
    }

    const trimmedEmail = email.trim();
    let hasError = false;
    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setEmailError('Enter a valid email address.');
      hasError = true;
    }
    if (!password) {
      setPasswordError('Password is required.');
      hasError = true;
    }
    if (isRegisterMode && password && password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      hasError = true;
    }
    if (isRegisterMode && isVendor && !fullName.trim()) {
      setFullNameError('Full Name is required.');
      hasError = true;
    }
    if (hasError) return;

    if (!isRegisterMode) {
      if (!onSignInPressed) {
        setErrorMessage('Sign in action is not connected.');
        return;
      }
      submitLock.current = true;
      setSubmitting(true);
      try {
        await onSignInPressed(trimmedEmail, password, isVendor ? 'business' : 'buyer');
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to sign in. Please try again.');
      } finally { submitLock.current = false; setSubmitting(false); }
      return;
    }

    if (!onSignUpPressed) {
      setErrorMessage('Sign up action is not connected.');
      return;
    }

    submitLock.current = true;
    setSubmitting(true);
    try {
      const result = await onSignUpPressed(trimmedEmail, password, isVendor ? 'business' : 'buyer', isVendor ? fullName.trim() : '', isVendor ? businessName.trim() : '');
      if (typeof result === 'string' && result) setSuccessMessage(result);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to create your account. Please try again.');
    } finally { submitLock.current = false; setSubmitting(false); }
  };

  const renderToggle = () => (
    <View style={styles.toggleRow}>
      <View style={styles.toggleOuter}>
        <View style={styles.toggleInner}>
          <Pressable accessibilityRole="button" aria-pressed={!isVendor} accessibilityState={{selected: !isVendor}} style={[styles.toggleHalf, !isVendor && { backgroundColor: accent }]} onPress={() => isVendor && toggleRole()}>
            <Text style={[styles.toggleText, { color: !isVendor ? '#FFFFFF' : TOGGLE_TEXT_OFF }]}>{label(copy.buyer_label || 'Buyer')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" aria-pressed={isVendor} accessibilityState={{selected: isVendor}} style={[styles.toggleHalf, isVendor && { backgroundColor: accent }]} onPress={() => !isVendor && toggleRole()}>
            <Text style={[styles.toggleText, { color: isVendor ? '#FFFFFF' : TOGGLE_TEXT_OFF }]}>{label(copy.business_label || 'B&P 2P')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const renderBusinessSpaceLabel = () => isVendor ? <View style={styles.businessLabelBox}><Text style={styles.businessLabelText}>{label(copy.business_space_label || 'Business Space')}</Text></View> : null;

  const renderRegisterStepIndicator = () => (
    <View style={styles.stepIndicator}>
      <View style={[styles.stepDot, { backgroundColor: registerStep === 0 ? accent : TOGGLE_BG }]} />
      <View style={{ width: 7 }} />
      <View style={[styles.stepDot, { backgroundColor: registerStep === 1 ? accent : TOGGLE_BG }]} />
    </View>
  );

  const renderEmailField = () => <AuthField top={15} value={email} onChangeText={t => { handleCredentialChange('email', t, setEmail); if (emailError) setEmailError(null); }} placeholder={label(copy.email_placeholder || 'Email')} icon="email-outline" error={emailError ? label(emailError) : null} keyboardType="email-address" />;

  const renderPasswordField = () => (
    <AuthField top={12} value={password} onChangeText={t => { handleCredentialChange('password', t, setPassword); if (passwordError) setPasswordError(null); }} placeholder={label(copy.password_placeholder || 'Password')} icon="lock-outline" error={passwordError ? label(passwordError) : null} secureTextEntry={obscurePassword}
      suffix={<Pressable style={styles.suffixButton} onPress={() => setObscurePassword(v => !v)}><MaterialCommunityIcons name={obscurePassword ? 'eye-off-outline' : 'eye-outline'} size={24} color={FIELD_TEXT} /></Pressable>}
    />
  );

  const renderFullNameField = () => <AuthField top={15} value={fullName} onChangeText={t => { setFullName(t); if (fullNameError) setFullNameError(null); }} placeholder={label(copy.full_name_placeholder || 'Full Name')} icon="account-outline" error={fullNameError ? label(fullNameError) : null} autoCapitalize="words" />;
  const renderBusinessNameField = () => <AuthField top={12} value={businessName} onChangeText={setBusinessName} placeholder={label(copy.business_name_placeholder || 'Business Name (optional)')} icon="office-building-outline" autoCapitalize="words" />;

  const renderForgotPassword = () => (
    <View style={styles.forgotRow}>
      <Pressable accessibilityRole="button" style={styles.forgotButton} onPress={() => onForgotPasswordScreenPressed?.()}>
        <Text style={[styles.forgotText, { color: linkAccent }]}>{label(copy.forgot_password_label || 'Forgot password?')}</Text>
      </Pressable>
    </View>
  );

  const renderSubmitButton = (text: string) => (
    <View style={styles.submitWrap}>
      <Pressable accessibilityRole="button" accessibilityLabel={submitting ? label('Please wait…') : label(text)} disabled={submitting} style={[styles.submitButton, { backgroundColor: accent }, submitting && { opacity: 0.65 }]} onPress={handleSubmit}>
        <View style={styles.submitContent}>{submitting ? <Text style={styles.submitText}>{label('Please wait…')}</Text> : <><Text style={styles.submitText}>{label(text)}</Text>{text === 'Next' ? <MaterialCommunityIcons name="arrow-right" size={22} color="#FFFFFF" /> : null}</>}</View>
      </Pressable>
    </View>
  );

  const handleSocial = async (provider: 'Google' | 'Apple') => {
    if (submitLock.current) return;
    if (provider === 'Google' ? !onGooglePressed : !onApplePressed) {
      setErrorMessage(`${provider} sign in is not available yet. Use email and password.`);
      return;
    }
    clearErrors();
    submitLock.current = true;
    setSubmitting(true);
    try {
      if (provider === 'Google') await onGooglePressed!(isVendor ? 'business' : 'buyer', isRegisterMode);
      else await onApplePressed!();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : `${provider} sign in could not complete. Please try again.`);
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  const renderSocialButtons = () => (
    <View style={styles.socialRow}>
      <Pressable style={styles.socialButton} onPress={() => { void handleSocial('Google'); }} disabled={submitting}>{googleFailed ? <Text style={styles.googleFallback}>G</Text> : <Image source={{ uri: copy.google_asset_url || GOOGLE_PNG }} style={{ width: 22, height: 22 }} onError={() => setGoogleFailed(true)} />}</Pressable>
      <View style={{ width: 90 }} />
      <Pressable style={styles.socialButton} onPress={() => { void handleSocial('Apple'); }} disabled={submitting}>{copy.apple_asset_url ? <Image source={{ uri: copy.apple_asset_url }} style={{ width: 25, height: 25 }} resizeMode="contain" /> : <MaterialCommunityIcons name="apple" size={25} color="#000000" />}</Pressable>
    </View>
  );

  const renderCredentialsBlock = (submitText: string) => <View>{renderEmailField()}{renderPasswordField()}{renderForgotPassword()}{renderSocialButtons()}{renderSubmitButton(submitText)}</View>;

  const renderBusinessRegistrationPages = () => (
    <View style={{ width: '100%', height: 365, overflow: 'hidden' }}>
      <ScrollView ref={pagerRef} horizontal pagingEnabled bounces={false} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" onMomentumScrollEnd={onPagerScrollEnd} style={{ width: '100%', height: 365 }}>
        <View style={{ width: pageWidth, height: 365 }}>{renderFullNameField()}{renderBusinessNameField()}{renderSubmitButton('Next')}</View>
        <View style={{ width: pageWidth, height: 365 }}>{renderCredentialsBlock(label(copy.sign_up_button || 'Sign Up'))}</View>
      </ScrollView>
    </View>
  );

  return (
    <View style={{ width: '100%' }}>
      <Pressable style={styles.card} onPress={dismissKeyboard}>
        <ScrollView bounces={false} overScrollMode="never" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {renderToggle()}
          {renderBusinessSpaceLabel()}
          {isRegisterMode && isVendor ? renderRegisterStepIndicator() : null}
          {isRegisterMode && isVendor ? renderBusinessRegistrationPages() : isRegisterMode ? renderCredentialsBlock(label(copy.sign_up_button || 'Sign Up')) : renderCredentialsBlock(label(copy.sign_in_button || 'Sign in'))}
          {errorMessage ? <View style={styles.errorMessageWrap}><Text accessibilityRole="alert" style={styles.fieldError}>{failure(errorMessage,isRegisterMode?'Unable to create your account. Please try again.':'Unable to sign in. Please try again.')}</Text></View> : null}
          {successMessage ? <View style={styles.errorMessageWrap}><Text accessibilityRole="text" style={styles.successMessage}>{label(successMessage)}</Text></View> : null}
        </ScrollView>
      </Pressable>
      <Pressable accessibilityRole="button" style={styles.bottomSwitch} onPress={toggleRegisterMode}>
        <Text style={styles.bottomSwitchText}>{isRegisterMode ? (label(copy.login_prompt || 'Already have an account? ')) : (label(copy.register_prompt || "Don't have an account? "))}<Text style={[styles.bottomSwitchLink, { color: linkAccent }]}>{isRegisterMode ? (label(copy.login_link || 'Sign in')) : (label(copy.register_link || 'Register'))}</Text></Text>
      </Pressable>
    </View>
  );
}

type AuthScreenProps = AuthCardProps;

export default function AuthScreen({ initialMode, onSignInPressed, onSignUpPressed, onGooglePressed, onApplePressed, onForgotPasswordPressed, onForgotPasswordScreenPressed }: AuthScreenProps) {
  const { height: screenHeight } = useWindowDimensions();
  const [showForgot, setShowForgot] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const {locale}=useAccountAccess();
  const [authCopy, setAuthCopy] = useState<AuthCopy>(DEFAULT_AUTH_COPY);
  const [logoUrl, setLogoUrl] = useState(LOGO_URL);
  React.useEffect(() => {
    let active = true;
    setAuthCopy(DEFAULT_AUTH_COPY);
    const languages = locale==='en'?['en']:locale==='zh-Hans'?['en','zh-Hans','zh-CN']:['en',locale];
    void Promise.all(languages.map(language=>fetchPublishedWantissContent(language).catch(()=>null))).then((responses) => {
      if (!active) return;
      const next = {...DEFAULT_AUTH_COPY};
      for(const [index,response] of responses.entries()){
        const latest=response?.content.filter(item=>item.content_key==='wantiss.auth' && item.locale===languages[index])
          .sort((a,b)=>b.version-a.version)[0];
        if(!latest)continue;
        for(const field of Object.keys(DEFAULT_AUTH_COPY) as (keyof AuthCopy)[]){
          const value=latest.payload?.[field];
          if(typeof value==='string' && value.trim())next[field]=value;
        }
      }
      const published={assets:responses.reverse().flatMap(result=>result?.assets??[])};
      const asset = published.assets.find((item) => item.asset_key === next.logo_asset_key);
      const googleAsset = published.assets.find((item) => item.asset_key === next.google_asset_key);
      const appleAsset = published.assets.find((item) => item.asset_key === next.apple_asset_key);
      setAuthCopy({
        ...next,
        google_asset_url: googleAsset?.url || '',
        apple_asset_url: appleAsset?.url || '',
      });
      setLogoUrl(asset?.url || LOGO_URL);
    }).catch(() => {
      // Published CMS content is optional; keep the existing, working auth page on failure.
    });
    return () => { active = false; };
  }, [locale]);
  React.useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSubscription = Keyboard.addListener(showEvent, () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener(hideEvent, () => setKeyboardVisible(false));
    return () => { showSubscription.remove(); hideSubscription.remove(); };
  }, []);
  const headerTop = ((screenHeight - 356) / 2) * (-1.03 + 1);

  if (showForgot) {
    return (
      <ForgotPasswordScreen
        onBack={() => setShowForgot(false)}
        onSignIn={() => setShowForgot(false)}
        onSendResetLink={onForgotPasswordPressed}
      />
    );
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <StatusBar style="dark" />
      <LinearGradient colors={['#F7DDEB', '#FBEAF3', '#FFF5E9']} locations={[0, 0.85, 0.925]} start={{ x: 1, y: 1 }} end={{ x: 0, y: 0 }} style={[styles.header, { top: headerTop }]} pointerEvents="none">
        <View style={styles.logoBox}>
          <Image source={{ uri: logoUrl }} style={[styles.logo, (authCopy.headline || authCopy.subtitle) ? { height: '72%' } : null]} resizeMode="contain" />
          {authCopy.headline ? <Text style={styles.authHeadline}>{authCopy.headline}</Text> : null}
          {authCopy.subtitle ? <Text style={styles.authSubtitle}>{authCopy.subtitle}</Text> : null}
        </View>
      </LinearGradient>
      {Platform.OS === 'android' ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: keyboardVisible ? 16 : 300, paddingBottom: 32, paddingHorizontal: 15 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <WantissAuthCard
            initialMode={initialMode}
            onSignInPressed={onSignInPressed}
            onSignUpPressed={onSignUpPressed}
            onGooglePressed={onGooglePressed}
            onApplePressed={onApplePressed}
            onForgotPasswordPressed={onForgotPasswordPressed}
            onForgotPasswordScreenPressed={() => { setShowForgot(true); onForgotPasswordScreenPressed?.(); }}
            copy={authCopy}
          />
        </ScrollView>
      ) : (
      <View style={[styles.cardPosition, keyboardVisible ? styles.cardPositionKeyboard : null]}>
        <WantissAuthCard
          initialMode={initialMode}
          onSignInPressed={onSignInPressed}
          onSignUpPressed={onSignUpPressed}
          onGooglePressed={onGooglePressed}
          onApplePressed={onApplePressed}
          onForgotPasswordPressed={onForgotPasswordPressed}
          onForgotPasswordScreenPressed={() => {
            setShowForgot(true);
            onForgotPasswordScreenPressed?.();
          }}
          copy={authCopy}
        />
      </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: PAGE_BG },
  header: { position: 'absolute', left: 0, right: 0, height: 356 },
  logoBox: { flex: 1, paddingLeft: 10, paddingTop: 50, paddingRight: 30, paddingBottom: 25 },
  logo: { width: '100%', height: '100%', borderRadius: 8 },
  authHeadline: { color: DARK, fontSize: 18, fontWeight: '700', textAlign: 'center', marginTop: 3 },
  authSubtitle: { color: FIELD_TEXT, fontSize: 12, textAlign: 'center', marginTop: 2 },
  cardPosition: { position: 'absolute', top: 300, left: 15, right: 15, zIndex: 10 },
  cardPositionKeyboard: { top: 16 },
  card: { width: '100%', height: 470, backgroundColor: '#FFFFFF', borderRadius: 20, paddingLeft: 15, paddingRight: 15, paddingTop: 24, overflow: 'hidden' },
  toggleRow: { width: '100%', paddingLeft: 8, paddingRight: 8 },
  toggleOuter: { width: '100%', height: 50 },
  toggleInner: { flex: 1, flexDirection: 'row', backgroundColor: TOGGLE_BG, borderWidth: 1, borderColor: TOGGLE_BG, borderRadius: 12, padding: 2 },
  toggleHalf: { flex: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontSize: 16, fontWeight: '600' },
  businessLabelBox: { height: 25, justifyContent: 'center', alignItems: 'center', paddingLeft: '50%' },
  businessLabelText: { fontSize: 13, color: RED },
  stepIndicator: { paddingTop: 5, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  stepDot: { width: 7, height: 7, borderRadius: 3.5 },
  fieldBox: { height: 60, backgroundColor: FIELD_BG, borderRadius: 15 },
  fieldInner: { flex: 1, marginLeft: 2, flexDirection: 'row', alignItems: 'center' },
  prefixIcon: { width: 48, alignItems: 'center', justifyContent: 'center' },
  suffixButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  textInput: { flex: 1, height: '100%', padding: 0, fontSize: 18, fontWeight: '400', color: FIELD_TEXT },
  fieldError: { fontSize: 13, fontWeight: '500', color: RED },
  successMessage: { fontSize: 13, fontWeight: '500', color: '#16794B' },
  forgotRow: { paddingTop: 8, paddingLeft: 15, paddingRight: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  forgotButton: { padding: 8 },
  forgotText: { fontSize: 14, fontWeight: '600', color: LINK },
  submitWrap: { paddingLeft: 15, paddingRight: 15, paddingTop: 20 },
  submitButton: { width: '100%', height: 60, backgroundColor: PINK, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  submitText: { fontSize: 18, fontWeight: '600', color: '#FFFFFF' },
  submitContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  socialRow: { paddingTop: 15, flexDirection: 'row', justifyContent: 'center' },
  socialButton: { width: 100, height: 50, backgroundColor: '#FFFFFF', borderWidth: 0.5, borderColor: FIELD_TEXT, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  googleFallback: { fontSize: 22, fontWeight: '600', color: '#4B39EF' },
  errorMessageWrap: { paddingTop: 5, paddingLeft: 15, paddingRight: 15, alignItems: 'flex-start' },
  bottomSwitch: { paddingTop: 5, paddingBottom: 10, alignItems: 'center' },
  bottomSwitchText: { textAlign: 'center', fontSize: 15, fontWeight: '400', color: DARK },
  bottomSwitchLink: { fontSize: 14.5, fontWeight: '600', color: LINK },
});
