import {useAccountDelivery} from './useAccountDelivery';
import {emptyVoucherChoice,legacyVoucherChoice,type PreviewVoucherChoice} from './previewVoucherModel';
import {FOLLOWING_SAMPLE_SELLERS} from './previewFollowingModel';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getPreviewProduct, PREVIEW_PRODUCTS, selectPreviewProducts } from './previewCatalog';
import { addPreviewCartLine, changePreviewQuantity, normalizePreviewSelection, rememberPreviewQuery, togglePreviewFavorite, previewCartKey } from './previewState';
import { initialPreviewSelection, type PreviewCartLine, type PreviewRoute, type PreviewSelection, type PreviewFeedFilters, type PreviewAppliedOffer } from './previewTypes';
import {getPreviewGroupOffer, type PreviewGroupJoin} from './previewWalletGroupPolicy';
import {DEMO_DELIVERY, chooseDemoDelivery, deliveryForDemoProduct, canConfirmDemoDelivery, type DemoDelivery} from './previewProductDisclosureModel';

import {advancePreviewChatReplies, createPreviewChatSession, nextPreviewChatReply, updatePreviewChatGlobal, updatePreviewChatSession, type PreviewChatAction, type PreviewChatGlobalAction} from './previewSellerChatModel';

import {createWishSession,updateWishSession,expireWishes,ownWishListId,type WishCollectionSettings,type WishAction} from './previewWishlistModel';

import {usePreviewShopMessaging} from './PreviewShopMessagingContext';
import {cartAvailable, cartExampleLines, checkoutCartLines, emptyCartWorkspace, pruneCartWorkspace, replaceCartLineAndWorkspace, type CartWorkspace} from './previewCartModel';

import {reorderCartLines} from './previewCartReorder';

type WithoutKey<T> = T extends unknown ? Omit<T, 'key'> : never;
type NewRoute = WithoutKey<PreviewRoute>;

