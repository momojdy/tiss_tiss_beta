import {generalQuantityCopy,generalQuantityUnitPrice,generalQuantityRange,generalQuantityMinimum,type GeneralQuantityTier,type GeneralQuantityScope} from '../../../../lib/generalQuantityPricing';
import {generalShareLink} from '../../../../lib/generalShare';
import {CartAddressSheet} from './PreviewCartControls';
import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import {useMainAppearance} from '../../../../shared/appearance/useAppearance';
import {productVoucherQuote,productVoucherGroup,type PreviewVoucherChoice} from './previewVoucherModel';
import {emptyVoucherChoice} from './previewVoucherModel';
import {VoucherEntry,VoucherChoices} from './PreviewVoucherSheet';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type TextProps,
  type ImageStyle,
  type StyleProp,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, {Circle, Path} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PREVIEW_PRODUCTS, selectPreviewProducts } from './previewCatalog';
import { colors, PreviewImage, PreviewProductTile } from './PreviewPrimitives';
import { PreviewMerchantMenu, type MerchantMenuSection } from './PreviewMerchantControls';
import { QUICK_MENU_DOT_SIZES } from '../../../../shared/quickMenu/FloatingQuickMenuButton';
import {getPreviewGarmentSizeOption, PreviewShopRecommendations, PreviewSizeAssistant, PRODUCT_SECTION_BORDER, PRODUCT_SECTION_DIVIDER} from './PreviewProductDeepSections';
import {getPreviewGroupOffer, type PreviewGroupJoin, type PreviewGroupSession} from './previewWalletGroupPolicy';
import {PreviewWalletGroupSection, PreviewWalletGroupJoinOverlay} from './PreviewWalletGroupBuy';
import { usePreviewOverlayBack } from './PreviewNavigationContext';
import {PreviewScreenshotSearchSheet,type CatalogueSimilarBindings} from './PreviewScreenshotSearchSheet';
import {PreviewProductMotion,PreviewTryOnDesign,PreviewProductCampaign,PreviewPopularity} from './PreviewProductMediaExtras';
import {getPreviewReviews, reviewSummary, previewSuggestedQuestions, previewShopCredibility} from './previewProductEnrichment';
import {PreviewProductHighlights, PreviewReviewPreviews, PreviewSuggestedQuestions, PreviewProductDetailImages} from './PreviewProductEnrichedSections';
import { formatShoppingPrice, formatPreviewPrice, getPreviewVisualRailOption, type PreviewProduct, type PreviewProductActions, type PreviewSelection } from './previewTypes';

import {PreviewProductDisclosureSheet, EMPTY_REVIEWS, isDisclosure, type DisclosureKind} from './PreviewProductDisclosureSheet';
import {SHOP_FEEDBACK, SHOP_FEEDBACK_TAGS, shopFeedbackForTag, type ShopFeedbackTag, DEMO_SHIPPING_ORIGIN, chosenDemoAddress, chosenDemoPickup, demoShipping, type DemoDelivery} from './previewProductDisclosureModel';

type Section = 'product' | 'reviews' | 'shop' | 'size' | 'details' | 'recommended';
type ProductSheet = 'options' | DisclosureKind | 'share' | 'support' | 'attributes' | 'motion' | 'tryOn' | null;
type SelectionIntent = 'choose' | 'add' | 'buy';

export type CatalogueProductBindings = {
  similar: CatalogueSimilarBindings;
  sizeGuide?: React.ReactNode;
  quantityPriceTiers?:readonly GeneralQuantityTier[];
  quantityScope?:GeneralQuantityScope;
  quantityMinimum?:number;
  quantityLocale?:string;
  groupBuy?: React.ReactNode;
  community?: {rating:number|null;review_count:number;seller_rating:number|null;seller_rating_count:number};
  onCommunity?: (mode:'reviews'|'questions')=>void;
  shop: readonly PreviewProduct[];
  related: readonly PreviewProduct[];
  cover: (id:string,style:StyleProp<ImageStyle>)=>React.ReactNode;
  variants: readonly {id:string;name:string;price:number;available:boolean;stock?:number}[];
  renderOptions?:(selection:PreviewSelection,onChange:(value:PreviewSelection)=>void)=>React.ReactNode;
  delivery: string;
  returns: string;
  photosLoading: boolean;
  preferencesReady: boolean;
  busy: boolean;
  menu: (onClose:()=>void)=>React.ReactNode;
  wishlistPrivacy?:()=>void;
};

export type PreviewProductScreenProps = {
  product: PreviewProduct;
  catalogue?: CatalogueProductBindings;
  selection: PreviewSelection;
  onSelectionChange: (selection: PreviewSelection) => void;
  saved: boolean;
  cartCount: number;
  following: boolean;
  onToggleFollow: () => void;
  joinedGroupIds: readonly string[];
  previewCommitmentsUsdCents: number;
  onPreviewJoinGroup: (join: PreviewGroupJoin) => void;
  actions: PreviewProductActions;
  delivery: DemoDelivery;
  deliveryConfirmed: boolean;
  onDeliveryChange: (value: DemoDelivery) => void;
  initialFocus?: 'group';
  active?: boolean;
  voucherChoice:PreviewVoucherChoice; onVoucherChoice:(value:PreviewVoucherChoice)=>void;
};

const SECTIONS: readonly { id: Section; label: string }[] = [
  { id: 'product', label: 'Product' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'size', label: 'Size' },
  { id: 'details', label: 'Details' },
  { id: 'recommended', label: 'Picks' },
];

// Compact product-section navigation; keep scroll landing offsets in sync with this height.
const PRODUCT_SECTION_TAB_HEIGHT = 34;
// Shared translucent product chrome: header, section tabs and floating purchase dock.
const PRODUCT_CHROME_SURFACE = 'rgba(255,255,255,0.97)';

function Copy({ style, maxFontSizeMultiplier = 1.5, ...props }: TextProps) {
  const {styles: styles}=useTheme();
  return <Text {...props} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.copy, style]} />;
}

/** Thin, consistently weighted product-dock icons; no filled or bold glyphs. */
function ProductDockIcon({name, selected}: {name: 'shop' | 'save' | 'support'; selected: boolean}) {
  const {styles: styles,colors}=useTheme();
  const color = selected ? colors.accent : colors.ink;
  return <Svg width={21} height={21} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {name === 'shop' ? <Path d="M3 9l2-5h14l2 5v2c0 1.7-1.3 3-3 3-1.4 0-2.5-.8-3-2-.5 1.2-1.6 2-3 2s-2.5-.8-3-2c-.5 1.2-1.6 2-3 2-1.7 0-3-1.3-3-3V9zm0 0h18M5 14v7h14v-7m-10 7v-5h6v5"/>
      : name === 'save' ? <Path fill={selected ? colors.blush : 'none'} d="M20.5 5.5a5 5 0 0 0-7 0L12 7l-1.5-1.5a5 5 0 0 0-7 7L12 21l8.5-8.5a5 5 0 0 0 0-7Z"/>
      : <><Path d="M21 11.5a9 9 0 0 1-9 9 9 9 0 0 1-4.1-1L3 21l1.4-4.9A9 9 0 1 1 21 11.5Z"/>{[8,12,16].map(x => <Circle key={x} cx={x} cy={11.5} r={0.65} fill={color} stroke="none"/>)}</>}
  </Svg>;
}

function SmallAction({ icon, label, onPress, selected = false }: {
  icon: 'shop' | 'save' | 'support'; label: string; onPress?: () => void; selected?: boolean;
}) {
  const {styles: styles}=useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} aria-pressed={label === 'Save' || label === 'Saved' ? selected : undefined} accessibilityState={{ selected, disabled:!onPress }} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => [styles.smallAction, pressed && styles.pressed]}>
      <ProductDockIcon name={icon} selected={selected}/>
      <Copy maxFontSizeMultiplier={1.3} style={[styles.actionLabel, selected && styles.accent]}>{label}</Copy>
    </Pressable>
  );
}

/** Matches the established Arts & Lits thin 22dp / 1.5 stroke controls. */
function ProductChromeIcon({name, color}: {name: 'back' | 'search' | 'share' | 'cart'; color: string}) {
  return <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {name === 'back' ? <Path d="m14 5-7 7 7 7"/>
      : name === 'search' ? <><Circle cx={10.5} cy={10.5} r={6.5}/><Path d="m16 16 5 5"/></>
      : name === 'share' ? <Path d="M14 5l7 7-7 7v-4c-6 0-9 2.7-11 6 .3-8 4-12 11-12V5z"/>
      : <><Path d="M3 4h2l2.2 12.5h12l1.8-9.5H6"/><Circle cx={9} cy={20} r={1}/><Circle cx={18} cy={20} r={1}/></>}
  </Svg>;
}
/** Small shop actions use the same thin vector treatment as product chrome. */
function ShopLinkIcon({name, size = 18, color = colors.accent}: {name: 'shop' | 'bag'; size?: number; color?: string}) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color}
    strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {name === 'shop' ? <Path d="M3 9l2-5h14l2 5v2c0 1.7-1.3 3-3 3-1.4 0-2.5-.8-3-2-.5 1.2-1.6 2-3 2s-2.5-.8-3-2c-.5 1.2-1.6 2-3 2-1.7 0-3-1.3-3-3V9zm0 0h18M5 14v7h14v-7m-10 7v-5h6v5"/> : <Path d="M5 8h14l1.5 13h-17L5 8zm3 0V6a4 4 0 0 1 8 0v2"/>}
  </Svg>;
}
function SectionHeading({ title, aside, onPress }: { title: string; aside?: string; onPress?: () => void }) {
  const {styles: styles,colors}=useTheme();
  return (
    <View style={styles.sectionHeading}>
      <Copy accessibilityRole="header" style={styles.sectionTitle}>{title}</Copy>
      {aside ? onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={styles.headingAction}>
        <Copy style={styles.headingAside}>{aside}</Copy><Ionicons name="chevron-forward" color={colors.muted} size={14} />
      </Pressable> : <Copy style={styles.headingAside}>{aside}</Copy> : null}
    </View>
  );
}

/** An in-route layer. The preview host owns the only native Modal. */
function ProductSheetLayer({ title, subtitle, onClose, children, footer, maxHeight, bottomInset }: {
  title: string; subtitle?: string; onClose: () => void; children: React.ReactNode;
  footer?: React.ReactNode; maxHeight: number; bottomInset: number;
}) {
  const {styles: styles,colors}=useTheme();
  return (
    <View style={styles.sheetLayer}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title.toLowerCase()}`} onPress={onClose} style={styles.backdrop} />
      <View role="dialog" accessibilityLabel={title} aria-modal accessibilityViewIsModal onAccessibilityEscape={onClose} style={[styles.sheetPanel, { maxHeight, paddingBottom: Math.max(bottomInset, 12) }]}>
        <View style={styles.sheetHandle} />
        <View style={styles.sheetHeading}>
          <View style={styles.flex}><Copy accessibilityRole="header" style={styles.sheetTitle}>{title}</Copy>{subtitle ? <Copy style={styles.sheetSubtitle}>{subtitle}</Copy> : null}</View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title.toLowerCase()}`} onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={22} color={colors.ink} />
          </Pressable>
        </View>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody} style={styles.sheetScroll} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
      </View>
    </View>
  );
}

export function PreviewProductScreen(props: PreviewProductScreenProps) {
  const {ready, error} = useMainAppearance();
  if (props.catalogue && !ready && !error) return null;
  return <PreviewProductContent key={props.product.id} {...props} />;
}

