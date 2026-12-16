import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFonts, Manrope_500Medium } from '@expo-google-fonts/manrope';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { useWalletTheme } from '../../shared/appearance/walletStyles';
import { supabase } from '../../lib/supabase';

const OLIVE = '#1A2517';
const SAGE = '#ACC8A2';
const SAGE_DARK = '#8FAF84';
const walletColors = { face: OLIVE, tint: SAGE, chip: SAGE_DARK, pill: 'rgba(172, 200, 162, 0.18)' };

const SYMBOLS: Record<string, string> = { USD: '$', HTG: 'HTG ', DOP: 'RD$', PHP: '₱', CAD: 'CA$' };

const ITEM_HEIGHT = 48;

const ARROW_DOWN =
  'M8.12 9.29 12 13.17l3.88-3.88c.39-.39 1.02-.39 1.41 0 .39.39.39 1.02 0 1.41l-4.59 4.59c-.39.39-1.02.39-1.41 0L6.7 10.7c-.39-.39-.39-1.02 0-1.41.39-.38 1.03-.39 1.42 0z';
const INFO_OUTLINE =
  'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z';

function MaterialIcon({ d, size, color = SAGE, opacity = 1 }: { d: string; size: number; color?: string; opacity?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" opacity={opacity}>
      <Path d={d} fill={color} />
    </Svg>
  );
}

function WalletEye({ open, tint }: { open: boolean; tint: string }) {
  const p = {
    stroke: tint,
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  };

  return (
    <Svg width={15} height={15} viewBox="0 0 24 24">
      {open ? (
        <>
          <Path d="M1 12C1 12 5 5 12 5C19 5 23 12 23 12C23 12 19 19 12 19C5 19 1 12 1 12" {...p} />
          <Circle cx={12} cy={12} r={3} {...p} />
        </>
      ) : (
        <>
          <Path d="M3 3L21 21" {...p} />
          <Path d="M10.6 10.6C10.1 11 9.8 11.5 9.8 12C9.8 13.7 11.1 15 12.7 15C13.5 15 14.3 14.7 14.8 14.1" {...p} />
          <Path d="M6.5 6.7C4 8.3 2 12 2 12C2 12 6 19 13 19C14.9 19 16.6 18.5 18.1 17.7" {...p} />
          <Path d="M17.6 17.6C19.9 16 22 12 22 12C22 12 20.6 9.5 18.1 7.6" {...p} />
        </>
      )}
    </Svg>
  );
}