/** Only development sessions or explicitly configured internal preview builds get sample listings by default. */
export const homeDesignPreviewAvailable=()=> (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_WANTISS_DESIGN_PREVIEW==='1';
/** Explicit founder-authorized local design mode. No source IDs, storage, network or commerce mutations. */
export function useHomeDesignPreview(scope?: string, initialEnabled = homeDesignPreviewAvailable(), addressOwner?: string | null) {
  const shopMessaging=usePreviewShopMessaging();
  const [enabled, setEnabled] = useState(initialEnabled);
  const [routes, setRoutes] = useState<PreviewRoute[]>([]);
  const [localChatSession, setChatSession] = useState(createPreviewChatSession);
  const chatSession=shopMessaging?.session??localChatSession;
  const dispatch=shopMessaging?.dispatch;
  const updateChat = useCallback((sellerId: string, action: PreviewChatAction) => {
    if(dispatch)dispatch({type:'seller',sellerId,action});else setChatSession(previous => updatePreviewChatSession(previous, sellerId, action));
  }, [dispatch]);
  const updateChatGlobal = useCallback((action: PreviewChatGlobalAction) => {
    if(dispatch)dispatch({type:'global',action});else setChatSession(previous => updatePreviewChatGlobal(previous, action));
  }, [dispatch]);
  useEffect(() => {
    const due = nextPreviewChatReply(chatSession);
    if (!enabled || due === null) return;
    const timer = setTimeout(() => {if(dispatch)dispatch({type:'advance',now:Date.now()});else setChatSession(previous => advancePreviewChatReplies(previous, Date.now()));}, Math.max(0, due - Date.now()));
    return () => clearTimeout(timer);
  }, [chatSession, enabled, dispatch]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favoriteCollections, setFavoriteCollections] = useState<Record<string, string[]>>({});
  const [pendingFavorite, setPendingFavorite] = useState<string | null>(null);
  const [collectionNames, setCollectionNames] = useState<string[]>(['Saved finds', 'Gift ideas']);
  const [wishSession,setWishSession]=useState(createWishSession);
  const wishContext={favorites,names:collectionNames,memberships:favoriteCollections};
  const wishContextRef=useRef(wishContext);wishContextRef.current=wishContext;
  const updateWishes=useCallback((action:WishAction)=>setWishSession(previous=>updateWishSession(previous,wishContextRef.current,action)),[]);
  useEffect(()=>{if(!enabled||!wishSession.gifts.some(gift=>gift.status==='reserved'))return;const timer=setInterval(()=>setWishSession(previous=>expireWishes(previous,Date.now())),1000);return()=>clearInterval(timer);},[enabled,wishSession.gifts]);
  const [followedSellerIds, setFollowedSellerIds] = useState<string[]>([]);
  const followingSeeded=useRef(false);
  const touchedFollowingSellers=useRef(new Set<string>());
  const [cart, setCart] = useState<PreviewCartLine[]>([]);
  const [cartWorkspace, setCartWorkspace] = useState<CartWorkspace>(emptyCartWorkspace);
  const [voucherChoice,setVoucherChoice]=useState<PreviewVoucherChoice>(()=>({...emptyVoucherChoice(),quantity:true}));
  const [joinedGroups, setJoinedGroups] = useState<PreviewGroupJoin[]>([]);
  const [demoAddressBook, setAddressBook] = useState(DEMO_DELIVERY);
  const {delivery: accountDelivery, select: selectAccountAddress} = useAccountDelivery(addressOwner);
  const addressBook = accountDelivery ?? demoAddressBook;
  const [pickupSelections, setPickupSelections] = useState<Record<string, string | null>>({});
  const [deliveryConfirmed, setDeliveryConfirmed] = useState(false);
  const joinedGroupRef = useRef<PreviewGroupJoin[]>([]);
  const [selections, setSelections] = useState<Record<string, PreviewSelection>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [recentProductIds,setRecentProductIds]=useState<string[]>([]);
  const [feedFilters, setFeedFilters] = useState<PreviewFeedFilters>({});
  const [toast, setToast] = useState('');
  const cartPurchaseDrafts = useRef<Record<string, PreviewSelection>>({});
  const sequence = useRef(0);
  const backHandlers = useRef(new Map<string, () => boolean>());
  const previousScope = useRef(scope);
  useLayoutEffect(() => {
    if (previousScope.current === scope) return;
    previousScope.current = scope;
    followingSeeded.current=false;touchedFollowingSellers.current.clear();
    setRoutes([]); setFavorites([]); setFavoriteCollections({}); setPendingFavorite(null); setCollectionNames(['Saved finds', 'Gift ideas']); setFollowedSellerIds([]); setCart([]); setCartWorkspace(emptyCartWorkspace()); setVoucherChoice({...emptyVoucherChoice(),quantity:true}); setJoinedGroups([]); joinedGroupRef.current = []; setSelections({}); setHistory([]); setRecentProductIds([]); setToast(''); setFeedFilters({});
    setAddressBook(DEMO_DELIVERY); setPickupSelections({}); setDeliveryConfirmed(false);
    if(!dispatch)setChatSession(createPreviewChatSession());
    setWishSession(createWishSession());
    backHandlers.current.clear();
    cartPurchaseDrafts.current = {};
  }, [scope]);

  const push = useCallback((route: NewRoute) => {
    if(route.type==='product'&&getPreviewProduct(route.productId))setRecentProductIds(previous=>[route.productId,...previous.filter(id=>id!==route.productId)].slice(0,40));
    const key = `preview-route-${++sequence.current}`;
    setRoutes(previous => [...previous, { ...route, key } as PreviewRoute]);
  }, []);
  const pop = useCallback(() => { setToast(''); setRoutes(previous => previous.slice(0, -1)); }, []);
  const close = useCallback(() => { setToast(''); setPendingFavorite(null);setRoutes([]); }, []);
  const back = useCallback(() => {
    if(pendingFavorite){setPendingFavorite(null);return;}
    const top = routes[routes.length - 1];
    if (top && backHandlers.current.get(top.key)?.()) return;
    pop();
  }, [routes, pop,pendingFavorite]);
  const registerBack = useCallback((key: string, handler: () => boolean) => {
    backHandlers.current.set(key, handler);
    return () => { if (backHandlers.current.get(key) === handler) backHandlers.current.delete(key); };
  }, []);
  const openProduct = useCallback((productId: string, selected?: PreviewSelection) => {
    const product = getPreviewProduct(productId);
    if (product) push({ type: 'product', productId, selection: normalizePreviewSelection(product, selected ?? selections[productId] ?? initialPreviewSelection(product)) });
  }, [push, selections]);
  const openGroupProduct = useCallback((productId: string) => {
    const product = getPreviewProduct(productId);
    if (!product || !getPreviewGroupOffer(product)) return;
    push({type: 'product', productId, initialFocus: 'group', selection: normalizePreviewSelection(product, selections[productId] ?? initialPreviewSelection(product))});
  }, [push, selections]);
  // Explicit Home item IDs enter its seller-offer flow, while the existing
  // no-argument bottom Showcase button retains the global browse sequence.
  // Keeping the distinction here preserves the locked mainHomeScreen host file.
  const discover = useCallback((productId?: string) => {
    const id = productId ?? PREVIEW_PRODUCTS[0].id;
    if (getPreviewProduct(id)) push({ type: 'discovery', productId: id, mode: productId ? 'offers' : 'showcase' });
  }, [push]);
  const compareOffers = useCallback((productId: string) => { if (getPreviewProduct(productId)) push({ type: 'discovery', productId, mode: 'offers' }); }, [push]);
  const openShop = useCallback((sellerId: string) => {
    const product = selectPreviewProducts({ sellerId })[0];
    if (product) push({ type: 'catalog', title: product.sellerName, sellerId, shopPane: 'home' });
  }, [push]);
  const openShopImpression = useCallback((sellerId:string)=>{
    if(selectPreviewProducts({sellerId})[0])push({type:'shopImpression',sellerId});
  },[push]);
  const openShopProducts = useCallback((sellerId: string) => {
    const product = selectPreviewProducts({sellerId})[0];
    if (product) push({type:'catalog',title:product.sellerName,sellerId,shopPane:'catalog'});
  },[push]);
  const openHomeArrivals=useCallback(()=>push({type:'homeArrivals'}),[push]);
  const search = useCallback((query = '') => { push({ type: 'search', query }); }, [push]);
  const searchResults = useCallback((query: string) => {
    const trimmed = query.trim().slice(0, 120);
    if (!trimmed) return;
    setHistory(previous => rememberPreviewQuery(previous, trimmed));
    push({ type: 'catalog', title: `Results for “${trimmed}”`, query: trimmed, ...(routes.some((route,index)=>index===routes.length-1&&route.type==='search'&&route.fromCart)?{fromCart:true}:{}) });
  }, [push,routes]);
  const category = useCallback((name: string) => { push({ type: 'catalog', title: name === 'All' ? 'Selected for you' : name, category: name }); }, [push]);
  const openLive = useCallback((productId: string) => { if (getPreviewProduct(productId)?.live) push({ type: 'live', productId }); }, [push]);
  const openCart = useCallback(() => { push({ type: 'cart' }); }, [push]);
  const openCartSearch = useCallback(() => { push({type:'search',query:'',fromCart:true}); },[push]);
  const openChat = useCallback((productId: string) => { if (getPreviewProduct(productId)) push({ type: 'chat', productId, context: 'product' }); }, [push]);
  const openShopChat = useCallback((sellerId: string) => {
    const product = selectPreviewProducts({sellerId})[0];
    if (product) push({type: 'chat', productId: product.id, context: 'shop'});
  }, [push]);
  const story = useCallback((storyId: string) => { push({ type: 'story', storyId }); }, [push]);
  const toggleFavorite = useCallback((id: string) => {
    if (!getPreviewProduct(id)) return;
    const alreadySaved = favorites.includes(id);
    setFavorites(previous => togglePreviewFavorite(previous, id));
    if (alreadySaved) {
      setFavoriteCollections(previous => { const next = {...previous}; delete next[id]; return next; });
      setPendingFavorite(current => current === id ? null : current);
    } else setPendingFavorite(id);
  }, [favorites]);
  const dismissFavoriteChooser = useCallback(() => setPendingFavorite(null), []);
  const openWishlists=useCallback(()=>{setPendingFavorite(null);push({type:'wishlists'});},[push]);
  const openSavedProducts=useCallback(()=>{setPendingFavorite(null);push({type:'wishlists',initialPane:'saved'});},[push]);
  const createWishCollection=useCallback((name:string,settings?:WishCollectionSettings)=>{
    const chosen=name.trim().slice(0,40);if(!chosen||wishContextRef.current.names.some(value=>value.toLocaleLowerCase()===chosen.toLocaleLowerCase()))return;
    setCollectionNames(previous=>previous.includes(chosen)?previous:[...previous,chosen]);
    if(settings)setWishSession(previous=>({...previous,settings:{...previous.settings,[ownWishListId(chosen)]:{description:settings.description.trim().slice(0,200),visibility:settings.visibility,gifting:settings.visibility!=='private'&&settings.gifting}}}));
  },[]);
  const addWishMember=useCallback((id:string,name:string)=>{if(!getPreviewProduct(id)||!wishContextRef.current.favorites.includes(id)||!wishContextRef.current.names.includes(name))return;setFavoriteCollections(previous=>({...previous,[id]:[...new Set([...(previous[id]??[]),name])]}));},[]);
  const removeWishMember=useCallback((id:string,name:string)=>setFavoriteCollections(previous=>({...previous,[id]:(previous[id]??[]).filter(value=>value!==name)})),[]);
  const assignFavoriteCollection = useCallback((name: string) => {
    const chosen = name.trim().slice(0, 40);
    if (!chosen || !pendingFavorite || !favorites.includes(pendingFavorite)) return;
    const product=getPreviewProduct(pendingFavorite);
    if(product){const current=routes.at(-1);const selection=current?.type==='product'&&current.productId===pendingFavorite?current.selection:selections[pendingFavorite];updateWishes({type:'selection',productId:pendingFavorite,selection:selection??initialPreviewSelection(product)});}
    setFavoriteCollections(previous => ({...previous, [pendingFavorite]: [...new Set([...(previous[pendingFavorite] ?? []), chosen])]}));
    setCollectionNames(previous => previous.includes(chosen) ? previous : [...previous, chosen]);
    setPendingFavorite(null);
    setToast('Saved to ' + chosen);
  }, [pendingFavorite, favorites,routes,selections,updateWishes]);
  // WTX-TB-003: seed existing local merchant identities only when the user
  // explicitly enters Following. Never reset a deliberate follow/unfollow.
  const prepareFollowing=useCallback(()=>{
    if(followingSeeded.current)return;
    followingSeeded.current=true;
    setFollowedSellerIds(previous=>[...new Set([...previous,...FOLLOWING_SAMPLE_SELLERS.filter(id=>!touchedFollowingSellers.current.has(id))])]);
  },[]);
  const setSellerFollowing=useCallback((sellerId:string,following:boolean)=>{
    if(!sellerId)return;
    touchedFollowingSellers.current.add(sellerId);
    setFollowedSellerIds(previous=>following?(previous.includes(sellerId)?previous:[...previous,sellerId]):previous.filter(id=>id!==sellerId));
  },[]);
  const toggleFollow = useCallback((sellerId: string) => {
    if (!sellerId) return;
    touchedFollowingSellers.current.add(sellerId);
    setFollowedSellerIds(previous => previous.includes(sellerId) ?
      previous.filter(id => id !== sellerId) : [...previous, sellerId]);
  }, []);
  const select = useCallback((id: string, value: PreviewSelection, routeKey?: string) => {
    const product = getPreviewProduct(id);
    if (!product) return;
    const selection = normalizePreviewSelection(product, value);
    setSelections(previous => ({ ...previous, [id]: selection }));
    if (routeKey) setRoutes(previous => previous.map(route => route.key === routeKey && route.type === 'product' ? { ...route, selection } : route));
  }, []);
  const confirmDelivery = useCallback((productId: string, value: DemoDelivery) => {
    const product = getPreviewProduct(productId);
    if (!product || !canConfirmDemoDelivery(value, product)) return;
    if (addressOwner !== undefined) {
      if (value.account?.ownerId !== addressOwner) return;
      selectAccountAddress(value.selectedId);
      setDeliveryConfirmed(true);
      return;
    }
    if (value.account) return;
    setAddressBook(chooseDemoDelivery(value));
    setPickupSelections(previous => ({...previous, [productId]: value.method === 'pickup' ? value.pickupPointId ?? null : null}));
    setDeliveryConfirmed(true);
  }, [addressOwner, selectAccountAddress]);
  const previewJoinGroup = useCallback((join: PreviewGroupJoin) => {
    // The Wallet gate re-reads balance before this callback. The preview keeps
    // virtual commitments only, never writes to Wallet, transactions or orders.
    const product = getPreviewProduct(join.productId);
    if (!product || !getPreviewGroupOffer(product) ||
        !join.groupId.startsWith(join.productId + '-group-') ||
        !Number.isSafeInteger(join.requiredUsdCents) || join.requiredUsdCents <= 0 ||
        joinedGroupRef.current.some(value => value.groupId === join.groupId)) return;
    const next = [...joinedGroupRef.current, join];
    joinedGroupRef.current = next;
    setJoinedGroups(next);
    setToast('Joined group · No Wallet charge');
  }, []);
  const add = useCallback((id: string, selection: PreviewSelection) => {
    const product = getPreviewProduct(id);
    if (!product) return;
    setCart(previous => addPreviewCartLine(previous, product, selection));
    setToast('Added to your cart');
  }, []);
  const configureCart = useCallback((id: string, selection: PreviewSelection) => {
    const product = getPreviewProduct(id);
    if (!product) return;
    const normalized = normalizePreviewSelection(product, selection);
    const draftKey = previewCartKey(id, normalized.options);
    push({ type: 'purchase', productId: id, selection: cartPurchaseDrafts.current[draftKey] ?? normalized, intent: 'cart', draftKey });
  }, [push]);
  const rememberCartDraft = useCallback((key: string, selection: PreviewSelection) => {
    cartPurchaseDrafts.current[key] = {...selection, options: {...selection.options}};
  }, []);
  const commitConfiguredCart = useCallback((id: string, selected: PreviewSelection) => {
    const product = getPreviewProduct(id);
    if (!product) return;
    setCart(previous => addPreviewCartLine(previous, product, selected, 'recording'));
    setRoutes(previous => previous.slice(0,-1));
    setToast('Added to your cart');
  }, []);
  const buy = useCallback((id: string, selection: PreviewSelection, appliedOffer: PreviewAppliedOffer = 'none') => {
    const product = getPreviewProduct(id);
    if (product) {
      if(appliedOffer!=='none')setVoucherChoice(previous=>{const legacy=legacyVoucherChoice(product.sellerId,appliedOffer);return {...previous,quantity:legacy.quantity,merchant:{...previous.merchant,[product.sellerId]:legacy.merchant[product.sellerId]??'none'}};});
      push({ type: 'purchase', productId: id, selection: normalizePreviewSelection(product, {...selection, quantity:1}), intent: 'buy', appliedOffer });
    }
  }, [push]);
  const confirmPurchase = useCallback((id: string, selected: PreviewSelection) => {
    const product = getPreviewProduct(id);
    if (product) push({ type: 'checkout', lines: addPreviewCartLine([], product, normalizePreviewSelection(product, selected)) });
  }, [push]);
  const checkout = useCallback((keys?: readonly string[], couponIds:readonly string[] = []) => {
    const selected=checkoutCartLines(cart,keys??cart.filter(line=>!cartWorkspace.excluded.includes(line.key)).map(line=>line.key));
    if(selected.length) push({type:'checkout',lines:selected,couponIds:[...couponIds]});
  }, [cart,push,cartWorkspace.excluded]);
  const loadCartExamples = useCallback(() => setCart(previous=>cartExampleLines(previous)),[]);
  const updateCartWorkspace = useCallback((update:(previous:CartWorkspace)=>CartWorkspace)=>setCartWorkspace(previous=>update(previous)),[]);
  const updateCartAddress = useCallback((value:DemoDelivery)=>{
    if (addressOwner !== undefined) {
      if (value.account?.ownerId !== addressOwner) return;
      selectAccountAddress(value.selectedId);
    } else if (!value.account) {
      setAddressBook(chooseDemoDelivery(value));
    }
    setDeliveryConfirmed(!!value.selectedId);
  },[addressOwner, selectAccountAddress]);
  const removeCartLines=useCallback((keys:readonly string[])=>{
    const next=cart.filter(line=>!keys.includes(line.key));
    setCart(next);setCartWorkspace(previous=>pruneCartWorkspace(previous,next));
  },[cart]);
  const editCartLine=useCallback((key:string,value:PreviewSelection)=>{
    const next=replaceCartLineAndWorkspace(cart,cartWorkspace,key,value);
    if(!next.accepted){setToast('This selection cannot be added. Check the quantity or options.');return false;}
    setCart(next.lines);setCartWorkspace(next.workspace);return true;
  },[cart,cartWorkspace]);
  const moveCartToSaved=useCallback((keys:readonly string[])=>{
    const selected=cart.filter(line=>keys.includes(line.key)&&!!getPreviewProduct(line.productId));
    if(!selected.length)return;
    const ids=[...new Set(selected.map(line=>line.productId))];
    const context=wishContextRef.current;
    const nextFavorites=[...new Set([...context.favorites,...ids])];
    setFavorites(nextFavorites);
    setWishSession(previous=>{
      let next=previous;
      for(const id of ids){
        if(context.favorites.includes(id))continue;
        const line=selected.find(row=>row.productId===id)!;
        next=updateWishSession(next,{...context,favorites:nextFavorites},{type:'selection',productId:id,selection:{options:{...line.options},quantity:1,mediaIndex:0}});
      }
      return next;
    });
    const remaining=cart.filter(line=>!selected.some(row=>row.key===line.key));
    setCart(remaining);setCartWorkspace(previous=>pruneCartWorkspace(previous,remaining));setToast('Moved to saved');
  },[cart]);
  const reorderCartItem=useCallback((source:string,target:string)=>setCart(previous=>reorderCartLines(previous,source,target)),[]);
  const moveCartItem=useCallback((key:string,delta:number)=>setCart(previous=>{
    const index=previous.findIndex(line=>line.key===key),line=previous[index];
    const merchant=line&&getPreviewProduct(line.productId)?.sellerId;
    if(index<0||!merchant)return previous;
    const positions=previous.map((item,i)=>getPreviewProduct(item.productId)?.sellerId===merchant?i:-1).filter(i=>i>=0);
    const target=positions[positions.indexOf(index)+delta];
    if(target===undefined)return previous;
    const next=[...previous];[next[index],next[target]]=[next[target],next[index]];return next;
  }),[]);
  const finishCartCheckout=useCallback(()=>{setRoutes(previous=>previous.slice(0,-1));},[]);
  const quantity = useCallback((key: string, value: number) => setCart(previous => changePreviewQuantity(previous, key, value)), []);
  const remove = useCallback((key: string) => removeCartLines([key]), [removeCartLines]);
  const finish = useCallback(() => { setRoutes([]); setToast('No order was placed'); }, []);
  const toggleEnabled = useCallback(() => { cartPurchaseDrafts.current = {}; close(); if(dispatch)dispatch({type:'reset'});else setChatSession(createPreviewChatSession()); setWishSession(createWishSession()); setRecentProductIds([]); setPendingFavorite(null); setEnabled(value => !value); }, [close, dispatch]);

  return { enabled, toggleEnabled, routes, wishSession,wishContext,updateWishes,openWishlists,openSavedProducts,createWishCollection,addWishMember,removeWishMember,chatSession, updateChat, updateChatGlobal, favorites, favoriteCollections, pendingFavorite, collectionNames, assignFavoriteCollection, dismissFavoriteChooser, followedSellerIds, prepareFollowing, setSellerFollowing, cart, joinedGroups,
    deliveryConfirmed, confirmDelivery, deliveryFor: (id: string) => {
      const product = getPreviewProduct(id);
      return product ? deliveryForDemoProduct(addressBook, product, pickupSelections[id]) : chooseDemoDelivery(addressBook);
    },
    previewCommitmentsUsdCents: joinedGroups.reduce((sum, join) => sum + join.requiredUsdCents, 0), previewJoinGroup, history, recentProductIds, feedFilters, setFeedFilters, toast, setToast, selections, pop, back, close, registerBack,
    openProduct, openGroupProduct, discover, compareOffers, openShop, openShopProducts, openShopImpression, openHomeArrivals, search, searchResults, category, openLive, openCart, openChat, openShopChat, story, toggleFavorite, toggleFollow, select, add, buy,
    cartWorkspace, updateCartWorkspace, voucherChoice, setVoucherChoice, loadCartExamples, editCartLine, removeCartLines, moveCartToSaved, moveCartItem, reorderCartItem, openCartSearch, cartAddress:chooseDemoDelivery(addressBook), updateCartAddress, finishCartCheckout,
    configureCart, rememberCartDraft, commitConfiguredCart, confirmPurchase, checkout, quantity, remove, finish, cartCount: cart.reduce((total, line) => total + line.quantity, 0),
    selectionFor: (id: string, routeKey?: string) => {
      const route = routes.find(item => item.key === routeKey && item.type === 'product');
      return route?.type === 'product' && route.selection ? route.selection : selections[id] ?? initialPreviewSelection(getPreviewProduct(id) ?? PREVIEW_PRODUCTS[0]);
    } };
}

export type HomeDesignPreviewModel = ReturnType<typeof useHomeDesignPreview>;
