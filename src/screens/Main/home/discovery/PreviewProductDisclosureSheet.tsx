import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Easing, Keyboard, KeyboardAvoidingView, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextProps} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {PreviewAddressEditor} from './PreviewAddressEditor';
import {getPreviewReviews, reviewSummary, filterPreviewReviews, REVIEW_FILTERS, previewSuggestedQuestions, type PreviewReviewFilter} from './previewProductEnrichment';
import {PreviewSuggestedQuestions} from './PreviewProductEnrichedSections';
import {PreviewAdvancedReviewFilters, PreviewReviewReport, PreviewBuyerCommunity, applyReviewFacets, reviewFollowUp, type ReviewFacets, type CommunityMenuAction, type CommunityActivity} from './PreviewReviewCommunity';
import {colors, PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct, type PreviewSelection} from './previewTypes';
import {ADDRESS_FEATURE_TAGS, visibleDemoAddresses, setDemoDefault, selectDemoAddress, demoPickupPoints, chosenDemoPickup, selectDemoPickup, chooseDemoDelivery, canConfirmDemoDelivery, SHOP_FEEDBACK_TAGS, SHOP_FEEDBACK, shopFeedbackForTag, type ShopFeedbackTag, INITIAL_BUYER_QUESTION, DEMO_SHIPPING_ORIGIN, chosenDemoAddress, demoShipping, disclosureQuote, removeDemoAddress, saveDemoAddress, type DemoAddress, type DemoDelivery, type DemoDiscount} from './previewProductDisclosureModel';

export type DisclosureKind = 'coupon' | 'delivery' | 'guarantees' | 'reviews' | 'shopFeedback' | 'questions';
export const isDisclosure = (value: string | null): value is DisclosureKind => value === 'coupon' || value === 'delivery' || value === 'guarantees' || value === 'reviews' || value === 'shopFeedback' || value === 'questions';
type ReviewState = {votes: Record<string, 'up' | 'down'>; comments: Record<string, string[]>; questions: string[]; communityActivity?:CommunityActivity};
export const EMPTY_REVIEWS: ReviewState = {votes: {}, comments: {}, questions: []};
type Page = 'main' | 'manage' | 'address' | 'photo' | 'comments' | 'questions';
type QuickReviewFilter = PreviewReviewFilter | 'Follow-up reviews';
const QUICK_REVIEW_FILTERS: readonly QuickReviewFilter[] = ['All','With photos','Follow-up reviews','Positive','Mixed',...REVIEW_FILTERS.filter(value=>!['All','With photos','Positive','Mixed'].includes(value))];
const reviewFilterLabel=(value:QuickReviewFilter)=>value==='With photos'?'Photos / videos':value==='Positive'?'4 stars and above':value==='Mixed'?'3 stars and below':value;
function C({style, ...props}: TextProps) {return <Text {...props} maxFontSizeMultiplier={1.5} style={[s.copy, style]}/>;}
function Action({label, onPress, icon, tint, testID}: {label: string; onPress: () => void; icon?: React.ComponentProps<typeof Feather>['name']; tint?: boolean; testID?: string}) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed}) => [s.action, pressed && s.pressed]}>
    {icon ? <Feather name={icon} size={16} color={tint ? colors.accent : colors.muted}/> : null}<C style={tint ? s.accent : s.small}>{label}</C>
  </Pressable>;
}
function Primary({label, onPress, disabled, testID}: {label: string; onPress: () => void; disabled?: boolean; testID?: string}) {
  return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{disabled: !!disabled}} disabled={disabled} onPress={onPress} style={({pressed}) => [s.primary, (disabled || pressed) && s.pressed]}><C style={s.primaryText}>{label}</C></Pressable>;
}
const money = (cents: number) => formatPreviewPrice(cents / 100);