function PreviewProductContent({ product, catalogue, selection, onSelectionChange, saved, cartCount, following, onToggleFollow, joinedGroupIds, previewCommitmentsUsdCents, onPreviewJoinGroup, actions, delivery: demoDelivery, deliveryConfirmed, onDeliveryChange: applyDemoDelivery, initialFocus, active = true, voucherChoice, onVoucherChoice }: PreviewProductScreenProps) {
  const {styles: styles,colors,dark}=useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(window.width);
  const [sheet, setSheet] = useState<ProductSheet>(null);
  const [menuSection, setMenuSection] = useState<MerchantMenuSection>(null);
  const [selectedGroup, setSelectedGroup] = useState<PreviewGroupSession | null>(null);
  const [selectionIntent, setSelectionIntent] = useState<SelectionIntent>('choose');
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [gallerySearch, setGallerySearch] = useState<{photo: number; stage: 'scanning' | 'results'} | null>(null);
  const [fullscreenMediaHeight, setFullscreenMediaHeight] = useState(0);
  const scanProgress = useRef(new Animated.Value(0)).current;
  const [liveDismissed, setLiveDismissed] = useState(false);
  const [activeSection, setActiveSection] = useState<Section>('product');
  const [showStickyTabs, setShowStickyTabs] = useState(false);
  const stickyTabsRef = useRef(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  // Never put Size in the gallery rail, including when the option ID is generic.
  const primaryVariant = getPreviewVisualRailOption(product);
  const [railChoice, setRailChoice] = useState<string | null>(() => {
    const selected = primaryVariant ? selection.options[primaryVariant.id] : undefined;
    return selected && primaryVariant && selected !== primaryVariant.values[0] ? selected : null;
  });
  const [dockHeight, setDockHeight] = useState(84);
  const [noticeHeight, setNoticeHeight] = useState(44);
  const [notice, setNotice] = useState('');
  const [optionsVouchers,setOptionsVouchers] = useState(false);
  const [reviewState, setReviewState] = useState(EMPTY_REVIEWS);
  const reviews = useMemo(()=>catalogue?[]:getPreviewReviews(product),[catalogue,product]);
  const ratingSummary = useMemo(()=>catalogue?{rating:catalogue.community?.rating??0,count:catalogue.community?.review_count??0}:reviewSummary(reviews),[catalogue,reviews]);
  const suggestedQuestions = useMemo(()=>previewSuggestedQuestions(product),[product]);
  const [questionDraft,setQuestionDraft] = useState('');
  const [initialReviewPhoto,setInitialReviewPhoto] = useState<{reviewId:string;photo:number}|null>(null);
  const [showReturnTop,setShowReturnTop] = useState(false);
  const returnTopRef=useRef(false);
  const openQuestion=(text='')=>{setQuestionDraft(text);setSheet('questions');};
  const openReviewPhoto=(reviewId:string,photo:number)=>{setInitialReviewPhoto({reviewId,photo});setSheet('reviews');};
  const [shopFeedbackTag, setShopFeedbackTag] = useState<ShopFeedbackTag | null>(null);
  const openShopFeedback = (tag: ShopFeedbackTag | null = null) => {setShopFeedbackTag(tag); setSheet('shopFeedback');};
  const questionCount = 2 + reviewState.questions.length;
  const disclosureBack = useRef<(() => void) | null>(null);
  const registerDisclosureBack = useCallback((handler: (() => void) | null) => { disclosureBack.current = handler; }, []);
  const demoAddress = chosenDemoAddress(demoDelivery);
  const pickupPoint = chosenDemoPickup(demoDelivery, product);
  const shipping = demoShipping(demoDelivery.account ? null : demoAddress);
  const deliveryPlace = (deliveryConfirmed || demoDelivery.account) && demoAddress ? 'To ' + demoAddress.region.split(' · ')[0] : DEMO_SHIPPING_ORIGIN;
  const quote = productVoucherQuote(product,[selection],voucherChoice);
  const voucherGroups=[productVoucherGroup(product,[selection])];
  const showMultiOffer = quote.quantitySaving>0 && quote.merchant+quote.wantiss===0;
  const offerQuote = quote.applied>0 ? quote : productVoucherQuote(product,[selection],{...emptyVoucherChoice(),merchant:{[product.sellerId]:'shop'}});
  const soldLabel = product.soldLabel.replace(/\s+sample picks?$/i, ' sold');
  const [detailsReady,setDetailsReady]=useState(false);
  const [railStart,setRailStart]=useState(0),[thumbStart,setThumbStart]=useState(0);
  const [sharePrepared, setSharePrepared] = useState(false);
  const [supportTopic, setSupportTopic] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const galleryRef = useRef<ScrollView>(null);
  const fullscreenRef = useRef<ScrollView>(null);
  const sectionOffsets = useRef<Record<Section, number>>({ product: 0, reviews: Infinity, shop: Infinity, size: Infinity, details: Infinity, recommended: Infinity });
  const selectionRef = useRef(selection);
  useEffect(() => { selectionRef.current = selection; }, [selection]);

  const imageCount = product.images.length;
  const mediaIndex = Math.min(Math.max(0, selection.mediaIndex), Math.max(0, imageCount - 1));
  // Full-bleed product image starts at the very top of the translucent full-screen modal.
  // Taobao reference: ~53% of screen height / 1.16 times screen width.
  // Reserve the compact intro, delivery and guarantees above the measured dock.
  const heroHeight = shoppingProductHeroHeight(window.height,width,dockHeight);
  const stickyTop = insets.top + 54;
  const stickyOcclusion = stickyTop + PRODUCT_SECTION_TAB_HEIGHT + 8;
  const headerInk = showStickyTabs ? colors.ink : '#fff';
  const narrowDock = width < 370 || window.fontScale > 1.25;
  // Match the homepage's floating rounded rectangle; stack only at extreme widths/text sizes.
  const stackPurchaseDock = width < 320 || window.fontScale > 1.3;
  const sheetHeight = Math.max(240, Math.min(window.height * 0.87, window.height - insets.top - 24));
  const variant=catalogue?.variants.find(option=>option.id===selection.options.sku);
  const hasAvailableVariant=catalogue?.variants.some(option=>option.available);
  const optionMax=catalogue?Math.max(1,Math.min(10000,variant?.stock??0)):99;
  const canConfirmCatalogue=!catalogue||!!variant?.available&&(variant.stock??0)>0&&selection.quantity<=optionMax;
  const quantityTiers=catalogue?.quantityPriceTiers??[],quantityCopy=generalQuantityCopy(catalogue?.quantityLocale,catalogue?.quantityScope),quantityMinimum=generalQuantityMinimum(quantityTiers,catalogue?.quantityMinimum);
  const quantityTable=quantityTiers.length||quantityMinimum>1?<View style={{gap:5,paddingVertical:10}}>
    <Copy style={styles.optionLabel}>{quantityCopy.title}</Copy>
    {quantityTiers.map((tier,index)=><View key={tier.minimum_quantity} style={styles.specRow}><Copy>{generalQuantityRange(quantityTiers,index)} {quantityCopy.pieces}</Copy><Copy>{formatShoppingPrice(product,tier.unit_price_minor/100)} / {quantityCopy.unit}</Copy></View>)}
    <Copy style={styles.optionPriceHint}>{quantityCopy.minimum}: {quantityMinimum} · {quantityCopy.mix}</Copy>
  </View>:null;
  const optionSummary = variant?.name ?? product.options.map(option => selection.options[option.id] || option.values[0]).filter(Boolean).join(' · ');
  const garmentSizeOption = catalogue?undefined:getPreviewGarmentSizeOption(product);
  const groupOffer = catalogue?null:getPreviewGroupOffer(product);
  const [groupOffset, setGroupOffset] = useState<number | null>(null);
  const groupFocused = useRef(false);
  const hasGroupOffer = !!groupOffer;
  // Use measured layout, not a guessed pixel offset. Focus once per route so Back preserves position.
  useEffect(() => {
    if (initialFocus !== 'group' || !hasGroupOffer || !active || groupOffset === null || groupFocused.current) return;
    const frame = requestAnimationFrame(() => {
      if (!scrollRef.current) return;
      groupFocused.current = true;
      scrollRef.current.scrollTo({y: Math.max(0, groupOffset - stickyOcclusion), animated: !reducedMotion});
    });
    return () => cancelAnimationFrame(frame);
  }, [initialFocus, hasGroupOffer, active, groupOffset, stickyOcclusion, reducedMotion]);
  const sectionTabs = garmentSizeOption || catalogue?.sizeGuide ? SECTIONS : SECTIONS.filter(tab => tab.id !== 'size');
  const overlayOpen = galleryOpen || sheet !== null || selectedGroup !== null || menuSection !== null;
  const related = useMemo(() => {
    if(catalogue)return catalogue.related;
    const others = PREVIEW_PRODUCTS.filter(item => item.id !== product.id);
    return [...others.filter(item => item.category === product.category), ...others.filter(item => item.category !== product.category)].slice(0, 6);
  }, [catalogue?.related, product.id, product.category]);
  // Real marketplace shop scores are NOT exposed by this offline preview.
  // Use only ratings from this demo seller's own sample listings.
  const shopListings = useMemo(() => catalogue?.shop ?? selectPreviewProducts({sellerId: product.sellerId}), [catalogue?.shop,product.sellerId]);
  const credibility = useMemo(()=>previewShopCredibility(product.sellerId,shopListings,following),[product.sellerId,shopListings,following]);
  const shopItemRating = shopListings.length
    ? shopListings.reduce((total, item) => total + item.rating, 0) / shopListings.length
    : product.rating;

  const updateSelection = useCallback((patch: Partial<PreviewSelection>) => {
    const next = { ...selectionRef.current, ...patch };
    selectionRef.current = next;
    onSelectionChange(next);
  }, [onSelectionChange]);

  const closeTopLayer = useCallback(() => {
    if (!active) return false;
    if (selectedGroup) { setSelectedGroup(null); return true; }
    // Options/share sit ABOVE the fullscreen gallery; Back must close them first.
    if (sheet) { if (isDisclosure(sheet) && disclosureBack.current) disclosureBack.current(); else setSheet(null); return true; }
    if (gallerySearch) { setGallerySearch(null); return true; }
    if (galleryOpen) { setGalleryOpen(false); return true; }
    if (menuSection) { setMenuSection(null); return true; }
    return false;
  }, [active, galleryOpen, gallerySearch, menuSection, sheet, selectedGroup]);
  usePreviewOverlayBack(closeTopLayer);

  useEffect(() => {
    if (!active || !overlayOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', closeTopLayer);
    return () => subscription.remove();
  }, [active, overlayOpen, closeTopLayer]);

  useEffect(() => {
    if (!active) return;
    let current = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (current) setReducedMotion(value); }).catch(() => undefined);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { current = false; listener.remove(); };
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const index = Math.min(selectionRef.current.mediaIndex, Math.max(0, imageCount - 1));
    galleryRef.current?.scrollTo({ x: index * width, animated: false });
    fullscreenRef.current?.scrollTo({ x: index * width, animated: false });
  }, [width, imageCount, active, galleryOpen]);

  const startGalleryScan = () => {
    if (!active || !galleryOpen || gallerySearch || sheet || imageCount === 0) return;
    const photo = Math.max(0, Math.min(imageCount - 1, selectionRef.current.mediaIndex));
    setGallerySearch({photo, stage: reducedMotion ? 'results' : 'scanning'});
  };
  useEffect(() => {
    if (!active || !galleryOpen || gallerySearch?.stage !== 'scanning') return;
    scanProgress.setValue(0);
    const animation = Animated.timing(scanProgress, {toValue: 1, duration: 550, useNativeDriver: true});
    if (!reducedMotion) animation.start();
    // The local result transition does not depend on an animation callback.
    const timer = setTimeout(() => setGallerySearch(current =>
      current?.stage === 'scanning' ? {...current, stage: 'results'} : current), reducedMotion ? 0 : 580);
    return () => {clearTimeout(timer); animation.stop();};
  }, [active, galleryOpen, gallerySearch, reducedMotion, scanProgress]);

  const goToImage = (index: number, animated = true) => {
    const next = Math.max(0, Math.min(imageCount - 1, index));
    updateSelection({ mediaIndex: next });
    galleryRef.current?.scrollTo({ x: next * width, animated: animated && !reducedMotion });
    fullscreenRef.current?.scrollTo({ x: next * width, animated: animated && !reducedMotion });
  };
  const chooseRailVariant = (value: string, optionIndex: number) => {
    if (!primaryVariant || !primaryVariant.values.includes(value)) return;
    // Demo photos have no verified SKU-to-image mapping. Use an available
    // example image, never invent an image, price, or backend variant record.
    const exampleIndex = Math.min(optionIndex, Math.max(0, imageCount - 1));
    updateSelection({
      options: { ...selectionRef.current.options, [primaryVariant.id]: value },
      mediaIndex: exampleIndex,
    });
    setRailChoice(value);
    galleryRef.current?.scrollTo({ x: exampleIndex * width, animated: !reducedMotion });
    fullscreenRef.current?.scrollTo({ x: exampleIndex * width, animated: !reducedMotion });
  };
  const settleImage = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if(!imageCount||width<=0)return;
    const next = Math.max(0, Math.min(imageCount - 1, Math.round(event.nativeEvent.contentOffset.x / width)));
    if (next !== selectionRef.current.mediaIndex) updateSelection({ mediaIndex: next });
  };
  const recordSection = (id: Section, event: LayoutChangeEvent) => { sectionOffsets.current[id] = event.nativeEvent.layout.y; };
  const jumpToSection = (id: Section) => {
    setActiveSection(id);
    const offset = sectionOffsets.current[id];
    if(catalogue&&(id==='details'||id==='recommended'))setDetailsReady(true);
    scrollRef.current?.scrollTo({ y: Number.isFinite(offset) ? Math.max(0, offset - (id === 'product' ? 0 : stickyOcclusion)) : 0, animated: !reducedMotion });
  };
  const trackSection = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offset = Math.max(0, event.nativeEvent.contentOffset.y);
    if(catalogue&&!detailsReady&&offset+window.height*2>=sectionOffsets.current.details)setDetailsReady(true);
    const far=offset>heroHeight+240;
    if(returnTopRef.current!==far){returnTopRef.current=far;setShowReturnTop(far);}
    // Taobao reference: navigation tabs only appear once the image has been
    // scrolled away; overlaying them never changes ScrollView's viewport size.
    const visible = offset >= Math.max(180, heroHeight - 65);
    if (visible !== stickyTabsRef.current) {
      stickyTabsRef.current = visible;
      setShowStickyTabs(visible);
    }
    const y = offset + (visible ? stickyOcclusion : 10);
    const max = event.nativeEvent.contentSize.height - event.nativeEvent.layoutMeasurement.height;
    const atEnd=catalogue&&max>0&&offset>=max-1&&Number.isFinite(sectionOffsets.current.recommended);
    const next = atEnd?'recommended':([...sectionTabs].reverse().find(section => sectionOffsets.current[section.id] <= y)?.id || 'product');
    if (next !== activeSection) setActiveSection(next);
  };
  const openOptions = (intent: SelectionIntent) => {
    if(catalogue){
      if(intent==='buy'){setSheet(null);actions.onBuy(product.id,selectionRef.current);return;}
      if(intent==='add'){setSheet(null);actions.onConfigureCart?.(product.id,selectionRef.current);return;}
      setSelectionIntent('choose');setSheet('options');return;
    }
    // WTX-TB-001: purchase routes own their drafts; leave the approved detail
    // layout, gallery and ordinary option-picker unchanged.
    if (intent === 'buy') { setSheet(null); actions.onBuy(product.id, selectionRef.current); return; }
    if (intent === 'add' && actions.onConfigureCart) {
      setSheet(null); actions.onConfigureCart(product.id, selectionRef.current); return;
    }
    setOptionsVouchers(false); setSelectionIntent(intent); setSheet('options');
  };
  const confirmSelection = () => {
    if(!canConfirmCatalogue)return;
    setSheet(null);
    if (selectionIntent === 'buy') actions.onBuy(product.id, selectionRef.current);
    else if (selectionIntent === 'add') {
      actions.onAddToCart(product.id, selectionRef.current);
      setNotice('Added to cart');
    }
  };
  const visitShop = () => { setSheet(null); actions.onShop(product.sellerId); };
  const visitShopProducts = () => {setSheet(null);actions.onShopProducts(product.sellerId);};
  const shareCatalogue=()=>{void Share.share({message:product.title+' · '+formatShoppingPrice(product)+'\n'+generalShareLink('product',product.id)}).catch(()=>{});};
  const pageBack = () => { if (!closeTopLayer()) actions.onBack(); };
  const supportAnswers: Record<string, string> = {
    'Product details': 'Explore the Details section for this item’s materials, dimensions and care information.',
    'Delivery options': 'Choose Delivery for arrival dates, shipping fees and addresses.',
    'My selection': `Your selection is ${optionSummary || 'the standard item'}, quantity ${selection.quantity}.`,
  };

  const renderDisclosureDock = (perform: (action: () => void) => void) => (
        <View testID="preview-disclosure-purchase-dock" pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <View style={[styles.dockPill, stackPurchaseDock && styles.dockStack]}>
          <View style={[styles.dockUtilities, stackPurchaseDock && styles.dockUtilitiesWide]}>
            <SmallAction icon="shop" label="Shop" onPress={() => perform(visitShop)} />
            <SmallAction icon="save" label={saved ? 'Saved' : 'Save'} selected={saved} onPress={catalogue&&!catalogue.preferencesReady?undefined:() => actions.onToggleFavorite(product.id)} />{catalogue?.wishlistPrivacy?<Pressable accessibilityRole="button" accessibilityLabel="Wishlist privacy" onPress={catalogue.wishlistPrivacy}><Text style={{fontSize:11,color:colors.muted}}>Privacy</Text></Pressable>:null}
            <SmallAction icon="support" label="Message" onPress={() => actions.onMessage(product.id)} />
          </View>
          <View style={[styles.dockButtons, stackPurchaseDock && styles.dockButtonsStack]}>
            <Pressable testID="preview-disclosure-add" accessibilityRole="button" onPress={() => perform(() => openOptions('add'))} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}><Copy maxFontSizeMultiplier={1.3} style={styles.addText}>Add to cart</Copy></Pressable>
            <Pressable testID="preview-disclosure-buy" accessibilityRole="button" onPress={() => perform(() => openOptions('buy'))} style={({ pressed }) => [styles.buyButton, pressed && styles.pressed]}><Copy maxFontSizeMultiplier={1.3} style={styles.buyText}>Buy now</Copy></Pressable>
          </View>
          </View>
        </View>
  );

  return (
    <View testID="preview-product-screen" style={styles.page} onLayout={event => {if(event.nativeEvent.layout.width>0)setWidth(event.nativeEvent.layout.width);}}>
      <View style={styles.flex} aria-hidden={overlayOpen} accessibilityElementsHidden={overlayOpen} importantForAccessibility={overlayOpen ? 'no-hide-descendants' : 'auto'}>
        <View style={styles.scrollViewport}>
        <ScrollView ref={scrollRef} testID="preview-product-scroll" showsVerticalScrollIndicator={false} style={styles.flex}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + dockHeight + (notice ? noticeHeight : 0) }]} onScroll={trackSection} scrollEventThrottle={64} scrollEnabled={!overlayOpen}>
          <View style={[styles.gallery, { height: heroHeight, backgroundColor: catalogue && dark ? colors.cream : product.color }]}>
            {catalogue&&!imageCount?<View style={{flex:1,alignItems:'center',justifyContent:'center'}}>{catalogue.photosLoading?<ActivityIndicator color={colors.accent}/>:<Copy>Photos unavailable</Copy>}</View>:null}
            <ScrollView ref={galleryRef} horizontal pagingEnabled directionalLockEnabled showsHorizontalScrollIndicator={false}
              onScroll={settleImage} scrollEventThrottle={64} onMomentumScrollEnd={settleImage} onScrollEndDrag={settleImage} scrollEnabled={imageCount > 1}
              onContentSizeChange={catalogue?contentWidth=>{if(contentWidth>=width*(mediaIndex+1))galleryRef.current?.scrollTo({x:mediaIndex*width,animated:false});}:undefined}
              onLayout={() => galleryRef.current?.scrollTo({ x: mediaIndex * width, animated: false })}>
              {product.images.map((source, index) => <Pressable key={`${product.id}-${index}`} accessibilityRole="button"
                accessibilityLabel={`Open product photo ${index + 1} of ${imageCount}`} onPress={() => { updateSelection({ mediaIndex: index }); setGalleryOpen(true); }}
                style={{ width, height: heroHeight }}>
                {!catalogue||Math.abs(index-mediaIndex)<=1?<PreviewImage source={source} contentFit="cover" style={{ width, height: heroHeight }} accessibilityLabel={`${product.title}, photo ${index + 1}`} priority={index===mediaIndex?'high':'low'} showSkeleton />:null}
              </Pressable>)}
            </ScrollView>
            <View pointerEvents="none" style={[styles.galleryBadge, {top: insets.top + 66}]}><Ionicons name="sparkles-outline" color={colors.ink} size={12} /><Copy style={styles.galleryBadgeText}>{product.isLocal ? 'Local finds' : product.sourceLabel}</Copy></View>
            <View style={styles.galleryTools}>
              {imageCount>1?<Pressable testID="preview-product-motion" accessibilityRole="button" accessibilityLabel={catalogue?"View motion photos":"Open motion photo preview"} onPress={()=>setSheet('motion')} style={styles.galleryCounter}><Ionicons name="play-outline" size={14} color="#fff"/><Copy style={styles.galleryCounterText}>Preview</Copy></Pressable>:null}
              {!catalogue&&product.category==='Style'?<Pressable testID="preview-product-try-on-entry" accessibilityRole="button" accessibilityLabel="Open try-on" onPress={()=>setSheet('tryOn')} style={styles.galleryCounter}><Ionicons name="shirt-outline" size={14} color="#fff"/><Copy style={styles.galleryCounterText}>Try on</Copy></Pressable>:null}
              {imageCount>0?<Pressable accessibilityRole="button" accessibilityLabel="Open full product gallery" onPress={() => setGalleryOpen(true)} style={styles.galleryCounter}>
                <Ionicons name="expand-outline" size={13} color="#fff" /><Copy maxFontSizeMultiplier={1.2} style={styles.galleryCounterText}>{mediaIndex + 1} / {imageCount}</Copy>
              </Pressable>:null}
            </View>
            {catalogue&&imageCount>1?<View style={[styles.verticalVariantRail,{top:insets.top+66}]} accessibilityLabel="Product photos">
              <ScrollView showsVerticalScrollIndicator={false} nestedScrollEnabled bounces={false} contentContainerStyle={styles.variantRailContent} scrollEventThrottle={64} onScroll={event=>setRailStart(Math.max(0,Math.floor(event.nativeEvent.contentOffset.y/65)-2))}>
                {product.images.map((source,index)=><Pressable key={index} accessibilityRole="button" accessibilityLabel={'Show photo '+(index+1)}
                  accessibilityState={{selected:index===mediaIndex}} onPress={()=>goToImage(index)} style={styles.variantRailItem}>
                  <View style={[styles.variantImageFrame,index===mediaIndex&&styles.variantImageSelected]}>{(index>=railStart&&index<railStart+12)||Math.abs(index-mediaIndex)<=1?<PreviewImage source={source} style={styles.variantThumb} priority="low"/>:<View style={styles.variantThumb}/>}</View>
                  <Copy style={styles.variantRailLabel}>{index===0?'Photos':index+1}</Copy>
                </Pressable>)}
              </ScrollView>
            </View>:null}
            {primaryVariant && primaryVariant.values.length > 1 ? <View
              testID="preview-product-vertical-variants" style={[styles.verticalVariantRail, {top: insets.top + 66}]}
              accessibilityLabel={`${primaryVariant.label} variations`}>
              <ScrollView testID="preview-variant-vertical-scroll" showsVerticalScrollIndicator={false}
                nestedScrollEnabled bounces={false} contentContainerStyle={styles.variantRailContent}>
                <Pressable testID="preview-variant-gallery" accessibilityRole="button"
                  accessibilityLabel="Show product gallery" accessibilityState={{ selected: railChoice === null }}
                  onPress={() => { setRailChoice(null); goToImage(0); }}
                  style={styles.variantRailItem}>
                  <View style={[styles.variantImageFrame, railChoice === null && styles.variantImageSelected]}>
                    <PreviewImage source={product.images[0]} contentFit="cover" style={styles.variantThumb} />
                  </View>
                  <Copy numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.variantRailLabel}>Photos</Copy>
                </Pressable>
                {primaryVariant.values.map((value, index) => <Pressable key={value}
                  testID={`preview-variant-${primaryVariant.id}-${index}`}
                  accessibilityRole="radio" accessibilityLabel={`${primaryVariant.label}: ${value}`}
                  accessibilityState={{ checked: (selection.options[primaryVariant.id] || primaryVariant.values[0]) === value }}
                  onPress={() => chooseRailVariant(value, index)} style={styles.variantRailItem}>
                  <View style={[styles.variantImageFrame, railChoice === value && styles.variantImageSelected]}>
                    <PreviewImage source={product.images[Math.min(index, imageCount - 1)] || product.images[0]}
                      contentFit="cover" style={styles.variantThumb} />
                  </View>
                  <Copy numberOfLines={2} maxFontSizeMultiplier={1.15}
                    style={[styles.variantRailLabel, railChoice === value && styles.variantRailLabelSelected]}>{value}</Copy>
                </Pressable>)}
                <Pressable testID="preview-variant-all" accessibilityRole="button"
                  accessibilityLabel="View all product options" onPress={() => openOptions('choose')}
                  style={styles.variantAll}>
                  <Copy maxFontSizeMultiplier={1.2} style={styles.variantAllText}>All</Copy>
                  <Ionicons name="chevron-down" color="#fff" size={13} />
                </Pressable>
              </ScrollView>
            </View> : null}
          </View>

          <View style={styles.productIntro}>
            <View style={styles.priceRow}>
              <View style={styles.priceGroup}><Copy maxFontSizeMultiplier={1.35} style={styles.price}>{catalogue?formatShoppingPrice(product,variant?.price??product.price):formatPreviewPrice(product.price)}</Copy>
                {product.originalPrice && product.originalPrice > product.price ? <Copy style={styles.referencePrice}>{formatShoppingPrice(product,product.originalPrice)}</Copy> : null}
              </View>
              {!catalogue?<Copy testID="preview-product-sold" numberOfLines={1} style={styles.soldLabel}>{soldLabel}</Copy>:null}
            </View>
            {!catalogue?<>
            <PreviewProductCampaign product={product} active={active&&!overlayOpen} onOffer={()=>setSheet('coupon')}/>
            <Pressable testID="preview-product-shop-voucher" accessibilityRole="button"
              accessibilityLabel="View shop voucher" onPress={() => setSheet('coupon')}
              hitSlop={4} style={({pressed}) => [styles.inlineVoucher, pressed && styles.pressed]}>
              <Ionicons name="ticket-outline" size={13} color={colors.accent}/>
              <Copy style={styles.inlineVoucherText}>{showMultiOffer ? 'After multi-item offer' : 'After voucher'}{offerQuote.count > 1 ? ` (${offerQuote.count} items)` : ''} <Copy style={styles.inlineVoucherAmount}>{formatPreviewPrice(offerQuote.estimate / 100)}</Copy></Copy>
              <Copy style={styles.voucherNote}>{formatPreviewPrice(offerQuote.applied / 100)} {quote.applied>0?'applied':'available'}</Copy>
              <Ionicons name="chevron-forward" size={12} color={colors.accent}/>
            </Pressable>
             {quote.merchant>0?<View testID="preview-product-applied-shop" style={styles.inlineVoucher}><Copy style={styles.voucherNote}>Shop voucher</Copy><Copy style={styles.inlineVoucherText}>−{formatPreviewPrice(quote.merchant/100)}</Copy></View>:null}
             {quote.wantiss>0?<View testID="preview-product-applied-wantiss" style={styles.inlineVoucher}><Copy style={styles.voucherNote}>Wantiss voucher</Copy><Copy style={styles.inlineVoucherText}>−{formatPreviewPrice(quote.wantiss/100)}</Copy></View>:null}
            </>:null}
            <Copy accessibilityRole="header" numberOfLines={2} style={styles.productTitle}>{product.title}</Copy>
            {catalogue?(!hasAvailableVariant?<Copy style={styles.rowDetail}>Unavailable</Copy>:null):<PreviewPopularity product={product}/>}
          </View>

          <View style={styles.fineDivider} />
          <Pressable testID="preview-product-delivery" accessibilityRole="button" accessibilityLabel="View delivery and shipping details" onPress={() => setSheet('delivery')} style={styles.deliveryRow}>
            <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.ink}
              strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Path d="M2.5 5.5h12v12h-5m-5 0h-2v-12m12 3h4l3 4v5h-1.5m-5.5 0h2m-1.5-5h6.5"/>
              <Circle cx={7} cy={18} r={2.2}/><Circle cx={18} cy={18} r={2.2}/>
            </Svg>
            <View style={styles.flex}>
              <Copy testID="preview-product-delivery-dates" numberOfLines={1} style={[styles.rowTitle, styles.deliveryGreen]}>{catalogue?'Delivery address':pickupPoint ? 'Self-collection · ' + pickupPoint.ready.replace('Usually ready in ', '') : shipping.dateRange ? 'Est. delivery ' + shipping.dateRange : demoAddress ? 'Delivery address' : 'Choose a delivery address'}</Copy>
              <Copy testID="preview-product-delivery-shipping" numberOfLines={1} style={[styles.rowDetail, styles.deliveryGreen]}>{catalogue?(demoAddress?deliveryPlace+' · '+catalogue.delivery:catalogue.delivery):pickupPoint ? pickupPoint.region + ' · ' + (pickupPoint.fee ? formatPreviewPrice(pickupPoint.fee) : 'Free collection') : demoAddress ? deliveryPlace + (demoDelivery.account ? '' : ' · ' + (shipping.fee ? 'Shipping ' + formatPreviewPrice(shipping.fee) : 'Free shipping')) : 'Shipping details'}</Copy>
            </View>
            <Ionicons name="chevron-forward" size={15} color={colors.muted} />
          </Pressable>
          <View style={styles.insetDivider} />
          <Pressable testID="preview-product-guarantees" accessibilityRole="button" accessibilityLabel="View service guarantees" onPress={() => setSheet('guarantees')} style={styles.guaranteeRow}>
            <Ionicons name="shield-checkmark-outline" size={17} color={colors.ink}/>
            <Copy style={[styles.rowTitle, styles.flex]}>Service guarantees</Copy>
            <Copy style={styles.rowDetail}>Returns · Refunds</Copy><Ionicons name="chevron-forward" size={15} color={colors.muted}/>
          </Pressable>
          <View style={groupOffer ? styles.fineDivider : styles.insetDivider} />
          {groupOffer ? <PreviewWalletGroupSection product={product} offer={groupOffer} active={active && !overlayOpen}
            joinedGroupIds={joinedGroupIds} onSelect={setSelectedGroup}
            onLayout={initialFocus === 'group' ? event => setGroupOffset(event.nativeEvent.layout.y) : undefined}/> : null}
          {groupOffer ? <View style={styles.fineDivider} /> : null}
          {catalogue?.groupBuy??null}
          <Pressable accessibilityRole="button" accessibilityLabel="Choose options and quantity" onPress={() => openOptions('choose')} style={styles.infoRow}>
            <Ionicons name="options-outline" size={18} color={colors.ink} />
            <View style={styles.flex}><Copy style={styles.rowTitle}>Your selection</Copy><Copy style={styles.rowDetail}>{optionSummary || 'Standard selection'} · Qty {selection.quantity}</Copy></View>
            <View style={styles.selectionThumbs}>{product.images.slice(0, 2).map((source, index) => <PreviewImage key={index} source={source} style={styles.selectionThumb} contentFit="cover" />)}</View>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>

          <PreviewProductHighlights product={product} onOpen={()=>setSheet('attributes')}/>
          <View onLayout={event => recordSection('reviews', event)} style={[styles.section, styles.feedbackSection]}>
            <Pressable disabled={!!catalogue&&!catalogue.onCommunity} testID="preview-product-review-summary" accessibilityRole="button" accessibilityLabel={`View all ${ratingSummary.count} customer ratings`}
              onPress={() => {if(catalogue){catalogue.onCommunity?.('reviews');return;}setInitialReviewPhoto(null);setSheet('reviews');}} style={styles.reviewSummary}>
              <Copy style={styles.reviewScore}>{ratingSummary.count?ratingSummary.rating.toFixed(1):'—'}</Copy>
              <View style={styles.stars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {[1,2,3,4,5].map(star => <Ionicons key={star} name={ratingSummary.rating >= star ? 'star' : ratingSummary.rating >= star - 0.5 ? 'star-half' : 'star-outline'} size={12} color={colors.gold}/>)}
              </View>
              <Copy style={styles.reviewCount}>({ratingSummary.count})</Copy>
              {(!catalogue||catalogue.onCommunity)?<View style={styles.reviewMore}><Copy style={styles.headingAside}>View all</Copy><Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="m9 5 7 7-7 7"/></Svg></View>:null}
            </Pressable>
            <PreviewReviewPreviews product={product} reviews={reviews} onPhoto={openReviewPhoto}/>
            {catalogue?<><View style={styles.feedbackDivider}/>
             <Pressable style={styles.feedbackRow} onPress={()=>catalogue.onCommunity?.('reviews')}><Copy style={styles.feedbackLabel}>Shop feedback</Copy><Copy style={styles.headingAside}>{catalogue.community?.seller_rating!=null?catalogue.community.seller_rating.toFixed(1)+' · '+catalogue.community.seller_rating_count:'No feedback yet'}</Copy></Pressable>
             <View style={styles.feedbackDivider}/>
             <View style={styles.feedbackRow}><Copy style={styles.feedbackLabel}>Ask buyers</Copy></View>
             <Pressable style={styles.questionPrompt} onPress={()=>catalogue.onCommunity?.('questions')}><Copy style={styles.questionPromptText}>View questions or ask a buyer</Copy></Pressable>
            </>:<>
            <View style={styles.feedbackDivider}/>
            <Pressable testID="preview-product-shop-feedback" accessibilityRole="button" accessibilityLabel="View shop feedback"
              onPress={() => openShopFeedback()} style={styles.feedbackRow}>
              <Copy style={styles.feedbackLabel}>Shop feedback · {SHOP_FEEDBACK.length}</Copy>
              <View style={styles.reviewMore}><Copy style={styles.headingAside}>View all</Copy><Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="m9 5 7 7-7 7"/></Svg></View>
            </Pressable>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.feedbackTags}>
              {SHOP_FEEDBACK_TAGS.map(tag => <Pressable key={tag} testID={'preview-shop-feedback-tag-' + tag}
                accessibilityRole="button" accessibilityLabel={tag + ', ' + shopFeedbackForTag(tag).length + ' ratings'}
                onPress={() => openShopFeedback(tag)} style={styles.feedbackTag}>
                <Copy style={styles.feedbackTagText}>{tag} {shopFeedbackForTag(tag).length}</Copy>
              </Pressable>)}
            </ScrollView>
            <View style={styles.feedbackDivider}/>
            <Pressable testID="preview-product-questions" accessibilityRole="button" accessibilityLabel="View buyer questions"
              onPress={() => openQuestion()} style={styles.feedbackRow}>
              <Copy style={styles.feedbackLabel}>Ask buyers · {questionCount}</Copy>
              <View style={styles.reviewMore}><Copy style={styles.headingAside}>View all</Copy><Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="m9 5 7 7-7 7"/></Svg></View>
            </Pressable>
            <PreviewSuggestedQuestions questions={suggestedQuestions} onAsk={openQuestion}/>
            <Pressable testID="preview-product-ask-buyers" accessibilityRole="button" accessibilityLabel="Ask people who bought this product"
              onPress={() => openQuestion()} style={styles.questionPrompt}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M20 11.5a8 8 0 0 1-8 8H9l-4 2v-5a8 8 0 1 1 15-5Z"/><Path d="M10 9a2.5 2.5 0 1 1 4.3 1.7c-1.2 1-2.3 1.3-2.3 2.8"/><Circle cx={12} cy={16} r={0.5}/></Svg>
              <View style={styles.questionPromptDivider}/>
              <Copy numberOfLines={1} style={styles.questionPromptText}>Ask someone who bought this item</Copy>
              <View style={styles.questionPromptButton}><Copy style={styles.feedbackLabel}>Ask</Copy></View>
            </Pressable>
            </>}
          </View>

          <View onLayout={event => recordSection('shop', event)} style={[styles.section, styles.shopSection]} testID="preview-product-shop-info">
            <View style={styles.shopIdentityRow}>
              <Pressable testID="preview-shop-profile" accessibilityRole="button"
                accessibilityLabel={`Visit ${product.sellerName} shop`} onPress={visitShop} style={styles.sellerRow}>
                <View style={[styles.sellerAvatar, { backgroundColor: product.color }]}>
                  <ShopLinkIcon name="shop" size={26} color={colors.ink}/>
                </View>
                <View style={styles.flex}>
                  <Copy numberOfLines={1} style={styles.sellerName}>{product.sellerName}</Copy>
                  {catalogue?<Copy style={styles.sellerCaption}>{catalogue.community?.seller_rating!=null?catalogue.community.seller_rating.toFixed(1)+' · '+catalogue.community.seller_rating_count+' ratings':'No shop ratings yet'}</Copy>:<>
                  <View style={styles.shopRatingLine}>
                    <View style={styles.shopStars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                      {[1,2,3,4,5].map(star => <Ionicons key={star} name={shopItemRating >= star ? 'star' : shopItemRating >= star - 0.5 ? 'star-half' : 'star-outline'} size={11} color={colors.accent}/>)}
                    </View>
                    <Copy style={styles.shopRatingValue}>{shopItemRating.toFixed(1)}</Copy>
                    <Copy style={styles.sellerCaption}>· {credibility.followers.toLocaleString('en-PH')} followers</Copy>
                  </View>
                  {credibility.badges.length?<View style={styles.shopCredibility}>{credibility.badges.map(badge=><Copy key={badge} numberOfLines={1} style={styles.shopBadge}>{badge}</Copy>)}</View>:null}
                  </>}
                </View>
              </Pressable>
              <Pressable disabled={!!catalogue&&!catalogue.preferencesReady} testID="preview-product-follow-shop" accessibilityRole="button"
                accessibilityLabel={`${following ? 'Unfollow' : 'Follow'} ${product.sellerName}`}
                accessibilityState={{selected: following}} aria-pressed={following}
                onPress={onToggleFollow} style={[styles.shopFollow, following && styles.shopFollowing]}>
                <Copy style={styles.shopFollowText}>{following ? 'Following' : '+ Follow'}</Copy>
              </Pressable>
            </View>
            {catalogue?<View style={styles.shopStats} testID="preview-shop-summary">
              {([{label:'Item quality',detail:'No ratings yet'},{label:'Delivery',detail:catalogue.delivery},{label:'Service',detail:catalogue.returns}]).map(metric=><View key={metric.label} style={styles.shopStat}>
                <Copy style={styles.shopStatLabel}>{metric.label}</Copy><Copy numberOfLines={2} style={styles.shopStatDetail}>{metric.detail}</Copy>
              </View>)}
            </View>:<View style={styles.shopStats} testID="preview-shop-summary">
              <Pressable testID="preview-shop-item-quality" accessibilityRole="button"
                accessibilityLabel="View shop item quality performance" onPress={()=>actions.onShopImpression?.(product.sellerId)} style={styles.shopStat}>
                <View style={styles.shopMetricLine}><Copy style={styles.shopStatLabel}>Item quality</Copy><Copy style={styles.shopStatValue}>{shopItemRating.toFixed(1)}</Copy></View>
                <Copy style={styles.shopStatDetail}>Avg. item rating</Copy>
              </Pressable>
              <Pressable testID="preview-shop-delivery" accessibilityRole="button"
                accessibilityLabel="View shop delivery performance" onPress={()=>actions.onShopImpression?.(product.sellerId)} style={styles.shopStat}>
                <View style={styles.shopMetricLine}><Copy style={styles.shopStatLabel}>Delivery</Copy><Copy style={styles.shopStatValue}>4.8</Copy></View>
                <Copy style={styles.shopStatDetail}>Dispatch in 1–3 days</Copy>
              </Pressable>
              <Pressable testID="preview-shop-service" accessibilityRole="button"
                accessibilityLabel="View shop service performance" onPress={()=>actions.onShopImpression?.(product.sellerId)} style={styles.shopStat}>
                <View style={styles.shopMetricLine}><Copy style={styles.shopStatLabel}>Service</Copy><Copy style={styles.shopStatValue}>4.5</Copy></View>
                <Copy style={styles.shopStatDetail}>Returns &amp; refunds</Copy>
              </Pressable>
            </View>}
            <View style={styles.shopLinks}>
              <Pressable testID="preview-shop-visit" accessibilityRole="button"
                accessibilityLabel={`Explore ${product.sellerName} shop`} onPress={visitShop} style={styles.shopLink}>
                <ShopLinkIcon name="shop"/>
                <Copy style={styles.shopLinkText}>Visit shop</Copy>
              </Pressable>
              <View style={styles.shopLinkDivider}/>
              <Pressable testID="preview-shop-all-listings" accessibilityRole="button"
                accessibilityLabel={`See all ${product.sellerName} products`} onPress={visitShopProducts} style={styles.shopLink}>
                <ShopLinkIcon name="bag"/>
                <Copy style={styles.shopLinkText}>All products</Copy>
              </Pressable>
            </View>
          </View>
          <PreviewShopRecommendations sellerName={product.sellerName} items={shopListings}
            width={width} cover={catalogue?.cover} onProduct={actions.onProduct} onShop={visitShopProducts} onGroupBuy={actions.onGroupProduct}/>
          {catalogue?.sizeGuide ? <View onLayout={event => recordSection('size', event)}>{catalogue.sizeGuide}</View> : garmentSizeOption ? <View onLayout={event => recordSection('size', event)}>
            <PreviewSizeAssistant product={product} option={garmentSizeOption}
              selectedSize={selection.options[garmentSizeOption.id] || garmentSizeOption.values[0]}
              onChooseSize={value => {
                if (!garmentSizeOption.values.includes(value)) return;
                updateSelection({options: {...selectionRef.current.options, [garmentSizeOption.id]: value}});
              }}/>
          </View> : null}
          <View onLayout={event => recordSection('details', event)} style={styles.section}>
            <SectionHeading title="Product details" />
            {quantityTable}<Copy style={styles.description}>{product.description}</Copy>
            <View style={styles.specs}>{product.specs.map((spec, index) => <View key={`${spec.label}-${index}`} style={[styles.specRow, index === product.specs.length - 1 && styles.lastSpec]}>
              <Copy style={styles.specLabel}>{spec.label}</Copy><Copy style={styles.specValue}>{spec.value}</Copy>
            </View>)}</View>
            <PreviewProductDetailImages product={product} defer={!!catalogue&&!detailsReady}/>
          </View>

          <View onLayout={event => recordSection('recommended', event)} style={styles.relatedSection}>
            <View style={styles.relatedHeading}><Copy accessibilityRole="header" style={styles.sectionTitle}>You may also like</Copy></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.relatedRail}>
              {related.map(item => <PreviewProductTile key={item.id} product={item} onPress={() => actions.onProduct(item.id)} width={Math.min(172, (width - 42) / 2)} cover={catalogue?.cover} showSkeleton />)}
            </ScrollView>
          </View>
        </ScrollView>
        {showStickyTabs ? <View testID="preview-product-sticky-tabs" style={[styles.sectionTabs, styles.stickySectionTabs, {top: stickyTop}]} accessibilityRole="tablist">
          {sectionTabs.map(section => <Pressable key={section.id} accessibilityRole="tab" aria-selected={activeSection === section.id} accessibilityState={{selected: activeSection === section.id}}
            onPress={() => jumpToSection(section.id)} hitSlop={{top: 5, bottom: 5}} style={styles.sectionTab}>
            <Copy maxFontSizeMultiplier={1.35} style={[styles.tabText, activeSection === section.id && styles.tabSelected]}>{section.label}</Copy>
            {activeSection === section.id ? <View style={styles.tabUnderline}/> : null}
          </Pressable>)}
        </View> : null}
        <View pointerEvents="box-none" testID="preview-product-image-header"
          style={[styles.heroHeader, {paddingTop: insets.top}, showStickyTabs && styles.heroHeaderScrolled]}>
          <View pointerEvents="box-none" style={styles.heroHeaderRow}>
            <Pressable testID="preview-back" accessibilityRole="button" accessibilityLabel="Go back"
              onPress={pageBack} hitSlop={4} style={({pressed}) => [styles.heroHeaderButton, showStickyTabs && styles.heroHeaderButtonPlain, pressed && styles.pressed]}>
              <ProductChromeIcon name="back" color={headerInk}/>
            </Pressable>
            {showStickyTabs ? <Pressable testID="preview-product-header-search"
              accessibilityRole="button" accessibilityLabel="Search products"
              onPress={() => actions.onSearch(product.title)} hitSlop={2}
              style={({pressed}) => [styles.heroHeaderSearch, pressed && styles.pressed]}>
              <ProductChromeIcon name="search" color={colors.muted}/>
              <Copy numberOfLines={1} style={styles.heroHeaderSearchText}>{product.title}</Copy>
            </Pressable> : <View style={styles.heroHeaderSpacer}/>}
            <Pressable testID="preview-product-share" accessibilityRole="button" accessibilityLabel="Share product"
              onPress={() => catalogue?shareCatalogue():setSheet('share')} hitSlop={4} style={({pressed}) => [styles.heroHeaderButton, showStickyTabs && styles.heroHeaderButtonPlain, pressed && styles.pressed]}>
              <ProductChromeIcon name="share" color={headerInk}/>
            </Pressable>
            <Pressable testID="preview-product-cart" accessibilityRole="button"
              accessibilityLabel={`Cart, ${cartCount} items`} onPress={actions.onCart} hitSlop={4}
              style={({pressed}) => [styles.heroHeaderButton, showStickyTabs && styles.heroHeaderButtonPlain, pressed && styles.pressed]}>
              <ProductChromeIcon name="cart" color={headerInk}/>
              {cartCount > 0 ? <View style={styles.headerCount}><Copy style={styles.countText}>{cartCount > 99 ? '99+' : cartCount}</Copy></View> : null}
            </Pressable>
            <Pressable testID="preview-product-more" accessibilityRole="button" accessibilityLabel="Open product quick menu"
              onPress={() => setMenuSection('options')} hitSlop={4}
              style={({pressed}) => [styles.heroHeaderButton, styles.heroHeaderDots, showStickyTabs && styles.heroHeaderButtonPlain, pressed && styles.pressed]}>
              {QUICK_MENU_DOT_SIZES.map(size => <View key={size} pointerEvents="none"
                style={{width: size, height: size, borderRadius: size / 2, backgroundColor: headerInk}}/>)}
            </Pressable>
          </View>
        </View>
        </View>

        <View pointerEvents="box-none" style={styles.floatingDock}>
        {notice ? <View accessibilityLiveRegion="polite" onLayout={event => setNoticeHeight(event.nativeEvent.layout.height)} style={styles.notice}><Ionicons name="checkmark-circle" size={17} color={colors.accent} /><Copy style={styles.noticeText}>{notice}</Copy><Pressable accessibilityRole="button" accessibilityLabel="Dismiss cart message" onPress={() => setNotice('')} style={styles.noticeClose}><Ionicons name="close" size={17} color={colors.muted} /></Pressable></View> : null}
        <View testID="preview-product-dock" onLayout={event => setDockHeight(event.nativeEvent.layout.height)} pointerEvents="box-none" style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 8) }]}>
          <View style={[styles.dockPill, stackPurchaseDock && styles.dockStack]}>
          <View style={[styles.dockUtilities, stackPurchaseDock && styles.dockUtilitiesWide]}>
            <SmallAction icon="shop" label="Shop" onPress={visitShop} />
            <SmallAction icon="save" label={saved ? 'Saved' : 'Save'} selected={saved} onPress={catalogue&&!catalogue.preferencesReady?undefined:() => actions.onToggleFavorite(product.id)} />{catalogue?.wishlistPrivacy?<Pressable accessibilityRole="button" accessibilityLabel="Wishlist privacy" onPress={catalogue.wishlistPrivacy}><Text style={{fontSize:11,color:colors.muted}}>Privacy</Text></Pressable>:null}
            <SmallAction icon="support" label="Message" onPress={() => actions.onMessage(product.id)} />
          </View>
          <View style={[styles.dockButtons, stackPurchaseDock && styles.dockButtonsStack]}>
            <Pressable testID="preview-product-add" disabled={!!catalogue&&catalogue.busy} accessibilityRole="button" onPress={() => openOptions('add')} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}><Copy maxFontSizeMultiplier={1.3} style={styles.addText}>Add to cart</Copy></Pressable>
            <Pressable testID="preview-product-buy" disabled={!!catalogue&&catalogue.busy} accessibilityRole="button" onPress={() => openOptions('buy')} style={({ pressed }) => [styles.buyButton, pressed && styles.pressed]}><Copy maxFontSizeMultiplier={1.3} style={styles.buyText}>Buy now</Copy></Pressable>
          </View>
          </View>
        </View>
        </View>

        {showReturnTop && !overlayOpen && active?<Pressable testID="preview-product-return-top" accessibilityRole="button" accessibilityLabel="Return to top" onPress={()=>jumpToSection('product')} style={[styles.returnTop,{bottom:dockHeight+(notice?noticeHeight:0)+18+(product.live&&!liveDismissed?170:0)}]}><Svg width={20} height={20} viewBox="0 0 24 24" stroke={colors.ink} fill="none" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M5 4h14M12 20V8m-5 5 5-5 5 5"/></Svg><Copy style={styles.returnTopText}>Top</Copy></Pressable>:null}
        {product.live && !liveDismissed && !overlayOpen && active ? <View testID="preview-product-live-poster" style={[styles.liveFloat, { bottom: dockHeight + (notice ? noticeHeight : 0) + 18 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Open product showcase for ${product.title}`} onPress={() => actions.onLive(product.id)} style={styles.livePoster}>
            <PreviewImage source={product.live.poster} contentFit="cover" style={styles.liveImage} />
            
            <View style={styles.livePlay}><Ionicons name="play" size={17} color="#fff" /></View>
            <View style={styles.liveCaption}><View style={styles.liveDot} /><Copy maxFontSizeMultiplier={1.2} style={styles.liveLabel}>Showcase</Copy></View>
          </Pressable>
          <Pressable testID="preview-product-live-close" accessibilityRole="button" accessibilityLabel="Dismiss showcase" hitSlop={8} onPress={() => setLiveDismissed(true)} style={styles.liveClose}><Ionicons name="close" size={15} color="#fff" /></Pressable>
        </View> : null}
      </View>

      {selectedGroup && groupOffer && active ? <PreviewWalletGroupJoinOverlay key={selectedGroup.id}
        product={product} offer={groupOffer} group={selectedGroup}
        joined={joinedGroupIds.includes(selectedGroup.id)} commitmentsUsdCents={previewCommitmentsUsdCents}
        onClose={() => setSelectedGroup(null)} onPreviewJoin={onPreviewJoinGroup} /> : null}
      {galleryOpen ? <View testID="preview-product-gallery" role="dialog" accessibilityLabel="Product photo gallery" aria-modal accessibilityViewIsModal
        onAccessibilityEscape={pageBack} pointerEvents={sheet || gallerySearch?.stage === 'results' ? 'none' : 'auto'}
        accessibilityElementsHidden={!!sheet || gallerySearch?.stage === 'results'}
        importantForAccessibility={sheet || gallerySearch?.stage === 'results' ? 'no-hide-descendants' : 'auto'}
        style={styles.fullscreen}>
        <View style={[styles.fullscreenHeader, { paddingTop: insets.top + 10 }]}>
          <Pressable testID="preview-gallery-back" accessibilityRole="button" accessibilityLabel="Close full product gallery" onPress={pageBack} style={styles.fullscreenClose}><ProductChromeIcon name="back" color="#fff"/></Pressable>
          <Copy style={styles.fullscreenCount}>{mediaIndex + 1} / {imageCount}</Copy>
          <Pressable testID="preview-gallery-find-similar" accessibilityRole="button" accessibilityLabel="Find similar products for the displayed photo"
            accessibilityState={{disabled:!!gallerySearch || imageCount === 0}} disabled={!!gallerySearch || imageCount === 0}
            onPress={startGalleryScan} style={styles.fullscreenScan}>
            <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m12-1 3 3"/><Circle cx={11} cy={11} r={4}/>
            </Svg><Copy style={styles.fullscreenScanText}>Find similar</Copy>
          </Pressable>
          <Pressable testID="preview-gallery-share" accessibilityRole="button" accessibilityLabel="Share this product"
            disabled={!!gallerySearch} onPress={() => {if(catalogue)shareCatalogue();else{setSharePrepared(false);setSheet('share');}}} style={styles.fullscreenClose}><ProductChromeIcon name="share" color="#fff"/></Pressable>
        </View>
        <View style={styles.fullscreenMedia} onLayout={event => {
          const next = Math.round(event.nativeEvent.layout.height);
          if (next > 0) setFullscreenMediaHeight(next);
        }}>
          <ScrollView ref={fullscreenRef} horizontal pagingEnabled directionalLockEnabled showsHorizontalScrollIndicator={false}
            style={styles.flex} scrollEnabled={imageCount > 1 && !gallerySearch && !sheet}
            onScroll={settleImage} scrollEventThrottle={64} onMomentumScrollEnd={event => { settleImage(event); galleryRef.current?.scrollTo({ x: Math.round(event.nativeEvent.contentOffset.x / width) * width, animated: false }); }}
            onScrollEndDrag={settleImage} onLayout={() => fullscreenRef.current?.scrollTo({ x: mediaIndex * width, animated: false })}>
            {product.images.map((source, index) => <View key={index} style={{ width, height: Math.max(1, fullscreenMediaHeight), justifyContent: 'center' }}>
              {!catalogue||Math.abs(index-mediaIndex)<=1?<PreviewImage source={source} contentFit="contain" accessibilityLabel={`${product.title}, photo ${index + 1}`} style={{ width, height: Math.max(1, fullscreenMediaHeight), backgroundColor: 'transparent' }} priority={index===mediaIndex?'high':'low'} showSkeleton />:null}
            </View>)}
          </ScrollView>
          {gallerySearch?.stage === 'scanning' ? <View testID="preview-gallery-scan-overlay" pointerEvents="none" style={styles.fullscreenScanOverlay}>
            {!reducedMotion ? <Animated.View style={[styles.fullscreenScanLine, {transform: [{translateY: scanProgress.interpolate({inputRange: [0, 1], outputRange: [0, Math.max(0, fullscreenMediaHeight - 2)]})}]}]}/> : null}
            <View style={styles.fullscreenScanNotice}><Copy accessibilityLiveRegion="polite" style={styles.fullscreenScanText}>Finding similar products…</Copy></View>
          </View> : null}
        </View>
        <ScrollView horizontal scrollEnabled={!gallerySearch && !sheet} showsHorizontalScrollIndicator={false}
          style={styles.fullscreenThumbScroll} contentContainerStyle={styles.fullscreenThumbs} scrollEventThrottle={64} onScroll={catalogue?event=>setThumbStart(Math.max(0,Math.floor(event.nativeEvent.contentOffset.x/56)-2)):undefined}>
          {product.images.map((source, index) => <Pressable key={index} accessibilityRole="button" accessibilityLabel={`Show gallery photo ${index + 1}`}
            aria-pressed={mediaIndex === index} accessibilityState={{ selected: mediaIndex === index }} disabled={!!gallerySearch || !!sheet}
            onPress={() => goToImage(index)} style={[styles.fullscreenThumb, mediaIndex === index && styles.fullscreenThumbSelected]}>
            {!catalogue||index>=thumbStart&&index<thumbStart+14||Math.abs(index-mediaIndex)<=1?<PreviewImage source={source} contentFit="cover" style={styles.fullscreenThumbImage} priority="low"/>:<View style={styles.fullscreenThumbImage}/>}
          </Pressable>)}
        </ScrollView>
        {notice ? <View style={styles.fullscreenNotice}><Copy accessibilityLiveRegion="polite" style={styles.fullscreenNoticeText}>{notice}</Copy><Pressable accessibilityRole="button" accessibilityLabel="Dismiss gallery cart message" onPress={() => setNotice('')} hitSlop={6}><Ionicons name="close" color="#fff" size={15}/></Pressable></View> : null}
        <View testID="preview-gallery-purchase-dock" style={[styles.fullscreenDock, {paddingBottom: Math.max(insets.bottom, 10)}, narrowDock && styles.fullscreenDockNarrow]}>
          <View style={styles.fullscreenPriceBox}>
            <Copy style={styles.fullscreenPriceHint}>{catalogue?'Unit price':<>{showMultiOffer ? 'After multi-item offer' : 'After voucher'}{offerQuote.count > 1 ? ` · ${offerQuote.count} items` : ''}</>}</Copy>
            <Copy maxFontSizeMultiplier={1.3} style={styles.fullscreenPrice}>{catalogue?formatShoppingPrice(product,variant?.price??product.price):formatPreviewPrice(offerQuote.estimate / 100)}</Copy>
          </View>
          <View style={[styles.fullscreenDockButtons, narrowDock && styles.fullscreenDockButtonsNarrow]}>
            <Pressable testID="preview-gallery-add" accessibilityRole="button" accessibilityLabel="Add to cart from gallery" disabled={!!gallerySearch||!!catalogue&&catalogue.busy}
              onPress={() => openOptions('add')} style={({pressed}) => [styles.addButton, pressed && styles.pressed]}><Copy maxFontSizeMultiplier={1.3} style={styles.addText}>Add to cart</Copy></Pressable>
            <Pressable testID="preview-gallery-buy" accessibilityRole="button" accessibilityLabel="Buy now from gallery" disabled={!!gallerySearch||!!catalogue&&catalogue.busy}
              onPress={() => openOptions('buy')} style={({pressed}) => [styles.buyButton, pressed && styles.pressed]}><Copy maxFontSizeMultiplier={1.3} style={styles.buyText}>Buy now</Copy></Pressable>
          </View>
        </View>
      </View> : null}
      {galleryOpen && gallerySearch?.stage === 'results' ? <PreviewScreenshotSearchSheet
        key={`gallery-${product.id}-${gallerySearch.photo}`} product={product} origin="gallery" initialPhotoIndex={gallerySearch.photo}
        onClose={() => setGallerySearch(null)} onProduct={actions.onProduct} onShop={actions.onShop} catalogue={catalogue?.similar}/> : null}

      {!catalogue && sheet && (active || sheet==='reviews' || sheet==='questions') && isDisclosure(sheet) ? <PreviewProductDisclosureSheet key={sheet} active={active}
        kind={sheet} product={product} selection={selection} voucherChoice={voucherChoice} onVoucherChoice={onVoucherChoice}
        delivery={demoDelivery} onDelivery={applyDemoDelivery} reviewState={reviewState} onReviewState={setReviewState}
        height={window.height} bottomInset={insets.bottom} reducedMotion={reducedMotion}
        initialReviewPhoto={sheet==='reviews'?initialReviewPhoto:null} initialQuestion={sheet==='questions'?questionDraft:''} initialShopFeedbackTag={shopFeedbackTag} onContactShop={() => actions.onMessage(product.id)}
        onClose={() => setSheet(null)} registerBack={registerDisclosureBack} renderDock={renderDisclosureDock}
        onCommunityAdd={() => openOptions('add')} onCommunityBuy={() => openOptions('buy')}
        onCommunityNavigate={action => {
          if(action==='Product'){actions.onProduct(product.id);return true;}
          if(action==='Saved'&&actions.onSaved){actions.onSaved();return true;}
          if(action==='Home'){actions.onExitHome();return true;}
          if(action==='Cart'){actions.onCart();return true;}
          if(action==='Messages'){actions.onMessage(product.id);return true;}
          // Official platform support is separate from the merchant conversation.
          return false;
        }}/> : null}
      {catalogue&&active&&sheet==='delivery'?<CartAddressSheet delivery={demoDelivery} onChange={applyDemoDelivery} onClose={()=>setSheet(null)} backRef={disclosureBack}/>:null}
      {catalogue&&active&&sheet==='guarantees'?<ProductSheetLayer title="Service guarantees"
        onClose={()=>setSheet(null)} maxHeight={sheetHeight} bottomInset={insets.bottom}>
        <Copy style={styles.description}>{catalogue.returns}</Copy>
      </ProductSheetLayer>:null}
      {sheet && active && !isDisclosure(sheet) ? <ProductSheetLayer title={sheet === 'options' ? 'Make it yours' : sheet === 'share' ? 'Share a good find' : sheet === 'attributes' ? 'Product information' : sheet === 'motion' ? 'Product preview' : sheet === 'tryOn' ? 'Try-on preview' : 'Ask the shop'}
        onClose={() => setSheet(null)} maxHeight={sheetHeight} bottomInset={insets.bottom}
        footer={sheet === 'options' ? <Pressable testID="preview-product-confirm-selection" accessibilityRole="button" disabled={!canConfirmCatalogue} onPress={confirmSelection} style={[styles.sheetPrimary,!canConfirmCatalogue&&{opacity:.45}]}><Copy style={styles.sheetPrimaryText}>{selectionIntent === 'buy' ? 'Continue to checkout' : selectionIntent === 'add' ? 'Add to cart' : 'Keep this selection'}</Copy></Pressable> : undefined}>
        {sheet === 'options' ? <>
          <View style={styles.optionProduct}>{imageCount?<PreviewImage source={product.images[catalogue?selection.mediaIndex:mediaIndex] || product.images[0]} contentFit="cover" style={styles.optionProductImage} />:null}<View style={styles.flex}><Copy style={styles.optionPrice}>{catalogue?(variant?formatShoppingPrice(product,(generalQuantityUnitPrice(quantityTiers,selection.quantity,Math.round(variant.price*100))??Math.round(variant.price*100))/100):'Choose options'):formatPreviewPrice(product.price)}</Copy><Copy style={styles.optionPriceHint}>Unit price</Copy><Copy numberOfLines={2} style={styles.optionProductTitle}>{product.title}</Copy></View></View>
          {catalogue?.renderOptions?catalogue.renderOptions(selection,updateSelection):catalogue?.variants.length?<View style={styles.optionGroup}>
            <Copy style={styles.optionLabel}>Variant</Copy>
            <View role="radiogroup" accessibilityLabel="Variant" style={styles.optionChoices}>{catalogue.variants.map(option=><Pressable key={option.id}
              accessibilityRole="radio" accessibilityState={{checked:variant?.id===option.id}} onPress={()=>updateSelection({options:{sku:option.id}})}
              style={[styles.optionChoice,variant?.id===option.id&&styles.optionChoiceSelected]}>
              <Copy style={styles.optionChoiceText}>{option.name} · {formatShoppingPrice(product,option.price)}{option.available?'':' · Unavailable'}</Copy>
            </Pressable>)}</View>
          </View>:null}
          {product.options.map(option => <View key={option.id} style={styles.optionGroup}><Copy style={styles.optionLabel}>{option.label}<Copy style={styles.optionCurrent}> · {selection.options[option.id] || option.values[0]}</Copy></Copy><View role="radiogroup" accessibilityLabel={option.label} style={styles.optionChoices}>{option.values.map(value => {
            const selected = (selection.options[option.id] || option.values[0]) === value;
            return <Pressable key={value} accessibilityRole="radio" accessibilityLabel={`${option.label}: ${value}`} aria-checked={selected} accessibilityState={{ checked: selected }} onPress={() => { updateSelection({ options: { ...selectionRef.current.options, [option.id]: value } }); if (option.id === primaryVariant?.id) setRailChoice(value); }} style={[styles.optionChoice, selected && styles.optionChoiceSelected]}><Copy style={[styles.optionChoiceText, selected && styles.accent]}>{value}</Copy>{selected ? <Ionicons name="checkmark" size={14} color={colors.accent} /> : null}</Pressable>;
          })}</View></View>)}
          {quantityTable}
          <View style={styles.quantityRow}><View style={styles.flex}><Copy style={styles.optionLabel}>Quantity</Copy><Copy style={styles.optionPriceHint}>{catalogue?'1–'+optionMax:'1–99'}</Copy></View><View style={styles.stepper}><Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" accessibilityState={{ disabled: selection.quantity <= 1 }} disabled={selection.quantity <= 1} onPress={() => updateSelection({ quantity: Math.max(1, selectionRef.current.quantity - 1) })} style={styles.stepperButton}><Ionicons name="remove" size={19} color={selection.quantity <= 1 ? colors.line : colors.ink} /></Pressable>{catalogue?<TextInput accessibilityLabel="Quantity" selectTextOnFocus keyboardType="number-pad" maxLength={5} value={String(selection.quantity)} onChangeText={value=>{if(/^\d+$/.test(value))updateSelection({quantity:Math.max(1,Math.min(optionMax,Number(value)))});}} style={[styles.quantity,{color:colors.ink,minWidth:40,padding:0}]}/>:<Copy accessibilityLiveRegion="polite" style={styles.quantity}>{selection.quantity}</Copy>}<Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" accessibilityState={{ disabled: selection.quantity >= optionMax }} disabled={selection.quantity >= optionMax} onPress={() => updateSelection({ quantity: Math.min(optionMax, selectionRef.current.quantity + 1) })} style={styles.stepperButton}><Ionicons name="add" size={19} color={selection.quantity >= optionMax ? colors.line : colors.ink} /></Pressable></View></View>
          {!catalogue?<>
          <VoucherEntry groups={voucherGroups} value={voucherChoice} onPress={()=>setOptionsVouchers(value=>!value)} testID="preview-variant-vouchers"/>
           {optionsVouchers?<VoucherChoices groups={voucherGroups} value={voucherChoice} onChange={onVoucherChoice}/>:null}
           <View style={styles.sampleTotal}><Copy style={styles.rowDetail}>Items before discount</Copy><Copy>{formatPreviewPrice(quote.before/100)}</Copy></View>
           {([{label:'Price reduction',value:quote.markdown},{label:'Multi-item discount',value:quote.quantitySaving},{label:'Shop voucher',value:quote.merchant},{label:'Wantiss voucher',value:quote.wantiss}]).filter(row=>row.value>0).map(row=><View key={row.label} style={styles.sampleTotal}><Copy style={styles.rowDetail}>{row.label}</Copy><Copy style={styles.accent}>−{formatPreviewPrice(row.value/100)}</Copy></View>)}
           <View style={styles.sampleTotal}><Copy style={styles.rowDetail}>Item total</Copy><Copy style={styles.totalPrice}>{formatPreviewPrice(quote.estimate/100)}</Copy></View>
           </>:null}
        </> : null}
        {sheet==='motion'?<PreviewProductMotion product={product} start={mediaIndex} onPhoto={index=>{setSheet(null);goToImage(index,false);}}/>:null}
        {sheet==='tryOn'?<PreviewTryOnDesign product={product} selection={selection} onChoose={(id,value)=>{updateSelection({options:{...selectionRef.current.options,[id]:value}});if(id===primaryVariant?.id)setRailChoice(value);setSheet(null);}}/>:null}
        {sheet === 'attributes'?<>{quantityTable}<Copy style={styles.description}>{product.description}</Copy><View style={styles.specs}>{product.specs.map((spec,index)=><View key={index} style={styles.specRow}><Copy style={styles.specLabel}>{spec.label}</Copy><Copy style={styles.specValue}>{spec.value}</Copy></View>)}</View><Pressable accessibilityRole="button" onPress={()=>{setSheet(null);jumpToSection('details');}} style={styles.sheetPrimary}><Copy style={styles.sheetPrimaryText}>View product details</Copy></Pressable></>:null}
        {sheet === 'share' ? <>
          <View style={styles.shareCard}><PreviewImage source={galleryOpen ? (product.images[mediaIndex] || product.images[0]) : product.images[0]} contentFit="cover" style={styles.shareImage} /><View style={styles.shareCopy}><Copy style={styles.shareBrand}>Wantiss.</Copy><Copy style={styles.shareTitle}>{product.title}</Copy><Copy style={styles.sharePrice}>{formatPreviewPrice(product.price)}</Copy></View></View>
          <Pressable accessibilityRole="button" onPress={() => setSharePrepared(value => !value)} style={styles.sheetPrimary}><Ionicons name={sharePrepared ? 'checkmark-circle-outline' : 'share-outline'} size={18} color="#fff" /><Copy style={styles.sheetPrimaryText}>{sharePrepared ? 'Card ready' : 'Prepare share card'}</Copy></Pressable>
          {sharePrepared ? <Copy accessibilityLiveRegion="polite" style={styles.shareStatus}>Card ready. No message or link has been sent.</Copy> : null}
        </> : null}
        {sheet === 'support' ? <>
          <View style={styles.supportSeller}><View style={styles.supportAvatar}><Ionicons name="storefront-outline" size={22} color={colors.accent} /></View><View style={styles.flex}><Copy style={styles.sellerName}>{product.sellerName}</Copy><Copy style={styles.sellerCaption}>Seller support</Copy></View></View>
          <View style={styles.chatBubble}><Copy style={styles.chatText}>Hello! How can we help with this item?</Copy></View>
          <View style={styles.supportTopics}>{Object.keys(supportAnswers).map(topic => <Pressable key={topic} accessibilityRole="button" aria-pressed={supportTopic === topic} accessibilityState={{ selected: supportTopic === topic }} onPress={() => setSupportTopic(topic)} style={[styles.supportTopic, supportTopic === topic && styles.optionChoiceSelected]}><Copy style={styles.supportTopicText}>{topic}</Copy><Ionicons name="chevron-forward" size={14} color={colors.accent} /></Pressable>)}</View>
          {supportTopic ? <><View style={styles.ownChatBubble}><Copy style={styles.chatText}>{supportTopic}</Copy></View><View accessibilityLiveRegion="polite" style={styles.chatBubble}><Copy style={styles.chatText}>{supportAnswers[supportTopic]}</Copy></View></> : null}
          <Copy style={styles.sheetFootnote}>No message is sent to the shop.</Copy>
        </> : null}
      </ProductSheetLayer> : null}
      {catalogue&&menuSection&&active?catalogue.menu(()=>setMenuSection(null)):null}
      {!catalogue && menuSection && active ? <PreviewMerchantMenu section={menuSection} product={product}
        kind="seller" following={following} saved={saved}
        onClose={() => setMenuSection(null)} onSection={setMenuSection}
        onShop={visitShop} onFollow={onToggleFollow}
        onSave={() => actions.onToggleFavorite(product.id)}
        onCompare={() => actions.onCompareOffers(product.id)}
        onMessage={() => actions.onMessage(product.id)}
        onCart={actions.onCart} onExitHome={actions.onExitHome}/> : null}
    </View>
  );
}

const useTheme=()=>useCommerceTheme(styles,colors);
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.surface },
  flex: { flex: 1, minWidth: 0 },
  copy: { color: colors.ink, fontSize: 13, lineHeight: 19 },
  accent: { color: colors.accent },
  deliveryGreen: { color: colors.green },
  pressed: { opacity: 0.68 },
  heroHeader: {position: 'absolute', top: 0, left: 0, right: 0, zIndex: 15, elevation: 8, paddingBottom: 6},
  heroHeaderScrolled: {backgroundColor: PRODUCT_CHROME_SURFACE, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line},
  heroHeaderRow: {height: 46, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 5},
  heroHeaderButton: {width: 42, height: 44, borderRadius: 9, backgroundColor: 'rgba(32,29,31,0.53)',
    alignItems: 'center', justifyContent: 'center'},
  heroHeaderButtonPlain: {backgroundColor: 'transparent', borderRadius: 0},
  heroHeaderSpacer: {flex: 1},
  heroHeaderSearch: {flex: 1, minWidth: 0, height: 34, borderRadius: 10,
    backgroundColor: '#F2F2F4', paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 6},
  heroHeaderSearchText: {flex: 1, fontSize: 12, lineHeight: 17, color: colors.muted},
  // Match the shared Wantiss floating quick-menu pill (49x42, radius 22).
  heroHeaderDots: {width: 49, height: 42, borderRadius: 22, flexDirection: 'row', gap: 3},
  headerCount: { position: 'absolute', right: 0, top: 3, backgroundColor: colors.accent, borderRadius: 9, paddingHorizontal: 4, minWidth: 17, alignItems: 'center' },
  scrollViewport: { flex: 1, position: 'relative' },
  sectionTabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, backgroundColor: PRODUCT_CHROME_SURFACE },
  stickySectionTabs: { position: 'absolute', left: 0, right: 0, zIndex: 6, elevation: 5 },
  sectionTab: { flex: 1, minHeight: PRODUCT_SECTION_TAB_HEIGHT, alignItems: 'center', justifyContent: 'center', paddingVertical: 5 },
  tabText: { fontSize: 11.5, lineHeight: 16, color: colors.muted },
  tabSelected: { color: colors.accent, fontWeight: '600' },
  tabUnderline: { position: 'absolute', bottom: 0, height: 2, width: 24, borderRadius: 2, backgroundColor: colors.accent },
  scrollContent: { paddingBottom: 24 },
  gallery: { overflow: 'hidden' },
  galleryBadge: { position: 'absolute', right: 14, backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '75%' },
  galleryBadgeText: { fontSize: 10, lineHeight: 15, fontWeight: '500' },
  galleryTools: { position: 'absolute', right: 13, bottom: 15, flexDirection: 'row', gap: 5, alignItems: 'center' },
  galleryCounter: { minHeight: 32, backgroundColor: 'rgba(35,23,33,0.65)', borderRadius: 17, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  galleryCounterText: { color: '#fff', fontSize: 11, lineHeight: 15 },
  // Taobao's thumbnail/variation rail, repositioned vertically on the left.
  // Absolutely positioned: the product image continues to fill the screen width.
  verticalVariantRail: { position: 'absolute', left: 8, bottom: 39,
    width: 70, paddingVertical: 5, backgroundColor: 'rgba(31,23,32,0.42)',
    borderRadius: 10, overflow: 'hidden' },
  variantRailContent: { gap: 7, alignItems: 'center', paddingVertical: 3, paddingHorizontal: 4 },
  variantRailItem: { width: 61, alignItems: 'center', gap: 3, paddingVertical: 1 },
  variantImageFrame: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.78)',
    backgroundColor: '#fff', borderRadius: 6, padding: 1, overflow: 'hidden' },
  variantImageSelected: { borderWidth: 2, borderColor: colors.accent },
  variantThumb: { width: 46, height: 46, borderRadius: 3 },
  variantRailLabel: { color: '#fff', fontSize: 9, lineHeight: 11,
    textAlign: 'center', fontWeight: '500', textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  variantRailLabelSelected: { fontWeight: '700' },
  variantAll: { minHeight: 34, width: 58, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 3 },
  variantAllText: { fontSize: 10, color: '#fff', fontWeight: '600' },
  productIntro: { paddingHorizontal: 16, paddingTop: 9, paddingBottom: 9 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  priceGroup: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', flexShrink: 1 },
  price: { fontSize: 18, lineHeight: 23, fontWeight: '600', color: colors.accent, letterSpacing: -0.25 },
  referencePrice: { fontSize: 11, color: colors.muted, textDecorationLine: 'line-through' },
  soldLabel: { fontSize: 10, lineHeight: 15, color: colors.muted, marginLeft: 'auto', flexShrink: 0 },
  inlineVoucher: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4,
    minHeight: 27, marginTop: 1, flexWrap: 'wrap', maxWidth: '100%' },
  inlineVoucherText: { fontSize: 11, lineHeight: 16, color: colors.accent, fontWeight: '500', flexShrink: 1 },
  inlineVoucherAmount: { fontSize: 14, lineHeight: 19, color: colors.accent, fontWeight: '600' },
  voucherNote: { fontSize: 10, lineHeight: 15, color: colors.muted },
  productTitle: { marginTop: 4, fontSize: 15, lineHeight: 19, fontWeight: '600', letterSpacing: -0.2 },
  fineDivider: PRODUCT_SECTION_DIVIDER,
  deliveryRow: { paddingHorizontal: 16, paddingVertical: 7, minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 9 },
  infoRow: { paddingHorizontal: 16, paddingVertical: 14, minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowTitle: { fontSize: 12, lineHeight: 18, fontWeight: '600' },
  rowDetail: { fontSize: 11, lineHeight: 17, color: colors.muted, marginTop: 2 },
  insetDivider: { marginHorizontal: 16, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  guaranteeRow: { minHeight: 40, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectionThumbs: { flexDirection: 'row', gap: 3 },
  selectionThumb: { width: 27, height: 32, borderRadius: 3 },
  section: { padding: 16, ...PRODUCT_SECTION_BORDER },
  feedbackSection: { paddingTop: 9, paddingBottom: 10 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 13 },
  sectionTitle: { fontSize: 15, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  headingAction: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  headingAside: { fontSize: 10, lineHeight: 16, color: colors.muted },
  reviewSummary: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32 },
  reviewCount: { fontSize: 11, lineHeight: 16, color: colors.muted },
  reviewMore: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 3 },
  reviewScore: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  stars: { flexDirection: 'row', gap: 2 },
  feedbackDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginTop: 9 },
  feedbackRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36 },
  feedbackLabel: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.ink },
  feedbackTags: { flexDirection: 'row', gap: 6, paddingBottom: 2 },
  feedbackTag: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 4, backgroundColor: '#F8F2E9' },
  feedbackTagText: { fontSize: 11, lineHeight: 16, color: '#8A673C' },
  questionPrompt: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 36, padding: 4, paddingLeft: 9, backgroundColor: '#F3F5F6', borderRadius: 5 },
  questionPromptDivider: { width: StyleSheet.hairlineWidth, height: 18, backgroundColor: colors.line },
  questionPromptText: { flex: 1, minWidth: 0, fontSize: 11, lineHeight: 16, color: colors.muted },
  questionPromptButton: { backgroundColor: '#FFFFFF', borderRadius: 4, minHeight: 28, paddingHorizontal: 13, justifyContent: 'center' },
  description: { fontSize: 13, lineHeight: 21, color: colors.muted },
  specs: { marginTop: 15, marginBottom: 18 },
  specRow: { flexDirection: 'row', gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  lastSpec: { borderBottomWidth: 0 },
  specLabel: { width: '34%', fontSize: 11, lineHeight: 17, color: colors.muted },
  specValue: { flex: 1, fontSize: 11, lineHeight: 17 },
  shopSection: { paddingTop: 12, paddingBottom: 2 },
  shopIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sellerRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, minWidth: 0 },
  sellerAvatar: { width: 57, height: 57, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  sellerName: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  sellerCaption: { fontSize: 10, lineHeight: 15, color: colors.muted },
  shopRatingLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 4 },
  shopStars: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  shopRatingValue: { fontSize: 11, lineHeight: 16, fontWeight: '500', color: colors.ink },
  shopFollow: { minHeight: 32, paddingHorizontal: 10, borderRadius: 6, borderWidth: 0.5,
    borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  shopFollowing: { backgroundColor: colors.blush },
  shopFollowText: { fontSize: 11, fontWeight: '600', color: colors.accent },
  shopStats: { marginTop: 10, flexDirection: 'row', borderRadius: 7, backgroundColor: '#F5F6F7',
    paddingVertical: 11, paddingHorizontal: 5 },
  shopStat: { flex: 1, paddingHorizontal: 5, minWidth: 0, justifyContent: 'flex-start' },
  shopMetricLine: { flexDirection: 'row', alignItems: 'baseline', gap: 3, flexWrap: 'wrap' },
  shopStatLabel: { fontSize: 10.5, lineHeight: 16, color: colors.ink },
  shopStatValue: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.ink },
  shopStatDetail: { fontSize: 9.5, lineHeight: 14, color: colors.muted, marginTop: 5 },
  shopLinks: { flexDirection: 'row', alignItems: 'center', paddingTop: 4 },
  shopLink: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6 },
  shopLinkText: { fontSize: 12, lineHeight: 18, fontWeight: '500', color: colors.ink },
  shopLinkDivider: { height: 20, width: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  relatedSection: { paddingTop: 17, backgroundColor: colors.background, ...PRODUCT_SECTION_BORDER },
  relatedHeading: { marginHorizontal: 16, marginBottom: 13, gap: 2 },
  relatedRail: { paddingHorizontal: 16, gap: 10, paddingBottom: 8 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingLeft: 14, backgroundColor: colors.blush },
  noticeText: { flex: 1, fontSize: 11, lineHeight: 17, color: colors.accent },
  noticeClose: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  floatingDock: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 7 },
  dock: { paddingHorizontal: 14, paddingTop: 5, backgroundColor: 'transparent' },
  // Match Main/home/homeStyles.ts nav corners; use the product tab row's shared surface.
  dockPill: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4, minHeight: 54,
    borderRadius: 18, borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.55)', backgroundColor: PRODUCT_CHROME_SURFACE,
    elevation: 5, shadowColor: '#000', shadowOpacity: 0.13, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
  dockStack: { flexDirection: 'column', alignItems: 'stretch', gap: 4, padding: 5 },
  dockUtilities: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dockUtilitiesWide: { justifyContent: 'space-around' },
  smallAction: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', gap: 2 },
  actionLabel: { fontSize: 10, lineHeight: 14 },
  countText: { fontSize: 8, lineHeight: 13, color: '#fff', fontWeight: '600' },
  dockButtons: { flex: 1, flexDirection: 'row', minWidth: 0, gap: 6, minHeight: 44 },
  dockButtonsStack: { flex: 0 },
  addButton: { flex: 1, minHeight: 44, borderRadius: 23, paddingHorizontal: 6, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blush },
  buyButton: { flex: 1, minHeight: 44, borderRadius: 23, paddingHorizontal: 6, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent },
  addText: { fontSize: 11, lineHeight: 16, textAlign: 'center', fontWeight: '600', color: colors.accent },
  buyText: { fontSize: 11, lineHeight: 16, textAlign: 'center', fontWeight: '600', color: '#fff' },
  returnTop:{position:'absolute',right:14,width:42,height:44,borderRadius:9,alignItems:'center',justifyContent:'center',borderWidth:0.5,borderColor:colors.line,backgroundColor:PRODUCT_CHROME_SURFACE,zIndex:5},
  returnTopText:{fontSize:9,lineHeight:13,color:colors.muted},
  shopCredibility:{flexDirection:'row',flexWrap:'wrap',gap:4,marginTop:4},
  shopBadge:{fontSize:9,lineHeight:14,color:colors.muted,backgroundColor:'#F3F5F6',borderRadius:3,paddingHorizontal:4},
  liveFloat: { position: 'absolute', right: 12, width: 98, zIndex: 4 },
  livePoster: { overflow: 'hidden', borderRadius: 12, borderWidth: 2, borderColor: '#fff', backgroundColor: colors.accent, elevation: 5, boxShadow: '0 3px 15px rgba(43,15,37,0.2)' },
  liveImage: { width: 94, height: 110 },
  livePlay: { position: 'absolute', top: 47, left: 34, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(35,20,32,0.45)', alignItems: 'center', justifyContent: 'center', paddingLeft: 2 },
  liveCaption: { minHeight: 25, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  liveDot: { width: 4, height: 4, backgroundColor: '#fff', borderRadius: 3 },
  liveLabel: { fontSize: 9, lineHeight: 14, fontWeight: '600', color: '#fff' },
  liveClose: { position: 'absolute', top: -12, right: -6, width: 30, height: 30, borderRadius: 15, backgroundColor: '#3B2937', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff', zIndex: 5 },
  fullscreen: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#080808', zIndex: 20 },
  fullscreenHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingBottom: 8, gap: 6 },
  fullscreenClose: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  fullscreenCount: { color: '#fff', fontSize: 12, flex: 1 },
  fullscreenScan: { minHeight: 38, paddingHorizontal: 8, borderRadius: 6, backgroundColor: '#242424', flexDirection: 'row', alignItems: 'center', gap: 5 },
  fullscreenScanText: { color: '#fff', fontSize: 12, lineHeight: 17 },
  fullscreenMedia: { flex: 1, minHeight: 0, overflow: 'hidden' },
  fullscreenScanOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8,8,8,0.18)' },
  fullscreenScanLine: { position: 'absolute', top: 0, left: 0, right: 0, height: 2, backgroundColor: '#F4A7DE' },
  fullscreenScanNotice: { position: 'absolute', bottom: 12, alignSelf: 'center', backgroundColor: 'rgba(8,8,8,0.8)', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 6 },
  fullscreenThumbScroll: { flexGrow: 0, flexShrink: 0 },
  fullscreenThumbs: { paddingHorizontal: 12, paddingVertical: 9, gap: 7, alignItems: 'center' },
  fullscreenThumb: { borderWidth: 1.5, borderColor: 'transparent', borderRadius: 6, padding: 2 },
  fullscreenThumbSelected: { borderColor: colors.accent },
  fullscreenThumbImage: { width: 43, height: 48, borderRadius: 3, backgroundColor: 'transparent' },
  fullscreenNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 5, backgroundColor: '#242424' },
  fullscreenNoticeText: { color: '#fff', fontSize: 11, lineHeight: 16, flex: 1 },
  fullscreenDock: { backgroundColor: '#171717', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingTop: 9 },
  fullscreenDockNarrow: { flexDirection: 'column', alignItems: 'stretch', gap: 5 },
  fullscreenPriceBox: { flexShrink: 1, minWidth: 76, maxWidth: 132 },
  fullscreenPriceHint: { fontSize: 10, lineHeight: 14, color: '#D6D1D5' },
  fullscreenPrice: { fontSize: 20, lineHeight: 25, fontWeight: '600', color: '#fff' },
  fullscreenDockButtons: { flexDirection: 'row', flex: 1, minHeight: 44, gap: 6 },
  fullscreenDockButtonsNarrow: { flex: 0 },
  sheetLayer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 30, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(33,19,30,0.46)' },
  sheetPanel: { backgroundColor: colors.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, width: '100%', flexShrink: 1, minHeight: 0 },
  sheetHandle: { width: 32, height: 3, borderRadius: 3, backgroundColor: colors.line, alignSelf: 'center', marginTop: 9 },
  sheetHeading: { paddingLeft: 20, paddingRight: 10, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { fontSize: 19, lineHeight: 26, fontWeight: '600', letterSpacing: -0.4 },
  sheetSubtitle: { fontSize: 10, lineHeight: 16, color: colors.muted, marginTop: 3 },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheetScroll: { flexShrink: 1 },
  sheetBody: { paddingHorizontal: 20, paddingBottom: 12 },
  sheetFooter: { paddingHorizontal: 20, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  sheetPrimary: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, paddingVertical: 12, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7 },
  sheetPrimaryText: { color: '#fff', fontWeight: '600', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  optionProduct: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 9 },
  optionProductImage: { width: 88, height: 95, borderRadius: 8 },
  optionPrice: { fontSize: 19, lineHeight: 25, color: colors.accent, fontWeight: '600', letterSpacing: -0.3 },
  optionPriceHint: { fontSize: 10, lineHeight: 16, color: colors.muted },
  optionProductTitle: { fontSize: 12, lineHeight: 18, marginTop: 5 },
  optionGroup: { marginTop: 22 },
  optionLabel: { fontSize: 13, lineHeight: 20, fontWeight: '600' },
  optionCurrent: { fontSize: 11, color: colors.muted, fontWeight: '400' },
  optionChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  optionChoice: { minHeight: 42, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 7, backgroundColor: colors.background, flexDirection: 'row', alignItems: 'center', gap: 7 },
  optionChoiceSelected: { borderColor: colors.accent, backgroundColor: colors.blush },
  optionChoiceText: { fontSize: 12, lineHeight: 18 },
  quantityRow: { marginTop: 24, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 8 },
  stepperButton: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 34, textAlign: 'center', fontSize: 14, lineHeight: 20, fontWeight: '600' },
  sampleTotal: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 12 },
  totalPrice: { fontSize: 18, lineHeight: 25, color: colors.accent, fontWeight: '600' },
  sheetFootnote: { fontSize: 10, lineHeight: 17, color: colors.muted, textAlign: 'center', marginTop: 14, marginBottom: 4 },
  shareCard: { backgroundColor: colors.background, borderRadius: 12, overflow: 'hidden', marginTop: 9, marginBottom: 20 },
  shareImage: { width: '100%', aspectRatio: 1.5 },
  shareCopy: { padding: 15 },
  shareBrand: { color: colors.accent, fontSize: 16, lineHeight: 22, fontWeight: '700', marginBottom: 6 },
  shareTitle: { fontSize: 14, lineHeight: 21, fontWeight: '500' },
  sharePrice: { fontSize: 18, lineHeight: 25, color: colors.accent, marginTop: 7, fontWeight: '600' },
  shareStatus: { fontSize: 11, lineHeight: 18, color: colors.accent, backgroundColor: colors.blush, borderRadius: 7, padding: 12, marginTop: 12 },
  supportSeller: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, marginBottom: 12 },
  supportAvatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blush },
  chatBubble: { backgroundColor: colors.background, borderRadius: 12, borderTopLeftRadius: 3, padding: 13, alignSelf: 'flex-start', maxWidth: '92%', marginBottom: 12 },
  chatText: { fontSize: 12, lineHeight: 20 },
  ownChatBubble: { backgroundColor: colors.blush, borderRadius: 12, borderBottomRightRadius: 3, padding: 12, alignSelf: 'flex-end', maxWidth: '90%', marginTop: 15, marginBottom: 12 },
  supportTopics: { gap: 7 },
  supportTopic: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: colors.line, borderRadius: 8, minHeight: 44, paddingHorizontal: 12 },
  supportTopicText: { fontSize: 12, lineHeight: 18, color: colors.accent },
});

// Live product screens use these presentation primitives with their own data and actions.
export const shoppingProductHeroHeight=(height:number,width:number,dockHeight:number)=>
  Math.max(180, Math.min(Math.round(height * 0.535), Math.round(width * 1.16), Math.round(height - dockHeight - 230)));
export {useTheme as useProductPresentation, Copy as ShoppingProductText, ProductChromeIcon, ProductDockIcon, ProductSheetLayer, SectionHeading, ShopLinkIcon, SmallAction, PRODUCT_SECTION_TAB_HEIGHT};