function CurrencyDropdown({
  value,
  options,
  rates,
  onChange,
  colors,
  label,
}: {
  value: string;
  options: string[];
  rates: Readonly<Record<string, number>>;
  onChange: (currency: string) => void;
  colors: typeof walletColors;
  label: string;
}) {
  const buttonRef = useRef<View>(null);
  const [menu, setMenu] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const openMenu = () => {
    buttonRef.current?.measureInWindow((x, y, width, height) => {
      const screenHeight = Dimensions.get('window').height;
      const maxHeight = screenHeight - 16;
      const menuHeight = Math.min(options.length * ITEM_HEIGHT, maxHeight);
      const index = Math.max(0, options.indexOf(value));

      let top = y + height / 2 - (index * ITEM_HEIGHT + ITEM_HEIGHT / 2);
      top = Math.max(8, Math.min(top, screenHeight - menuHeight - 8));

      setMenu({
        top,
        left: Math.max(8, Math.min(x - 16, Dimensions.get('window').width - Math.max(width + 32, 155) - 8)),
        width: Math.max(width + 32, 155),
        maxHeight,
      });
    });
  };

  return (
    <View style={[styles.pill, { backgroundColor: colors.pill }]}>
      <View ref={buttonRef} collapsable={false}>
        <Pressable accessibilityRole="button" accessibilityLabel={label + ' ' + value} onPress={openMenu} style={styles.pillButton}>
          <Text style={styles.pillText}>{value}</Text>
          <MaterialIcon d={ARROW_DOWN} size={16} color={colors.tint} />
        </Pressable>
      </View>

      <Modal
        visible={!!menu}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={() => setMenu(null)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} />
        {menu && (
          <View
            style={[
              styles.menu,
              {
                backgroundColor: colors.face,
                top: menu.top,
                left: menu.left,
                width: menu.width,
                maxHeight: menu.maxHeight,
              },
            ]}
          >
            <ScrollView bounces={false}>
              {options.map(currency => (
                <Pressable
                  key={currency}
                  accessibilityRole="button"
                  accessibilityLabel={rates[currency] ? currency : currency + ' · Rate unavailable'}
                  accessibilityState={{ selected: value === currency, disabled: !rates[currency] }}
                  disabled={!rates[currency]}
                  onPress={() => {
                    onChange(currency);
                    setMenu(null);
                  }}
                  style={styles.menuItem}
                >
                  <Text style={styles.menuText}>{currency}</Text>
                  {!rates[currency] && <Text style={styles.unavailable}>Rate unavailable</Text>}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

export default function WalletBalance({
  height = 170, contentLabel = (_id: string, fallback: string) => fallback, sampleBalance, onClosedChange,
}: {
  height?: number; contentLabel?: (id: string, fallback: string) => string;
  sampleBalance?: number;
  onClosedChange?: (closed: boolean) => void;
}) {
  const sample = sampleBalance !== undefined;
  const { styles: themedStyles } = useWalletTheme(styles);
  const [conversionInfoOpen, setConversionInfoOpen] = useState(false);
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [showBalance, setShowBalance] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const walletText = contentLabel;
  const [errorMessage, setErrorMessage] = useState<'signIn'|'missing'|'closed'|'loadFailed'|null>(null);
  const walletErrors = {
    closed: 'Wallet closed. Open a new one in Wallet account.',
    signIn:walletText('lbl.wallet.signIn','Sign in to view your wallet.'),
    missing:walletText('lbl.wallet.missing','No wallet found for this account.'),
    loadFailed:walletText('lbl.wallet.loadFailed','Could not load wallet. Tap to retry.'),
  };
  const [wantissNumber, setWantissNumber] = useState<string | null>(null);
  const [accountName, setAccountName] = useState('');
  const [usdBalance, setUsdBalance] = useState(0);
  const [rates, setRates] = useState<Record<string, number>>({ USD: 1 });

  const mounted = useRef(false);
  const isFetching = useRef(false);
  const [manropeMediumLoaded] = useFonts({ Manrope_500Medium });

  const loadWalletData = useCallback(async (showLoading = true) => {
    if (!mounted.current || isFetching.current) return;
    isFetching.current = true;

    if (showLoading) {
      setIsLoading(true);
      setErrorMessage(null);
    }

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData?.session?.user;

      if (!user) {
        if (!mounted.current) return;
        setIsLoading(false);
        setErrorMessage('signIn');
        return;
      }

      const { data: walletRow, error: walletErr } = await supabase
        .from('wallets')
        .select()
        .eq('user_id', user.id)
        .maybeSingle();
      if (walletErr) throw walletErr;

      if (!walletRow) {
        if (!mounted.current) return;
        setIsLoading(false);
        setErrorMessage('missing');
        return;
      }

      if (mounted.current) onClosedChange?.(Boolean(walletRow.closed_at));
      if (walletRow.closed_at) {
        if (mounted.current) {
          setIsLoading(false);
          setErrorMessage('closed');
        }
        return;
      }

      const { data: profileRow, error: profileErr } = await supabase
        .from('profiles')
        .select('wantiss_number, full_name')
        .eq('id', user.id)
        .maybeSingle();
      if (profileErr) throw profileErr;

      const { data: rateRows, error: rateErr } = await supabase
        .from('exchange_rates')
        .select('to_currency, wantiss_rate, created_at, expires_at')
        .eq('from_currency', 'USD')
        .eq('is_active', true)
        .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
        .order('created_at', { ascending: false });

      const fetchedRates: Record<string, number> = { USD: 1 };
      for (const row of rateErr ? [] : rateRows ?? []) {
        const currency = row.to_currency;
        const wantissRate = Number(row.wantiss_rate);

        if (
          typeof currency === 'string' &&
          Number.isFinite(wantissRate) &&
          wantissRate > 0 &&
          fetchedRates[currency] === undefined
        ) {
          fetchedRates[currency] = wantissRate;
        }
      }

      const rawBalance = walletRow.balance;
      const balanceValue = typeof rawBalance === 'string' ? Number(rawBalance) : rawBalance;
      if (typeof balanceValue !== 'number' || !Number.isFinite(balanceValue)) {
        throw new Error('Wallet balance is not numeric.');
      }

      if (!mounted.current) return;

      setUsdBalance(balanceValue);
      setAccountName(profileRow?.full_name?.trim() ?? '');
      setWantissNumber(
        walletRow.account_number ?? profileRow?.wantiss_number ?? null,
      );
      setRates(fetchedRates);
      setSelectedCurrency(current => (fetchedRates[current] ? current : 'USD'));
      setIsLoading(false);
      setErrorMessage(null);
    } catch (error) {
      console.warn('WalletBalance error:', error);
      if (!mounted.current) return;
      setIsLoading(false);
      setErrorMessage('loadFailed');
    } finally {
      isFetching.current = false;
    }
  }, [onClosedChange]);

  useEffect(() => {
    if (sample) return;
    mounted.current = true;
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    loadWalletData();

    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const userId = data?.session?.user?.id;
        if (!userId || cancelled) return;

        channel = supabase
          .channel(`wallet-balance-${userId}`)
          .on(
            'postgres_changes',
            {
              event: '*',
              schema: 'public',
              table: 'wallets',
              filter: `user_id=eq.${userId}`,
            },
            () => loadWalletData(false),
          )
          .subscribe();
      } catch (error) {
        console.warn('WalletBalance realtime error:', error);
      }
    })();

    return () => {
      mounted.current = false;
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [loadWalletData, sample]);

  const currencies = useMemo(
    () =>
      [...new Set([...Object.keys(rates), ...(!sample ? ['CAD', 'DOP', 'PHP'] : [])])].sort((a, b) =>
        a === 'USD' ? -1 : b === 'USD' ? 1 : a.localeCompare(b),
      ),
    [rates, sample],
  );

  const activeCurrency = rates[selectedCurrency] ? selectedCurrency : 'USD';
  const displayedBalance = (sampleBalance ?? usdBalance) * (rates[activeCurrency] ?? 1);
  const formattedBalance = displayedBalance.toFixed(2);
  const symbol = SYMBOLS[activeCurrency];
  const formattedWithSymbol = symbol
    ? `${symbol}${formattedBalance}`
    : `${formattedBalance} ${activeCurrency}`;

  const digits = wantissNumber?.replace(/\D/g, '');
  const masked =
    !digits || digits.length < 4
      ? '•••• •••• •••• ••••'
      : `•••• •••• •••• ${digits.slice(-4)}`;

  const balanceText = isLoading && !sample
    ? '···'
    : errorMessage
      ? '—'
      : showBalance
        ? formattedWithSymbol
        : '••••••';

  return (
    <>
    <View style={[styles.card, { minHeight: height + 37, backgroundColor: walletColors.face }]} testID="wallet-balance-card">
      <View style={styles.topRow}>
        <View style={styles.leftCol}>
          <View style={styles.centerRow}>
            <Text
              style={[styles.label, { color: walletColors.tint }, manropeMediumLoaded && styles.manropeMedium]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              allowFontScaling={false}
            >
              {walletText('lbl.wallet.title','Wantiss Crédité')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showBalance ? walletText('lbl.wallet.hideBalance', 'Hide balance') : walletText('lbl.wallet.showBalance', 'Show balance')}
              hitSlop={6}
              onPress={() => setShowBalance(value => !value)}
              style={styles.eye}
            >
              <WalletEye open={showBalance} tint={walletColors.tint} />
            </Pressable>
          </View>

          <View style={[styles.centerRow, { marginTop: 16 }]}>
            <View style={styles.balanceWrap}>
              <Text style={[styles.balance, manropeMediumLoaded && styles.manropeMedium]}>
                {balanceText}
              </Text>
            </View>

            {!errorMessage && currencies.length > 0 && (
              <View style={styles.currencyWrap}>
                <CurrencyDropdown
                  value={activeCurrency}
                  options={currencies}
                  rates={rates}
                  onChange={setSelectedCurrency}
                  colors={walletColors}
                  label={walletText('lbl.wallet.currency', 'Wallet currency')}
                />
              </View>
            )}
          </View>
        </View>

        <LinearGradient
          colors={[walletColors.tint, walletColors.chip]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.chip}
        >
          <View style={styles.chipInner} />
        </LinearGradient>
      </View>

      <View style={styles.bottomRow}>
        {errorMessage ? (
          <View style={styles.centerRow}>
            <MaterialIcon d={INFO_OUTLINE} size={13} color={walletColors.tint} opacity={0.8} />
            <Text style={[styles.error, { color: walletColors.tint }]}>{walletErrors[errorMessage]}</Text>
          </View>
        ) : (
          <>
            <View style={[styles.centerRow, styles.footerRow]}>
              <Text style={[styles.footer, { color: walletColors.tint }]}>{masked}</Text>
              <Text style={[styles.footer, { color: walletColors.tint }]}>WANTISS</Text>
            </View>
            {accountName ? <Text testID="wallet-card-account-name" style={styles.cardholder}>{accountName}</Text> : null}
          </>
        )}
      </View>
      {errorMessage && errorMessage !== 'closed' ? <Pressable accessibilityRole="button"
        accessibilityLabel={walletText('lbl.wallet.retry', 'Retry wallet balance')}
        onPress={() => loadWalletData()} style={StyleSheet.absoluteFill} /> : null}
    </View>
    {activeCurrency !== 'USD' && !errorMessage && (
      <View testID="wallet-conversion-note" style={themedStyles.conversionNote}>
        <Text style={themedStyles.conversionText}>{walletText('lbl.wallet.estimatedBalanceNotice', 'Estimated balance. Your Wallet balance stays in USD.')}</Text>
        <Pressable accessibilityRole="button"
          accessibilityLabel={walletText('lbl.wallet.exchangeMarginInfo', 'About the exchange margin')}
          onPress={() => setConversionInfoOpen(true)} style={styles.infoButton}>
          <MaterialIcon d={INFO_OUTLINE} size={17} color={themedStyles.conversionText.color} />
        </Pressable>
      </View>
    )}
    <Modal visible={conversionInfoOpen} transparent animationType="fade" onRequestClose={() => setConversionInfoOpen(false)}>
      <View style={styles.infoOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={walletText('lbl.wallet.closeExchangeInfo', 'Close exchange information')}
          onPress={() => setConversionInfoOpen(false)} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal testID="wallet-exchange-info" style={themedStyles.infoPanel}>
          <Text accessibilityRole="header" style={themedStyles.infoTitle}>{walletText('lbl.wallet.exchangeRateTitle', 'About the exchange rate')}</Text>
          <Text style={themedStyles.infoBody}>{walletText('lbl.wallet.exchangeRateExplanation', 'Wantiss includes a 0.77% margin in the exchange rate to help cover conversion costs and protect against rate changes. The converted balance is for reference. Your Wallet balance stays in USD.')}</Text>
          <Pressable accessibilityRole="button" onPress={() => setConversionInfoOpen(false)} style={themedStyles.infoDone}>
            <Text style={themedStyles.infoTitle}>{walletText('lbl.wallet.exchangeInfoDone', 'Got it')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  conversionNote: { marginHorizontal: 20, marginTop: 4, flexDirection: 'row', gap: 5, alignItems: 'center' },
  infoButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  infoOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.48)' },
  infoPanel: { width: '100%', maxWidth: 360, padding: 20, gap: 12, borderRadius: 18, backgroundColor: '#FFFFFF' },
  infoTitle: { color: '#1A2517', fontSize: 16, fontWeight: '500' },
  infoBody: { color: '#5F6B5A', fontSize: 14, lineHeight: 20 },
  infoDone: { alignSelf: 'flex-end', alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 15,
    borderRadius: 12, backgroundColor: '#DCE8D2' },
  conversionText: { flex: 1, color: '#5F6B5A', fontSize: 12, lineHeight: 16 },
  unavailable: { color: SAGE, fontSize: 10, marginTop: 1 },
  card: {
    marginHorizontal: 15,
    marginTop: 13,
    borderRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 18,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
  },
  centerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    color: SAGE,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'Manrope_500Medium',
    flexShrink: 1,
    paddingRight: 4,
  },
  manropeMedium: {
    fontFamily: 'Manrope_500Medium',
  },
  eye: {
    flexShrink: 0,
    width: 15,
    height: 15,
    marginLeft: 9,
    opacity: 0.85,
  },
  balanceWrap: {
    flexShrink: 1,
  },
  balance: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 41,
    letterSpacing: -0.3,
    fontWeight: '500',
    includeFontPadding: false,
  },
  currencyWrap: {
    marginLeft: 8,
    flexShrink: 0,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
  },
  pillButton: {
    height: 24,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillText: {
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Manrope_500Medium',
  },
  menu: {
    position: 'absolute',
    borderRadius: 2,
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
  },
  menuItem: {
    height: ITEM_HEIGHT,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  menuText: {
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Manrope_500Medium',
  },
  chip: {
    width: 34,
    height: 26,
    borderRadius: 6,
    padding: 5,
  },
  chipInner: {
    flex: 1,
    borderRadius: 3,
    backgroundColor: 'rgba(26, 37, 23, 0.12)',
  },
  bottomRow: {
    marginTop: 18,
    paddingTop: 8,
  },
  footerRow: {
    justifyContent: 'space-between',
  },
  footer: {
    color: SAGE,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1,
    fontFamily: 'Manrope_500Medium',
  },
  cardholder: { marginTop: 18, color: SAGE, fontSize: 14, lineHeight: 19, letterSpacing: 0.6, fontFamily: 'Manrope_500Medium' },
  error: {
    flex: 1,
    marginLeft: 5,
    color: SAGE,
    opacity: 0.85,
    fontSize: 11,
    lineHeight: 15,
    fontFamily: 'Manrope_500Medium',
  },
});