/** In-route overlay. The host's single native modal and product scroll stay mounted. */
export function PreviewProductDisclosureSheet({kind, product, selection, discount, onDiscount, delivery, onDelivery, reviewState, onReviewState, height, bottomInset, reducedMotion, initialReviewPhoto = null, initialQuestion = '', initialShopFeedbackTag = null, onContactShop, onClose, registerBack, renderDock, onCommunityAdd, onCommunityBuy, onCommunityNavigate, active=true}: {
  kind: DisclosureKind; product: PreviewProduct; selection: PreviewSelection; discount: DemoDiscount; onDiscount: (value: DemoDiscount) => void;
  delivery: DemoDelivery; onDelivery: (value: DemoDelivery) => void; reviewState: ReviewState; onReviewState: React.Dispatch<React.SetStateAction<ReviewState>>;
  height: number; bottomInset: number; reducedMotion: boolean; onClose: () => void; registerBack: (handler: (() => void) | null) => void;
  initialReviewPhoto?: {reviewId:string;photo:number}|null; initialQuestion?: string;
  initialShopFeedbackTag?: ShopFeedbackTag | null; onContactShop?: () => void;
  renderDock: (perform: (action: () => void) => void) => React.ReactNode;
  onCommunityAdd?:()=>void; onCommunityBuy?:()=>void; onCommunityNavigate?:(action:CommunityMenuAction)=>boolean; active?:boolean;
}) {
  const reviews = useMemo(()=>getPreviewReviews(product),[product]);
  const summary = useMemo(()=>reviewSummary(reviews),[reviews]);
  const startPhoto = kind==='reviews'&&initialReviewPhoto&&reviews.some(row=>row.id===initialReviewPhoto.reviewId&&row.photos.includes(initialReviewPhoto.photo))?initialReviewPhoto:null;
  const [page, setPage] = useState<Page>(startPhoto?'photo':'main');
  const [shopTag, setShopTag] = useState<ShopFeedbackTag | null>(initialShopFeedbackTag);
  const questionPage = page === 'questions' || (kind === 'questions' && page === 'main');
  const scrollOffsets = useRef<Partial<Record<Page, number>>>({});
  const pageOffset = useMemo(() => ({x: 0, y: scrollOffsets.current[page] ?? 0}), [page]);
  const [draft, setDraft] = useState(delivery);
  const [edit, setEdit] = useState<DemoAddress | null>(null);
  const [editorReturn, setEditorReturn] = useState<Page>('main');
  const nextId = useRef(delivery.addresses.length);
  const [expanded, setExpanded] = useState(true);
  const [details, setDetails] = useState(false);
  const [filter, setFilter] = useState<QuickReviewFilter>('All');
  const [facets,setFacets]=useState<ReviewFacets>({});
  const [filtersOpen,setFiltersOpen]=useState(false);
  const [reportId,setReportId]=useState<string|null>(null);
  const [communityOpen,setCommunityOpen]=useState(kind==='questions');
  const communityBack=useRef<(()=>boolean)|null>(null);
  const registerCommunityBack=useCallback((handler:(()=>boolean)|null)=>{communityBack.current=handler;},[]);
  const [sortFeedback,setSortFeedback]=useState('');
  const [latest, setLatest] = useState(false);
  useEffect(()=>{if(!sortFeedback)return;const timer=setTimeout(()=>setSortFeedback(''),1800);return()=>clearTimeout(timer);},[sortFeedback]);
  const [reviewQuery,setReviewQuery] = useState('');
  const [limit,setLimit] = useState(6);
  const reviewScrollRef=useRef<ScrollView>(null);
  const resetReviewResults=()=>{setLimit(6);scrollOffsets.current.main=0;reviewScrollRef.current?.scrollTo({y:0,animated:false});};
  const [questionDismissed,setQuestionDismissed] = useState(false);
  const [nearReviewEnd,setNearReviewEnd]=useState(false);
  const [bannerVisible,setBannerVisible]=useState(false);
  useEffect(()=>{if(!active||communityOpen||filtersOpen||reportId||!nearReviewEnd||questionDismissed){setBannerVisible(false);return;}setBannerVisible(true);const timer=setTimeout(()=>setBannerVisible(false),4500);return()=>clearTimeout(timer);},[active,communityOpen,filtersOpen,reportId,nearReviewEnd,questionDismissed]);
  const [reviewContentScore,setReviewContentScore] = useState<number|null>(null);
  const [reviewSurveyDismissed,setReviewSurveyDismissed] = useState(false);
  const [reviewId, setReviewId] = useState(startPhoto?.reviewId??'r1');
  const [photo, setPhoto] = useState(startPhoto?.photo??0);
  const [message, setMessage] = useState(kind==='questions'?initialQuestion:'');
  const [notice, setNotice] = useState('');
  const [purchaseDockHeight, setPurchaseDockHeight] = useState(() => 59 + Math.max(bottomInset, 8));
  const quote = disclosureQuote(product.price, product.originalPrice, selection.quantity, discount);
  const address = chosenDemoAddress(draft);
  const shipping = demoShipping(address);
  const savedAddresses = visibleDemoAddresses(draft);
  const pickupPoints = demoPickupPoints(product);
  const pickup = chosenDemoPickup(draft, product);
  const collecting = draft.method === 'pickup';
  const managing = page === 'manage';
  const addressList = page === 'main' || managing;
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [editDefault, setEditDefault] = useState(false);
  const valid = !!edit && !!edit.name.trim() && !!edit.region.trim() && !!edit.line.trim();
  const panelHeight = Math.max(180, Math.round(height * (kind === 'reviews' || kind === 'shopFeedback' ? 0.91 : kind === 'questions' ? 0.76 : kind === 'delivery' ? (page === 'address' ? 0.94 : 0.85) : kind === 'coupon' ? 0.82 : 0.70)));
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  const closing = useRef(false);
  const mounted = useRef(true);
  const openWatchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeWatchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (openWatchdog.current !== null) clearTimeout(openWatchdog.current);
      if (closeWatchdog.current !== null) clearTimeout(closeWatchdog.current);
      openWatchdog.current = null; closeWatchdog.current = null;
      progress.stopAnimation();
    };
  }, [progress]);
  useEffect(() => {
    if (closing.current) return;
    if (reducedMotion) {progress.setValue(1); return;}
    const animation = Animated.timing(progress, {toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true});
    // Even if the native animation is interrupted, never leave an invisible
    // overlay holding the product's scroll lock.
    openWatchdog.current = setTimeout(() => {
      openWatchdog.current = null;
      if (mounted.current && !closing.current) progress.setValue(1);
    }, 400);
    animation.start(({finished}) => {
      if (finished && openWatchdog.current !== null) {
        clearTimeout(openWatchdog.current); openWatchdog.current = null;
      }
    });
    return () => {
      if (openWatchdog.current !== null) clearTimeout(openWatchdog.current);
      openWatchdog.current = null;
      animation.stop();
    };
  }, [progress, reducedMotion]);
  const dismiss = useCallback((after?: () => void) => {
    if (closing.current) return;
    closing.current = true; Keyboard.dismiss();
    if (openWatchdog.current !== null) clearTimeout(openWatchdog.current);
    openWatchdog.current = null;
    let completed = false;
    const finish = () => {
      if (completed || !mounted.current) return;
      completed = true;
      if (closeWatchdog.current !== null) clearTimeout(closeWatchdog.current);
      closeWatchdog.current = null;
      closeRef.current(); after?.();
    };
    if (reducedMotion) {finish(); return;}
    // Always release the overlay, including interrupted or missing animation callbacks.
    closeWatchdog.current = setTimeout(finish, 350);
    Animated.timing(progress, {toValue: 0, duration: 210, easing: Easing.in(Easing.cubic), useNativeDriver: true}).start(finish);
  }, [progress, reducedMotion]);
  const closeCommunity=useCallback(()=>{if(kind==='questions')dismiss();else{setCommunityOpen(false);setQuestionDismissed(false);}},[kind,dismiss]);
  const openCommunity=()=>{setQuestionDismissed(false);setCommunityOpen(true);};
  const back = useCallback(() => {
    Keyboard.dismiss();
    if(communityOpen){if(!communityBack.current?.())closeCommunity();return;}
    if(reportId){setReportId(null);return;}
    if(filtersOpen){setFiltersOpen(false);return;}
    if (page === 'address') {setEdit(null); setPage(editorReturn);}
    else if (page === 'manage') {setDeleteId(null); setPage('main');}
    else if (page !== 'main') {setPage('main'); setMessage('');}
    else dismiss();
  }, [page, editorReturn, dismiss, communityOpen, closeCommunity, filtersOpen, reportId]);
  useEffect(() => {if(!active)return;registerBack(back); return () => registerBack(null);}, [registerBack, back, active]);
  const pan = useRef({page, reducedMotion, dismiss, panelHeight});
  pan.current = {page, reducedMotion, dismiss, panelHeight};
  const responder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => pan.current.page === 'main' && !closing.current && !pan.current.reducedMotion && g.dy > 10 && g.dy > Math.abs(g.dx) * 1.5,
    onPanResponderGrant: () => {
      if (openWatchdog.current !== null) clearTimeout(openWatchdog.current);
      openWatchdog.current = null;
      progress.stopAnimation();
    },
    onPanResponderMove: (_, g) => progress.setValue(Math.max(0, Math.min(1, 1 - g.dy / pan.current.panelHeight))),
    onPanResponderRelease: (_, g) => {
      if (g.dy > 70 || (g.dy > 15 && g.vy > 0.7)) pan.current.dismiss();
      else Animated.timing(progress, {toValue: 1, duration: 160, useNativeDriver: true}).start();
    },
    onPanResponderTerminate: () => {if (!closing.current) Animated.timing(progress, {toValue: 1, duration: 160, useNativeDriver: true}).start();},
  })).current;
  const editAddress = (row?: DemoAddress) => {
    let id = 'added-' + nextId.current++;
    while (draft.addresses.some(item => item.id === id)) id = 'added-' + nextId.current++;
    setEdit(row ? {...row} : {id, name: '', region: '', line: '', contact: '', features:['general'], source:'saved'}); setEditDefault(row ? row.id === draft.defaultId : savedAddresses.length === 0); setDeleteId(null); setEditorReturn(page); setPage('address');
  };
  const toggleVote = (id: string, vote: 'up' | 'down') => onReviewState(current => {
    const votes = {...current.votes}; if (votes[id] === vote) delete votes[id]; else votes[id] = vote;
    return {...current, votes};
  });
  const submit = () => {
    const value = message.trim(); if (!value) return;
    onReviewState(current => questionPage ? {...current, questions: [...current.questions, value]} : {...current, comments: {...current.comments, [reviewId]: [...(current.comments[reviewId] || []), value]}});
    setMessage(''); Keyboard.dismiss();
  };
  const title = page === 'manage' ? 'Delivery' : page === 'address' ? (draft.addresses.some(row => row.id === edit?.id) ? 'Edit address' : 'Add address') : page === 'photo' ? 'Review photo' : page === 'comments' ? 'Comments' : questionPage ? 'Ask buyers' : kind === 'shopFeedback' ? 'Shop feedback' : kind === 'coupon' ? 'Price breakdown' : kind === 'delivery' ? 'Delivery' : kind === 'guarantees' ? 'Service guarantees' : 'Reviews';
  const faceted=useMemo(()=>applyReviewFacets(reviews,product,facets),[reviews,product,facets]);
  const ordered=useMemo(()=>filterPreviewReviews(filter==='Follow-up reviews'?faceted.filter(row=>!!reviewFollowUp(row)):faceted,filter==='Follow-up reviews'?'All':filter,reviewQuery,latest?'latest':'helpful',reviewState.votes),[faceted,filter,reviewQuery,latest,reviewState.votes]);
  const filterCounts=useMemo(()=>Object.fromEntries(QUICK_REVIEW_FILTERS.map(value=>[value,filterPreviewReviews(value==='Follow-up reviews'?faceted.filter(row=>!!reviewFollowUp(row)):faceted,value==='Follow-up reviews'?'All':value,reviewQuery).length])),[faceted,reviewQuery]);
  const activeFacetCount=Object.values(facets).reduce((sum,values)=>sum+values.length,0);
  const reportReview=reviews.find(row=>row.id===reportId);
  const activeReview=reviews.find(row=>row.id===reviewId);
  const reviewPhotos=activeReview?.photos??[];
  const suggestedQuestions=useMemo(()=>previewSuggestedQuestions(product),[product]);
  const dock = page === 'main' && (kind === 'coupon' || kind === 'reviews');
  const close = () => dismiss();
  const nestedOpen=communityOpen||filtersOpen||!!reportId;
  return <View testID={'preview-disclosure-' + kind} style={s.layer}>
    {kind!=='questions'?<View style={StyleSheet.absoluteFill} pointerEvents={nestedOpen?'none':'auto'} accessibilityElementsHidden={nestedOpen} importantForAccessibility={nestedOpen?'no-hide-descendants':'auto'}>
    <Animated.View pointerEvents="none" style={[s.scrim, {opacity: progress}]}/>
    <Pressable accessibilityRole="button" accessibilityLabel={'Dismiss ' + title} onPress={close} style={StyleSheet.absoluteFill}/>
    <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.keyboard}>
      <Animated.View role="dialog" aria-modal accessibilityViewIsModal accessibilityLabel={title} onAccessibilityEscape={back}
        style={[s.panel, {height: panelHeight, transform: [{translateY: progress.interpolate({inputRange:[0,1], outputRange:[panelHeight,0]})}]}]}>
        <View style={s.header} {...responder.panHandlers}>
          {page !== 'main' ? <Pressable accessibilityRole="button" accessibilityLabel="Back within sheet" onPress={back} style={s.back}><Feather name="chevron-left" size={23} color={colors.ink}/></Pressable> : null}
          <C accessibilityRole="header" style={s.title}>{kind === 'coupon' && page === 'main' ? 'Price breakdown' : title}</C>
          <Pressable testID="preview-disclosure-close" accessibilityRole="button" accessibilityLabel={'Close ' + title} onPress={close} style={s.close}><Feather name="x" size={19} color={colors.ink}/></Pressable>
        </View>
        {kind === 'delivery' && addressList ? <>
          <View style={s.methodRow} accessibilityLabel="Fulfillment method">
            <Pressable testID="preview-delivery-method-shipping" accessibilityRole="button" accessibilityState={{selected:!collecting}}
              onPress={()=>{setDraft(chooseDemoDelivery);setDeleteId(null);setPage('main');}} style={[s.method,s.grow,!collecting&&s.methodActive]}>
              <Feather name="truck" size={16} color={!collecting?colors.accent:colors.muted}/><C style={!collecting?s.accent:s.small}>Delivery</C>
            </Pressable>
            <Pressable testID="preview-delivery-method-pickup" accessibilityRole="button" accessibilityState={{selected:collecting,disabled:pickupPoints.length===0}}
              disabled={!pickupPoints.length} onPress={()=>{if(pickupPoints.length){setDraft(current=>selectDemoPickup(current,product,pickup?.id ?? pickupPoints[0].id));setDeleteId(null);setPage('main');}}}
              style={[s.method,s.grow,collecting&&s.methodActive,!pickupPoints.length&&s.unavailable]}>
              <Feather name="shopping-bag" size={16} color={collecting?colors.accent:colors.muted}/><C style={collecting?s.accent:s.small}>Self-collection</C>
            </Pressable>
          </View>
          <View style={s.summary}>
            <C style={[s.logisticsGreen,s.medium,{marginBottom:12}]}>{collecting ? (pickup?.ready ?? 'Choose a collection point') : shipping.dateRange ? 'Est. delivery ' + shipping.dateRange : 'Choose a delivery address'}</C>
            {collecting ? <View style={s.route}><Feather name="map-pin" size={17} color={colors.accent}/>
              <View style={s.grow}><C style={s.medium}>{pickup?.name ?? 'Collection point'}</C>{pickup ? <><C style={s.small}>{pickup.line}, {pickup.region}</C><C style={s.small}>{pickup.hours}</C><C style={s.small}>Wait for the shop to confirm your collection time.</C></> : null}</View>
              {pickup?<C style={s.medium}>{pickup.fee?formatPreviewPrice(pickup.fee):'Free'}</C>:null}
            </View> : <View style={s.route}><View style={s.markers}><View style={s.origin}/><View style={s.line}/><View style={s.destination}/></View>
              <View style={s.grow}><C style={s.medium}>Ships from · {DEMO_SHIPPING_ORIGIN}</C>
                <View style={[s.row, {marginTop: 12}]}><C style={[s.medium,s.grow]}>Deliver to · {address?.region ?? 'Choose address'}</C>{address ? <C style={s.small}>{shipping.fee ? formatPreviewPrice(shipping.fee) + ' shipping' : 'Free shipping'}</C> : null}</View>
                {address ? <><C style={s.small}>{address.name}  {address.contact}</C><C style={s.small}>{address.line}</C><C style={s.small}>Estimated arrival: {shipping.dateRange}</C></> : <C style={s.small}>Add an address to continue.</C>}
              </View>
            </View>}
          </View>
          <View style={s.divider}/>
          {collecting ? <View style={s.addressHead}><C style={[s.heading,s.grow]}>Collection points</C></View> :
            <View style={s.addressHead}><C style={[s.heading,s.grow]}>Saved addresses</C>
              <Action testID="preview-delivery-manage" label={managing?'Done':'Manage'} onPress={()=>{setDeleteId(null);setPage(managing?'main':'manage');}}/>
              {!managing?<Action testID="preview-delivery-add" label="Add address" tint onPress={() => editAddress()}/>:null}
            </View>}
        </> : null}
        {kind === 'reviews' && page === 'main' ? <View style={s.summary}>
          <View style={s.row}><C style={s.medium}>{summary.count?summary.rating.toFixed(1)+' / 5':'No ratings yet'}</C><C style={s.small}>{summary.count} ratings</C></View>
          <View style={s.reviewSearch}><Feather name="search" size={15} color={colors.muted}/><TextInput testID="preview-review-search" accessibilityLabel="Search reviews" value={reviewQuery} onChangeText={value=>{setReviewQuery(value);resetReviewResults();}} placeholder="Search reviews" placeholderTextColor={colors.muted} style={[s.grow,s.reviewSearchInput]}/>{reviewQuery?<Action label="Clear" onPress={()=>{setReviewQuery('');resetReviewResults();}}/>:null}</View>
          <View style={s.filterLine}><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.reviewFilterRail} style={s.grow}>{QUICK_REVIEW_FILTERS.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{selected:filter===value}} testID={'preview-review-filter-' + value} onPress={() => {setFilter(value);resetReviewResults();}} style={[s.filter,filter===value&&s.selected]}><C style={filter===value?s.accent:s.small}>{reviewFilterLabel(value)} {filterCounts[value]}</C></Pressable>)}</ScrollView><Pressable testID="preview-review-open-all-filters" accessibilityRole="button" accessibilityLabel="All review filters" onPress={()=>setFiltersOpen(true)} style={s.filterTrigger}><Feather name="filter" size={18} color={activeFacetCount?colors.accent:colors.ink}/>{activeFacetCount?<C style={s.accent}>{activeFacetCount}</C>:null}</Pressable></View>
          <View style={s.row}><C style={[s.small,s.grow]}>{ordered.length} matching ratings · Sample reviews</C><Action testID="preview-review-sort" icon="sliders" label={latest?'Latest':'Helpful'} onPress={() => {setSortFeedback(latest?'Default ordering':'Sorted by latest');setLatest(value=>!value);resetReviewResults();}}/></View>
        </View> : null}
        {page==='address'&&edit?<PreviewAddressEditor address={edit} onChange={setEdit} isDefault={editDefault} onDefaultChange={setEditDefault}/>:<View style={s.scroll}><ScrollView key={page} ref={kind==='reviews'&&page==='main'?reviewScrollRef:undefined} contentOffset={pageOffset} onScroll={event => {const e=event.nativeEvent;scrollOffsets.current[page]=e.contentOffset.y;if(kind==='reviews'&&page==='main'){const near=e.contentOffset.y>20&&e.contentSize.height-e.contentOffset.y-e.layoutMeasurement.height<190;setNearReviewEnd(previous=>previous===near?previous:near);if(!near)setQuestionDismissed(false);}}} scrollEventThrottle={64} testID={'preview-disclosure-scroll-' + page} nestedScrollEnabled directionalLockEnabled showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={s.scroll} contentContainerStyle={[page==='main'&&kind==='reviews'?[s.flat,{paddingBottom:60}]:addressList&&kind==='delivery'?s.flat:s.body, dock&&{paddingBottom:purchaseDockHeight+(kind==='reviews'?60:14)}]}>
          {page==='main'&&kind==='coupon'? <>
            <View style={s.priceHero}><C accessibilityLiveRegion="polite" style={s.price}>{money(quote.estimate)}</C><C style={s.accent}>Estimated price after benefits</C><C style={s.small}>{quote.count} item(s)</C></View>
            <View style={s.equation}><View style={s.equationRow}>
              <View style={[s.tile,{backgroundColor:colors.cream}]}><C style={s.amount}>{money(quote.before)}</C><View style={s.rule}/><C style={s.small}>Before discounts</C></View>
              <C style={s.amount}>−</C>
              <Pressable accessibilityRole="button" accessibilityState={{expanded}} testID="preview-price-expand-benefits" onPress={()=>setExpanded(value=>!value)} style={[s.tile,s.selected]}><C style={[s.amount,s.accent]}>{money(quote.saving)}</C><View style={s.rule}/><View style={s.center}><C style={s.accent}>Benefits</C><Feather name={expanded?'chevron-up':'chevron-down'} size={15} color={colors.accent}/></View></Pressable>
            </View>{expanded?<View style={s.benefit}><View style={s.row}><C style={s.small}>Price reduction</C><C style={s.accent}>{money(quote.markdown)}</C></View><View style={s.row}><C style={s.small}>{discount==='multi'?'Multi-item discount':'Shop voucher'}</C><C style={s.accent}>{money(quote.applied)}</C></View></View>:null}</View>
            <C style={s.small}>The estimate includes eligible discounts and benefits.</C><Action label={details?'Hide benefit details':'View benefit details'} tint onPress={()=>setDetails(value=>!value)}/>
            {details?<C style={s.small}>Only one additional offer can be applied.</C>:null}
            <View testID="preview-price-applied" style={s.appliedSummary}><C style={s.medium}>Applied discounts</C><View style={s.row}><C style={s.small}>Price reduction</C><C style={s.accent}>{money(quote.markdown)}</C></View>{quote.applied>0?<View style={s.row}><C style={s.small}>{discount==='multi'?'Multi-item discount':'Shop voucher'}</C><Action label={'Remove '+money(quote.applied)} onPress={()=>onDiscount('none')}/></View>:<C style={s.small}>No additional offer applied</C>}</View><View style={s.insetDivider}/><C testID="preview-price-available" style={s.heading}>Available offers</C>
            <View style={s.offers}><C style={s.medium}>Shop offers <C style={s.small}>· Cannot be combined</C></C>
              {([{id:'voucher',amount:money(quote.voucher),name:'Shop voucher',note:'Apply to the item total',locked:false},{id:'multi',amount:'5% off',name:'Multi-item discount',note:quote.count<2?'Choose 2 or more in Your selection':'Save '+money(quote.multi),locked:quote.count<2}] as const).filter(offer=>discount!==offer.id||offer.locked).map(offer=><Pressable key={offer.id} testID={'preview-price-'+offer.id} accessibilityRole="button" accessibilityState={{selected:discount===offer.id&&!offer.locked,disabled:offer.locked}} disabled={offer.locked} onPress={()=>onDiscount(discount===offer.id?'none':offer.id)} style={[s.offerRow,discount===offer.id&&!offer.locked&&s.offerSelected]}>
                <View style={s.offerValue}><C style={[s.amount,s.accent]}>{offer.amount}</C><C style={s.small}>{offer.id==='multi'?'2+ items':'Voucher'}</C></View><View style={s.grow}><C style={s.medium}>{offer.name}</C><C style={s.small}>{offer.note}</C></View><C style={offer.locked?s.small:s.accent}>{offer.locked?'Locked':discount===offer.id?'Remove':'Apply'}</C>
              </Pressable>)}
            </View><C style={s.foot}>Offers are estimates and are not applied at checkout.</C>
          </>:null}
          {kind==='delivery'&&addressList? <>
            {collecting ? pickupPoints.map(point=><Pressable key={point.id} testID={'preview-pickup-point-'+point.id} accessibilityRole="radio" accessibilityState={{checked:pickup?.id===point.id}}
              onPress={()=>setDraft(current=>selectDemoPickup(current,product,point.id))} style={[s.addressRow,pickup?.id===point.id&&s.selected]}>
              <View style={s.grow}><C style={[s.medium,pickup?.id===point.id&&s.accent]}>{point.name}</C><C style={s.small}>{point.line}, {point.region}</C><C style={s.small}>{point.hours}</C><C style={s.small}>{point.ready}</C></View>
              <C style={s.accent}>{point.fee?formatPreviewPrice(point.fee):'Free'}</C>
            </Pressable>) : <>
              {savedAddresses.length===0?<View style={s.empty}><Feather name="map-pin" size={26} color={colors.accent}/><C style={s.heading}>No saved addresses</C><Action label="Add address" tint onPress={()=>editAddress()}/></View>:null}
              {savedAddresses.map(row=>{
                const selected=draft.selectedId===row.id;
                return <View key={row.id} style={[s.savedRow,selected&&s.selected]}>
                  <View style={s.savedTop}>
                    <Pressable testID={'preview-delivery-address-'+row.id} accessibilityRole="radio" accessibilityState={{checked:selected}}
                      accessibilityLabel={row.region+', '+row.line} onPress={()=>setDraft(current=>selectDemoAddress(current,row.id))} style={[s.grow,s.savedBody]}>
                      <View style={s.badgeRow}><C style={[s.small,selected&&s.accent]}>{row.region}</C>
                        {row.purpose==='home'||row.purpose==='work'?<C style={s.purposeTag}>{row.purpose==='home'?'Home':'Work'}</C>:null}
                        {Array.from(new Set(row.features??(['general'] as const))).map(feature=><C key={feature} style={[s.featureTag,{backgroundColor:ADDRESS_FEATURE_TAGS[feature].background,color:ADDRESS_FEATURE_TAGS[feature].ink}]}>{ADDRESS_FEATURE_TAGS[feature].label}</C>)}
                        {row.id===draft.defaultId?<C style={s.defaultTag}>Default</C>:null}
                      </View>
                      <C style={[s.addressLine,selected&&s.accent]}>{row.line}</C><C style={[s.small,selected&&s.accent]}>{row.name}  {row.contact}</C>
                    </Pressable>
                    <Pressable testID={'preview-address-edit-'+row.id} accessibilityRole="button" accessibilityLabel={'Edit '+row.line} onPress={()=>editAddress(row)} style={s.editTouch}><Feather name="edit-2" size={16} color={colors.muted}/></Pressable>
                  </View>
                  {managing?<View style={s.manageLine}><Pressable accessibilityRole="button" accessibilityState={{selected:row.id===draft.defaultId}} testID={'preview-address-default-'+row.id}
                    onPress={()=>setDraft(current=>setDemoDefault(current,row.id))} style={s.center}><Feather name={row.id===draft.defaultId?'check-circle':'circle'} size={15} color={row.id===draft.defaultId?colors.accent:colors.muted}/><C style={s.small}>Default address</C></Pressable>
                    {deleteId===row.id?<View style={s.center}><Action label="Cancel" onPress={()=>setDeleteId(null)}/><Action label="Delete" tint onPress={()=>{setDraft(current=>removeDemoAddress(current,row.id));setDeleteId(null);}}/></View>:<Action label="Delete" onPress={()=>setDeleteId(row.id)}/>}
                  </View>:null}
                </View>;
              })}
              <View style={s.divider}/>
              <View style={s.collectionNotice}>
                <C style={s.medium}>Self-collection</C>
                <Pressable testID="preview-self-collection-entry" accessibilityRole="button" accessibilityState={{disabled:!pickupPoints.length}} disabled={!pickupPoints.length}
                  onPress={()=>{if(pickupPoints.length){setDraft(current=>selectDemoPickup(current,product,pickupPoints[0].id));setPage('main');setDeleteId(null);}}} style={s.collectionEntry}>
                  <Feather name="shopping-bag" size={16} color={colors.muted}/><C style={[s.grow,s.medium]}>Collect from the shop</C><C style={s.small}>{pickupPoints.length?'Available':'Unavailable'}</C>{pickupPoints.length?<Feather name="chevron-right" size={15} color={colors.muted}/>:null}
                </Pressable>
              </View>
            </>}
          </>:null}
          {page==='main'&&kind==='guarantees'?<><C style={s.small}>Terms subject to seller and market eligibility.</C>{([{icon:'rotate-ccw',name:'7-day returns',body:'Request a return within seven days for eligible, unused items.'},{icon:'credit-card',name:'Refund assistance',body:'Eligible refunds are reviewed through the original order.'},{icon:'shield',name:'Buyer protection',body:'Report a missing, damaged or incorrect item.'},{icon:'message-circle',name:'Seller support',body:'Contact the shop for product or delivery questions.'}] as const).map(item=><View key={item.name} style={s.guarantee}><Feather name={item.icon} size={21} color={colors.accent}/><View style={s.grow}><C style={s.medium}>{item.name}</C><C style={s.small}>{item.body}</C></View></View>)}</>:null}
          {page==='main'&&kind==='reviews'? <>
            {ordered.length===0?<View style={s.empty}><C style={s.medium}>No matching reviews</C><Action label="Clear filters" onPress={()=>{setFilter('All');setFacets({});setReviewQuery('');resetReviewResults();}}/></View>:null}
            {ordered.slice(0,limit).map(row=><View key={row.id} style={s.review}><View style={s.avatar}><Feather name="user" size={20} color={colors.accent}/></View><View style={s.grow}>
              <View style={s.row}><C style={[s.medium,s.grow]}>{row.name}</C><C style={s.small}>{row.age}</C><Pressable testID={'preview-review-overflow-'+row.id} accessibilityRole="button" accessibilityLabel={'More actions for review '+row.name} onPress={()=>setReportId(row.id)} hitSlop={8}><Feather name="more-horizontal" size={19} color={colors.muted}/></Pressable></View>
              <C style={s.accent}>{'★'.repeat(row.stars)+'☆'.repeat(5-row.stars)} <C style={s.small}>{row.purchased}</C></C><C style={s.reviewText}>{row.body}</C>
              {row.photos.length?<><View style={s.photos}>{row.photos.map(index=>{const safe=Math.min(index,product.images.length-1);return <Pressable key={index} accessibilityRole="button" accessibilityLabel="Open review image" onPress={()=>{setReviewId(row.id);setPhoto(safe);setPage('photo');}}><PreviewImage source={product.images[safe]} style={s.photo} showSkeleton/></Pressable>;})}</View></>:null}
              {reviewFollowUp(row)?<View style={s.followUp}><C style={s.accent}>Follow-up review</C><C style={s.reviewText}>{reviewFollowUp(row)}</C></View>:null}
              <View style={s.reviewActions}><Action icon="thumbs-up" label={String(row.helpful+(reviewState.votes[row.id]==='up'?1:0))} tint={reviewState.votes[row.id]==='up'} onPress={()=>toggleVote(row.id,'up')}/><Action icon="thumbs-down" label="Not helpful" tint={reviewState.votes[row.id]==='down'} onPress={()=>toggleVote(row.id,'down')}/><Action icon="share-2" label="Share" onPress={()=>setNotice('Share card ready. Nothing was sent.')}/><Action icon="message-circle" label={String(reviewState.comments[row.id]?.length||0)} onPress={()=>{setReviewId(row.id);setPage('comments');}}/></View>
            </View></View>)}
            {ordered.length>limit?<Action testID="preview-review-more" label="More ratings" onPress={()=>setLimit(value=>value+6)}/>:null}
            {!reviewSurveyDismissed ? <View testID="preview-review-content-survey" style={s.reviewSurvey}>
              <View style={s.row}><C style={s.medium}>Was this review content useful?</C>
                <Pressable accessibilityRole="button" accessibilityLabel="Dismiss review survey" onPress={()=>setReviewSurveyDismissed(true)} hitSlop={8}><Feather name="x" size={15} color={colors.muted}/></Pressable></View>
              <C style={s.small}>Rate the information, not the product.</C>
              <View style={s.reviewSurveyStars}>{[1,2,3,4,5].map(value=><Pressable key={value} testID={'preview-review-content-score-'+value}
                accessibilityRole="button" accessibilityLabel={'Review content usefulness '+value+' of 5'} accessibilityState={{selected:reviewContentScore===value}}
                onPress={()=>setReviewContentScore(value)} style={s.reviewSurveyStar}>
                <Feather name="star" size={19} color={value<=(reviewContentScore??0)?colors.gold:colors.muted}/>
              </Pressable>)}</View>
              {reviewContentScore!==null?<C accessibilityLiveRegion="polite" style={s.small}>Sample feedback selected · Not sent</C>:null}
            </View> : null}
            <View style={s.summary}><C style={s.heading}>Still have a question?</C><C style={s.small}>Ask about this item.</C><Action testID="preview-review-ask-buyers" icon="message-circle" label="Ask buyers" tint onPress={openCommunity}/>{notice?<C accessibilityLiveRegion="polite" style={s.small}>{notice}</C>:null}</View>
          </>:null}
          {page==='photo'?<><View style={s.row}><C style={s.medium}>{activeReview?.name}</C><C style={s.small}>{reviewPhotos.indexOf(photo)+1} / {reviewPhotos.length}</C></View><PreviewImage source={product.images[photo]} contentFit="contain" style={{width:'100%',aspectRatio:0.85}} showSkeleton/><View style={s.reviewPhotoRail}>{reviewPhotos.map((item,index)=><Pressable key={item} accessibilityRole="button" accessibilityLabel={'Review photo '+(index+1)} accessibilityState={{selected:photo===item}} onPress={()=>setPhoto(item)} style={[s.reviewPhotoChoice,photo===item&&s.offerSelected]}><PreviewImage source={product.images[item]} style={s.reviewPhotoThumb} showSkeleton/></Pressable>)}</View></>:null}
          {page==='comments'?<><C style={s.medium}>Feedback</C><C>{activeReview?.body}</C>{(reviewState.comments[reviewId]||[]).map((value,index)=><View key={index} style={s.field}><C style={s.small}>You</C><C>{value}</C></View>)}</>:null}
          {kind === 'shopFeedback' && page === 'main' ? <>
            <View style={s.row}><C style={s.heading}>{product.sellerName}</C><C style={s.small}>{SHOP_FEEDBACK.length} ratings</C></View>
            <View style={[s.filters, {marginVertical: 10}]}>
              {[null, ...SHOP_FEEDBACK_TAGS].map(tag => <Pressable key={tag ?? 'all'} accessibilityRole="button" accessibilityState={{selected: shopTag === tag}}
                onPress={() => setShopTag(tag)} style={[s.filter, shopTag === tag && s.selected]}>
                <C style={shopTag === tag ? s.accent : s.small}>{tag ?? 'All'} {shopFeedbackForTag(tag).length}</C>
              </Pressable>)}
            </View>
            {shopFeedbackForTag(shopTag).map(row => <View key={row.id} style={s.review}>
              <View style={s.avatar}><Feather name="user" size={19} color={colors.accent}/></View>
              <View style={s.grow}><View style={s.row}><C style={s.medium}>{row.name}</C><C style={s.small}>{row.rating.toFixed(1)} / 5</C></View><C style={s.reviewText}>{row.body}</C></View>
            </View>)}
          </> : null}
          {questionPage?<><PreviewSuggestedQuestions questions={suggestedQuestions} onAsk={setMessage}/><C style={s.medium}>{INITIAL_BUYER_QUESTION.question}</C><C style={s.small}>{INITIAL_BUYER_QUESTION.answer}</C>{reviewState.questions.map((value,index)=><View key={index} style={s.field}><C style={s.small}>You</C><C>{value}</C><C style={s.small}>Awaiting reply</C></View>)}<C style={s.foot}>No messages are sent.</C>{onContactShop ? <Action testID="preview-questions-contact-shop" icon="message-circle" label="Contact shop" tint onPress={() => dismiss(onContactShop)}/> : null}</>:null}
        </ScrollView>
        {kind==='reviews'&&page==='main'?<><View style={[s.askFloat,{bottom:purchaseDockHeight+12}]}><Pressable testID="preview-review-floating-questions" accessibilityRole="button" accessibilityLabel="Ask buyers" onPress={openCommunity} style={s.floatAskAction}><Feather name="message-circle" size={18} color={colors.accent}/><C style={s.accent}>Ask buyers</C></Pressable></View>{bannerVisible?<View testID="preview-review-question-banner" style={[s.questionBanner,{bottom:purchaseDockHeight+64}]}><Pressable accessibilityRole="button" onPress={openCommunity} style={s.grow}><C style={{color:'#fff'}}>Want to know more? Ask buyers</C></Pressable><Pressable testID="preview-review-dismiss-questions" accessibilityRole="button" accessibilityLabel="Dismiss question prompt" onPress={()=>setQuestionDismissed(true)} style={s.floatDismiss}><Feather name="x" size={16} color="#fff"/></Pressable></View>:null}{sortFeedback?<View pointerEvents="none" style={s.sortToast}><C accessibilityLiveRegion="polite" style={{color:'#fff'}}>{sortFeedback}</C></View>:null}</>:null}
        </View>}
        {dock?<View pointerEvents="box-none" onLayout={event=>setPurchaseDockHeight(event.nativeEvent.layout.height)} style={s.floatingPurchaseDock}>{renderDock(action=>dismiss(action))}</View>:<View style={[s.footer,{paddingBottom:Math.max(bottomInset,10)}]}>
          {page==='address'?<Primary testID="preview-delivery-save-address" label="Save address" disabled={!valid} onPress={()=>{if(edit&&valid){setDraft(current=>{const next=saveDemoAddress(current,edit);if(editDefault)return setDemoDefault(next,edit.id);if(next.defaultId===edit.id){const alternative=visibleDemoAddresses(next).find(row=>row.id!==edit.id);if(alternative)return setDemoDefault(next,alternative.id);}return next;});Keyboard.dismiss();setEdit(null);setPage(editorReturn);}}}/>
            :page==='comments'||questionPage?<View style={s.row}><TextInput testID="preview-question-message" accessibilityLabel={questionPage ? 'Your question' : 'Message'} value={message} onChangeText={setMessage} maxLength={240} placeholder={questionPage ? "Ask a question" : "Write a message"} style={[s.input,s.grow]}/><Action testID="preview-question-submit" label="Post" tint onPress={submit}/></View>
            :page!=='main'&&page!=='manage'?<Primary label="Done" onPress={back}/>
            :kind==='delivery'?<Primary testID="preview-delivery-confirm" label={managing?'Done':'Confirm'} disabled={!managing&&!canConfirmDemoDelivery(draft,product)} onPress={()=>{if(managing){setPage('main');setDeleteId(null);}else if(canConfirmDemoDelivery(draft,product)){onDelivery(draft);dismiss();}}}/>
            :kind==='shopFeedback'?<Primary label="Done" onPress={close}/>
            :<Primary testID="preview-guarantees-confirm" label="Got it" onPress={close}/>}
        </View>}
      </Animated.View>
    </KeyboardAvoidingView>
    </View>:null}
    {filtersOpen?<PreviewAdvancedReviewFilters product={product} rows={reviews} committed={facets} bottomInset={bottomInset} onClose={()=>setFiltersOpen(false)} onApply={next=>{setFacets(next);setFilter('All');resetReviewResults();setFiltersOpen(false);}}/>:null}
    {reportReview?<PreviewReviewReport key={reportReview.id} review={reportReview} bottomInset={bottomInset} onClose={()=>setReportId(null)}/>:null}
    {communityOpen?<PreviewBuyerCommunity product={product} questions={reviewState.questions} onAsk={text=>onReviewState(current=>({...current,questions:[...current.questions,text]}))} activity={reviewState.communityActivity} onActivityChange={value=>onReviewState(current=>({...current,communityActivity:value}))} initialQuestion={kind==='questions'?initialQuestion:''} onClose={closeCommunity} registerBack={registerCommunityBack} onAdd={()=>{if(onCommunityAdd)dismiss(onCommunityAdd);}} onBuy={()=>{if(onCommunityBuy)dismiss(onCommunityBuy);}} onNavigate={action=>onCommunityNavigate?.(action)??false} onContactShop={onContactShop?()=>dismiss(onContactShop):undefined} reducedMotion={reducedMotion||!active}/>:null}
  </View>;
}
const s=StyleSheet.create({
  // React Native 0.85 removed absoluteFillObject. Explicit edges are essential:
  // without them the overlay is laid out BELOW the flex product page.
  layer:{position:'absolute',top:0,right:0,bottom:0,left:0,zIndex:40,elevation:12},
  scrim:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'rgba(33,19,30,0.46)'},
  keyboard:{position:'absolute',top:0,right:0,bottom:0,left:0,justifyContent:'flex-end'},panel:{width:'100%',flexShrink:1,maxHeight:'100%',backgroundColor:colors.surface,borderTopLeftRadius:9,borderTopRightRadius:9,overflow:'hidden'},
  header:{minHeight:44,paddingHorizontal:50,alignItems:'center',justifyContent:'center'},title:{fontSize:17,lineHeight:23,fontWeight:'600',textAlign:'center'},
  close:{position:'absolute',right:10,top:4,width:36,height:36,borderRadius:6,backgroundColor:'#F5F3F5',alignItems:'center',justifyContent:'center'},
  back:{position:'absolute',left:4,top:0,width:44,height:44,alignItems:'center',justifyContent:'center'},
  copy:{fontSize:13,lineHeight:19,color:colors.ink},small:{fontSize:11,lineHeight:16,color:colors.muted},tiny:{fontSize:9,lineHeight:13,color:colors.muted},
  medium:{fontSize:13,lineHeight:19,fontWeight:'500'},heading:{fontSize:15,lineHeight:22,fontWeight:'600'},accent:{color:colors.accent},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,flexWrap:'wrap'},center:{flexDirection:'row',alignItems:'center',gap:3},grow:{flex:1,minWidth:0},
  action:{minHeight:36,paddingHorizontal:3,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},pressed:{opacity:0.6},
  scroll:{flex:1,minHeight:0},body:{paddingHorizontal:14,paddingBottom:14},flat:{paddingBottom:14},
  floatingPurchaseDock:{position:'absolute',left:0,right:0,bottom:0,zIndex:7,backgroundColor:'transparent'},
  footer:{paddingTop:8,paddingHorizontal:9,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line,backgroundColor:colors.surface},
  primary:{minHeight:46,backgroundColor:colors.accent,borderRadius:7,alignItems:'center',justifyContent:'center'},primaryText:{fontSize:15,fontWeight:'600',color:'#fff'},
  priceHero:{alignItems:'center',paddingBottom:20,gap:3},price:{fontSize:38,lineHeight:44,fontWeight:'600',letterSpacing:-1,color:colors.accent},
  equation:{borderWidth:Math.min(StyleSheet.hairlineWidth,0.5),borderColor:'#E6CDD9',borderRadius:7,padding:10,marginBottom:12},equationRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},
  tile:{flex:1,maxWidth:140,minHeight:84,borderRadius:6,alignItems:'center',justifyContent:'center',padding:8,gap:6},amount:{fontSize:20,lineHeight:26,fontWeight:'600'},rule:{alignSelf:'stretch',height:StyleSheet.hairlineWidth,backgroundColor:'#E6CDD9'},
  benefit:{backgroundColor:'#FFF3FA',borderRadius:6,padding:10,marginTop:10,gap:6},selected:{backgroundColor:'#FFF0F8'},
  divider:{height:7,backgroundColor:'#F5F2F5'},insetDivider:{height:7,backgroundColor:'#F5F2F5',marginHorizontal:-14,marginVertical:12},
  offers:{backgroundColor:'#FFF2F9',padding:8,borderRadius:7,marginTop:8,gap:8},offerRow:{flexDirection:'row',alignItems:'center',gap:8,padding:9,backgroundColor:colors.surface,borderRadius:5,borderWidth:Math.min(StyleSheet.hairlineWidth,0.5),borderColor:'transparent'},
  offerSelected:{borderColor:colors.accent},offerValue:{minWidth:66,alignItems:'center'},foot:{fontSize:10,lineHeight:16,color:colors.muted,paddingHorizontal:8,marginTop:12},
  logisticsGreen:{color:colors.green},methodRow:{flexDirection:'row',gap:7,paddingHorizontal:14,paddingBottom:8},method:{minHeight:36,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,backgroundColor:'#F4F4F5',borderRadius:5,paddingHorizontal:5},methodActive:{backgroundColor:'#FFF0F8'},unavailable:{opacity:0.45},
  savedRow:{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line,paddingHorizontal:16,paddingVertical:9},savedTop:{flexDirection:'row',alignItems:'center',gap:7},savedBody:{paddingVertical:1},badgeRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:4},purposeTag:{fontSize:10,lineHeight:14,color:colors.muted,backgroundColor:'#F0EEF1',paddingHorizontal:5,borderRadius:3},featureTag:{fontSize:9,lineHeight:14,paddingHorizontal:5,borderRadius:3,overflow:'hidden'},defaultTag:{fontSize:9,lineHeight:14,color:colors.accent,paddingHorizontal:4,backgroundColor:'#FCE4F1',borderRadius:3},editTouch:{width:34,minHeight:42,justifyContent:'center',alignItems:'center'},manageLine:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:5,paddingTop:5},collectionNotice:{paddingHorizontal:16,paddingTop:10},collectionEntry:{flexDirection:'row',alignItems:'center',gap:7,minHeight:46,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line,marginTop:8},
  summary:{paddingHorizontal:16,paddingTop:6,paddingBottom:12},route:{flexDirection:'row',gap:10},markers:{width:15,alignItems:'center',paddingTop:4},
  origin:{width:13,height:13,borderRadius:7,borderWidth:1.5,borderColor:colors.accent},line:{width:1,height:19,backgroundColor:'#E4BDD8'},destination:{width:13,height:13,borderRadius:7,borderWidth:3,borderColor:'#F4CFE6',backgroundColor:colors.accent},
  addressHead:{minHeight:44,paddingHorizontal:16,flexDirection:'row',alignItems:'center',gap:8},addressRow:{paddingHorizontal:16,paddingVertical:11,flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},
  addressLine:{fontSize:14,lineHeight:21,fontWeight:'500',marginVertical:3},field:{marginTop:14,gap:5},input:{minHeight:43,paddingHorizontal:10,paddingVertical:8,borderWidth:Math.min(StyleSheet.hairlineWidth,0.5),borderColor:'#D9CBD5',borderRadius:6,fontSize:13,color:colors.ink},
  empty:{padding:25,alignItems:'center',gap:8},guarantee:{flexDirection:'row',alignItems:'flex-start',gap:12,paddingVertical:17,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line},
  filters:{flexDirection:'row',flexWrap:'wrap',gap:5},filter:{paddingHorizontal:9,paddingVertical:7,minHeight:32,borderRadius:5,backgroundColor:'#F3F1F4'},
  review:{flexDirection:'row',gap:9,paddingHorizontal:14,paddingVertical:13,borderBottomWidth:6,borderColor:'#F5F2F5'},avatar:{width:34,height:34,borderRadius:17,backgroundColor:'#FFF0F8',alignItems:'center',justifyContent:'center'},
  reviewText:{fontSize:14,lineHeight:21,marginTop:7},photos:{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:9},photo:{width:96,height:96,borderRadius:5},
  askFloat:{position:'absolute',right:12,bottom:12,minHeight:42,flexDirection:'row',borderRadius:8,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line,backgroundColor:colors.surface,alignItems:'center',elevation:3},
  floatAskAction:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:9,minHeight:42},floatDismiss:{width:36,minHeight:42,alignItems:'center',justifyContent:'center'},
  filterLine:{flexDirection:'row',alignItems:'center',gap:5},filterTrigger:{minWidth:38,minHeight:42,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3,backgroundColor:colors.soft,borderRadius:5},followUp:{marginTop:9,paddingTop:8,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line},questionBanner:{position:'absolute',left:14,right:12,flexDirection:'row',alignItems:'center',paddingLeft:12,borderRadius:7,backgroundColor:'#382C38',zIndex:3},sortToast:{position:'absolute',alignSelf:'center',top:'36%',paddingHorizontal:13,paddingVertical:8,borderRadius:6,backgroundColor:'#382C38',zIndex:5},
  reviewFilterRail:{gap:5,paddingVertical:4},reviewSearch:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:'#F3F5F6',borderRadius:5,paddingHorizontal:8,marginTop:6,minHeight:34},reviewSearchInput:{fontSize:12,color:colors.ink,paddingVertical:6},
  reviewPhotoRail:{flexDirection:'row',gap:5,marginTop:8},reviewPhotoChoice:{padding:2,borderRadius:5,borderWidth:1,borderColor:'transparent'},reviewPhotoThumb:{width:52,height:52,borderRadius:3},appliedSummary:{gap:5,paddingVertical:7},
  reviewActions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'flex-end',gap:6,marginTop:3},
  reviewSurvey:{paddingHorizontal:16,paddingVertical:10,gap:5,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:colors.line},
  reviewSurveyStars:{flexDirection:'row',gap:4},reviewSurveyStar:{width:40,height:40,alignItems:'center',justifyContent:'center'},
});
