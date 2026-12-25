import {bottomNavFullWidthAnchor} from '../../shared/ui/bottomNavigation';
/** Wantiss Home — composition and existing host callbacks. */
import {useMainAppearance} from '../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../shared/appearance/mainStyles';
import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Modal, Platform, View, useWindowDimensions } from 'react-native';
import { useGoodiesShortcut } from '../../lib/useGoodiesShortcut';
import { useHomeFeatureEntry } from '../../lib/useHomeFeatureEntry';
import { GoodiesShortcutNotice } from '../../lib/GoodiesShortcutNotice';
import { dispatchHomeFeatureShortcut, type HomeFeatureShortcut } from '../../lib/homeFeatureShortcuts';
import { HomeFeatureShortcutNotice } from '../../lib/HomeFeatureShortcutNotice';
import { useNetInfo } from '@react-native-community/netinfo';
import { StatusBar } from 'expo-status-bar';
import { DEFAULT_HOME_CHANNEL, effectiveHomeChannel, selectHomeChannel, visibleHomeChannels, type HomeChannelSelection, type HomeChannelId } from '../../lib/homeChannelSelection';
import { useChannelContent } from '../../lib/useChannelContent';
import { useGoodiesDiscovery } from '../../lib/useGoodiesDiscovery';
import { GoodiesDiscoveryCards } from '../../lib/GoodiesDiscoveryCards';
import { useStayzDiscovery } from '../../lib/useStayzDiscovery';
import { StayzDiscoveryCards } from '../../lib/StayzDiscoveryCards';
import { canShowHomeResults,selectHomeVisualState } from '../../lib/homeStatePresentation';
import type {GoodiesDiscoveryIntent} from '../../lib/homeGoodiesDiscovery';
import { useHomeContent } from '../../lib/useHomeContent';
import { HomeCtx } from './home/HomeContentContext';
import { MainTabSelector } from './home/MainTabSelector';
import { ConnectedMarketEntry as MarketEntryNotice } from './home/ConnectedMarketEntry';
import type { LoginMarketContext } from './home/MarketSelection';
import { useHomeSearchHistory } from '../../lib/homeSearchHistory';
import { HomeSearchCapture,type PhotoSearchResume } from './home/HomeSearchCapture';
import {generalShoppingText} from '../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {createHomeSearchPhotoPicker} from '../../lib/homeSearchPhotoPicker';
import type {ImagePickerAsset} from 'expo-image-picker';
import {LiveSearchReadCache} from '../../lib/liveSearchReadCache';
import { HomeSearchEntry } from './home/HomeSearchEntry';
import {readGeneralProductCards,browseGeneralStorefront,type GeneralProduct} from '../../lib/generalCommerce';
import type {GeneralLink} from '../../lib/generalShare';
import {continuityKey,loadContinuity,storeContinuity} from '../../lib/shopperContinuity';
import { useHomeSearchPhotos,type SearchPhoto } from '../../lib/homeSearchEntry';
import { HomeSearchResults,type SearchResultsPreferences } from './home/HomeSearchResults';
import { SearchBar } from './home/SearchBar';
import { MainDragCarousel } from './home/MainDragCarousel';
import { TeaserRow } from './home/TeaserRow';
import { MainPromoBanner } from './home/MainPromoBanner';
import { MainPromoPopup } from './home/MainPromoPopup';
import { HomeNeutralBanner, HomeNeutralTeaser } from '../../lib/HomeStateSurface';
import { HomeChannelScrollView } from '../../lib/HomeChannelScrollView';
import {HomePullCurtain,useHomePullMotion} from '../../lib/HomePullSurface';
import {useHomeDirectoryRegistry} from '../../lib/useHomeDirectoryRegistry';
import { HomeDirectoryLayer } from './home/HomeDirectoryLayer';
import { useHomeDirectoryPreferences } from '../../lib/useHomeDirectoryPreferences';
import { featureLabel } from '../../lib/homeDirectoryModel';
import {isFootprintFeature,type FootprintFeature} from '../../lib/footprintChannelModel';
import type { ChannelFeature } from '../../lib/homeChannelContract';
import type { HomePullAction } from '../../lib/homePullPolicy';
import type { QuickMenuAction } from '../../shared/quickMenu/menuContract';
import { HomeCarouselStage } from '../../lib/HomeCarouselStage';
import { homeScrollScope } from '../../lib/homeScrollMemory';
import {GeneralFeedLoading,GeneralShopping,type GeneralRequest} from './home/GeneralShopping';
import type {FavsDirectoryAction} from './home/GeneralFollowedShopsWorkspace';
import { HomeFeed } from './home/HomeFeed';
import { BottomNav,useHomeDockIndicators } from './home/BottomNav';
import type {WantissDockActions,WantissDockIndicators} from '../../shared/ui/WantissBottomDock';
import { DiscoveryPreviewFeed, PreviewHomeTeaser, PreviewHomeBanner } from './home/discovery/DiscoveryPreviewFeed';
import {GeneralLiveTypographyContext} from '../../shared/appearance/commerceStyles';
import {GeneralFollowingFeed} from './home/GeneralFollowingFeed';
import { HomePreviewJourney, HomePreviewModeBar } from './home/discovery/HomePreviewJourney';
import { homeDesignPreviewAvailable, useHomeDesignPreview } from './home/discovery/useHomeDesignPreview';
import {PreviewFollowingFeed,type PreviewFollowingHandle} from './home/discovery/PreviewFollowingFeed';
import {PreviewReturnTopButton} from './home/discovery/PreviewReturnTopButton';

import {ProfilePreviewProvider} from './profilePreview/ProfilePreviewContext';
import {wishRecognition,WISH_ME} from './home/discovery/previewWishlistModel';
export type MeDockProps=WantissDockActions&{previewCartCount:number;dockIndicators:WantissDockIndicators;onPressBrowsingHistory?:()=>void};
export default function HomeScreen({renderMe,onMainHomePress,onMePress,onFrenziesPress,onFlyzPress,onKonsolissPress,onGoodiesPress:openGoodies,onGoodiesHistoryPress,goodiesEntryOwner,goodiesEntryScope,addressBookOwner,onGoodiesDiscoveryPress,onWoulibPress,onStayzPress,onStayzDiscoveryPress,onMessagesPress,onGlowzPress,onPrezoPress,onGatherzPress,onArtsLitsPress,onHabitaPress,onBidzPress,onServicesPress,onRidezaPress,loginMarket,onMarketConfirmed,onMarketRetry,onDirectoryAction,onFootprintsFeatureLaunch,resumeFootprints,onFootprintsResumed,generalLink,onGeneralLinkHandled,}:{generalLink?:GeneralLink;onGeneralLinkHandled?:()=>void;renderMe?:(props:MeDockProps)=>React.ReactNode;onMainHomePress?:()=>void;onMePress?:()=>void;onFrenziesPress?:()=>void;onFlyzPress?:()=>void;onKonsolissPress?:()=>void;onGoodiesPress?:()=>void;onGoodiesHistoryPress?:()=>void;goodiesEntryOwner?:string;goodiesEntryScope?:string;addressBookOwner?:string|null;onGoodiesDiscoveryPress?:(intent:GoodiesDiscoveryIntent)=>void;onWoulibPress?:()=>void;onStayzPress?:()=>void;onStayzDiscoveryPress?:(id:string)=>void;onMessagesPress?:()=>void;onGlowzPress?:()=>void;onPrezoPress?:()=>void;onGatherzPress?:()=>void;onArtsLitsPress?:()=>void;onHabitaPress?:()=>void;onBidzPress?:()=>void;onServicesPress?:()=>void;onRidezaPress?:()=>void;loginMarket?:LoginMarketContext;onMarketConfirmed?:(marketId:string,signal:AbortSignal)=>void|Promise<void>;onMarketRetry?:()=>void;onDirectoryAction?:(action:FavsDirectoryAction)=>void;onFootprintsFeatureLaunch?:(feature:FootprintFeature,itemId?:string)=>void;resumeFootprints?:boolean;onFootprintsResumed?:()=>void}){const network=useNetInfo();const {dark}=useMainAppearance();
  const offline=network.isConnected===false||network.isInternetReachable===false;
  const home=useHomeContent(loginMarket?.scope,loginMarket?.status==='ready'?loginMarket.marketId:undefined,offline);
  const shortcut=useGoodiesShortcut(goodiesEntryOwner,goodiesEntryScope,offline,openGoodies?()=>{recordDirectoryLaunch('goodies');openGoodies();}:undefined);
  const onGoodiesPress=()=>{void shortcut.press();};
  const scope=loginMarket?.scope;
  const preview=useHomeDesignPreview(JSON.stringify([scope,loginMarket?.status==='ready'?loginMarket.marketId:undefined]),undefined,addressBookOwner);
  const dockIndicators=useHomeDockIndicators();
  const [channelSelection,setChannelSelection]=useState<HomeChannelSelection>({scope,channel:DEFAULT_HOME_CHANNEL});
  const order=home.copy.channel_order;
  const channel=effectiveHomeChannel(channelSelection,scope,order);
  useLayoutEffect(()=>{setChannelSelection(previous=>selectHomeChannel(previous,scope,channel,order));},[scope,channel,order]);
  // Founder-approved Favs consolidation: the existing channel ID owns this
  // local publication experience. No eighth tab or persisted contract change.
  const followingScope=JSON.stringify([scope,loginMarket?.status==='ready'?loginMarket.marketId:undefined]);
  const [followingVisitedScope,setFollowingVisitedScope]=useState<string>();
  const [followingDeep,setFollowingDeep]=useState(false);
  const followingRef=useRef<PreviewFollowingHandle>(null);
  const followingActive=preview.enabled&&channel==='favs';
  const liveFollowingActive=!preview.enabled&&channel==='favs';
  const [liveFollowingVisited,setLiveFollowingVisited]=useState<string>();
  const [liveFollowingDeep,setLiveFollowingDeep]=useState(false);
  const [liveFollowingRevision,setLiveFollowingRevision]=useState(0);
  const liveFollowingRef=useRef<PreviewFollowingHandle>(null);
  const liveFollowingScope=JSON.stringify([followingScope,addressBookOwner]);
  const liveFollowingMounted=!preview.enabled&&(liveFollowingActive||liveFollowingVisited===liveFollowingScope);
  useLayoutEffect(()=>{
    if(liveFollowingActive)setLiveFollowingVisited(liveFollowingScope);
    else if(liveFollowingVisited!==liveFollowingScope){setLiveFollowingVisited(undefined);setLiveFollowingDeep(false);}
  },[liveFollowingActive,liveFollowingScope,liveFollowingVisited]);
  const followingMounted=preview.enabled&&(followingActive||followingVisitedScope===followingScope);
  useLayoutEffect(()=>{
    if(!preview.enabled){setFollowingVisitedScope(undefined);setFollowingDeep(false);}
    else if(followingActive){preview.prepareFollowing();setFollowingVisitedScope(followingScope);}
    else if(followingVisitedScope!==followingScope){setFollowingVisitedScope(undefined);setFollowingDeep(false);}
  },[preview.enabled,preview.prepareFollowing,followingActive,followingScope,followingVisitedScope]);
  // Own the cache above the keyed scroll body: channel switches must not destroy it.
  const channelController=useChannelContent(channel,{scope,marketId:loginMarket?.status==='ready'?loginMarket.marketId:undefined,offline,navigationRevision:order});
  const marketId=loginMarket?.status==='ready'?loginMarket.marketId:undefined;
  const searchScope=JSON.stringify([scope,marketId,addressBookOwner??goodiesEntryOwner]);
  const directoryIdentity=JSON.stringify([goodiesEntryOwner,goodiesEntryScope,marketId]);
  const directoryPreferences=useHomeDirectoryPreferences(goodiesEntryOwner,marketId);
  const directoryEligible=!!goodiesEntryOwner&&!!marketId&&!preview.enabled&&!renderMe;
  const directoryRegistry=useHomeDirectoryRegistry(goodiesEntryOwner,directoryIdentity,directoryEligible,offline);
  const homePullMotion=useHomePullMotion();
  const {height:windowHeight}=useWindowDimensions();
  const [homeHeight,setHomeHeight]=useState(windowHeight);
  const [directoryScope,setDirectoryScope]=useState<string>();
  const directoryOpen=directoryScope===directoryIdentity&&!!goodiesEntryOwner&&!!marketId&&!preview.enabled&&!renderMe;
  const recordDirectoryLaunch=(feature:ChannelFeature)=>{directoryPreferences.markRecent(feature);setDirectoryScope(undefined);};
  const [homeRefreshing,setHomeRefreshing]=useState(false);
  const homeRefreshRequest=useRef<symbol|null>(null);
  const [homeCataloguePending,setHomeCataloguePending]=useState(false);
  const generalFeedRefresh=useRef<(()=>Promise<boolean>)|null>(null);
  useLayoutEffect(()=>{setDirectoryScope(undefined);homePullMotion.phase.set('idle');homePullMotion.reveal.set(0);homeRefreshRequest.current=null;setHomeRefreshing(false);setHomeCataloguePending(false);return()=>{homeRefreshRequest.current=null;};},[directoryIdentity,channel,preview.enabled,renderMe]);
  useLayoutEffect(()=>{if(offline){homeRefreshRequest.current=null;setHomeRefreshing(false);setHomeCataloguePending(false);}},[offline]);
  type CaptureRoute={scope:string;mode:'scan'|'photo';initialAsset?:ImagePickerAsset;initialPhoto?:string;resume?:PhotoSearchResume};
  const [capture,setCapture]=useState<CaptureRoute>();
  const [searchEntry,setSearchEntry]=useState<{scope:string;query:string}>();
  const [search,setSearch]=useState<{scope:string;query:string;guide?:boolean;preferences?:SearchResultsPreferences}>();
  const latestSearch=useRef(search);latestSearch.current=search;
  const editingSearch=useRef<typeof search>(undefined);
  const generalFeedPager=useRef<(()=>void)|null>(null);
  const searchReturn=useRef<{scope:string;entry?:{scope:string;query:string};result?:{scope:string;query:string;guide?:boolean;preferences?:SearchResultsPreferences};capture?:CaptureRoute}|undefined>(undefined);
  const searchTransition=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const currentSearchScope=useRef(searchScope);currentSearchScope.current=searchScope;
  useLayoutEffect(()=>()=>{clearTimeout(searchTransition.current);searchReturn.current=undefined;editingSearch.current=undefined;},[searchScope]);
  const [meFootprintScope,setMeFootprintScope]=useState<string>();
  const [generalRequest,setGeneralRequest]=useState<{scope:string;value:GeneralRequest}>();
  const [generalStatus,setGeneralStatus]=useState<{scope:string;enabled:boolean}>();
  const [generalCart,setGeneralCart]=useState<{scope:string;count:number}>();
  const generalCartCount=generalCart?.scope===searchScope?generalCart.count:0;
  const openGeneral=(value:GeneralRequest,fromSearch=false)=>{if(!fromSearch){searchReturn.current=undefined;clearTimeout(searchTransition.current);}setGeneralRequest({scope:searchScope,value});};
  const generalReady=!offline&&!!addressBookOwner&&generalStatus?.scope===searchScope&&generalStatus.enabled;
  const openGeneralCart=generalReady?()=>openGeneral({kind:'cart'}):undefined;
  const openGeneralShowcase=generalReady?()=>openGeneral({kind:'showcase'}):undefined;
  const searchOwner=addressBookOwner??goodiesEntryOwner;
  const liveSearchCache=useMemo(()=>new LiveSearchReadCache(),[searchScope,searchOwner]);
  const [photoPicker]=useState(()=>createHomeSearchPhotoPicker(Platform.OS==='web'));
  const showingMe=!!renderMe;
  type Resume={channel:HomeChannelId;query?:string;entry?:string;guide?:boolean;preferences?:SearchResultsPreferences;returnQuery?:string;returnEntry?:string;returnGuide?:boolean;returnPreferences?:SearchResultsPreferences};
  const resumeKey=addressBookOwner&&marketId&&!preview.enabled?continuityKey(addressBookOwner,marketId,'home-navigation'):undefined;
  const [resumeReady,setResumeReady]=useState<string>();
  const linkRef=useRef(generalLink);linkRef.current=generalLink;
  const handledLink=useRef(onGeneralLinkHandled);handledLink.current=onGeneralLinkHandled;
  React.useEffect(()=>{if(!resumeKey||showingMe)return;let alive=true;
    void loadContinuity<Resume>(resumeKey).then(saved=>{if(!alive)return;
      if(saved&&!linkRef.current){
        if(visibleHomeChannels(order).some(row=>row.id===saved.channel))setChannelSelection(previous=>selectHomeChannel(previous,scope,saved.channel,order));
        if(typeof saved.query==='string'&&saved.query.length<=200){setSearchEntry({scope:searchScope,query:''});setSearch({scope:searchScope,query:saved.query,guide:saved.guide,preferences:saved.preferences});}
        else if(typeof saved.entry==='string'&&saved.entry.length<=200)setSearchEntry({scope:searchScope,query:saved.entry});
        if(typeof saved.returnQuery==='string'&&saved.returnQuery.length<=200||typeof saved.returnEntry==='string'&&saved.returnEntry.length<=200)
          searchReturn.current={scope:searchScope,entry:typeof saved.returnEntry==='string'?{scope:searchScope,query:saved.returnEntry}:undefined,result:typeof saved.returnQuery==='string'?{scope:searchScope,query:saved.returnQuery,guide:saved.returnGuide,preferences:saved.returnPreferences}:undefined};
      }setResumeReady(resumeKey);
    });return()=>{alive=false;};
  },[resumeKey,showingMe]);
  React.useEffect(()=>{if(!resumeKey||resumeReady!==resumeKey||showingMe)return;
    const prior=searchReturn.current?.scope===searchScope?searchReturn.current:undefined;
    void storeContinuity(resumeKey,{channel,query:search?.scope===searchScope?search.query:undefined,entry:searchEntry?.scope===searchScope?searchEntry.query:undefined,guide:search?.guide,preferences:search?.preferences,returnQuery:prior?.result?.query,returnEntry:prior?.entry?.query,returnGuide:prior?.result?.guide,returnPreferences:prior?.result?.preferences}).catch(()=>{});
  },[resumeKey,resumeReady,channel,search,searchEntry,showingMe,generalRequest]);
  React.useEffect(()=>{
    if(!generalLink||showingMe||offline||!marketId||!addressBookOwner||preview.enabled)return;const controller=new AbortController();
    const link=generalLink;
    void (link.kind==='product'?readGeneralProductCards(marketId,[link.id],controller.signal):browseGeneralStorefront(marketId,link.id,0,1,controller.signal)).then(rows=>{
      if(controller.signal.aborted)return;const [product]=rows;if(!product){Alert.alert('Listing unavailable','This listing or shop is not available in your shopping country.');handledLink.current?.();return;}
      setSearch(undefined);setSearchEntry(undefined);setCapture(undefined);openGeneral({kind:link.kind==='product'?'directProduct':'shop',product});handledLink.current?.();
    }).catch(()=>{if(!controller.signal.aborted){Alert.alert('Could not open listing','Please try opening the link again.');handledLink.current?.();}});
    return()=>controller.abort();
  },[generalLink?.kind,generalLink?.id,showingMe,offline,marketId,addressBookOwner,preview.enabled]);
  useLayoutEffect(()=>{if(!showingMe||offline||meFootprintScope!==searchScope)setMeFootprintScope(undefined);},[showingMe,offline,searchScope,meFootprintScope]);
  useLayoutEffect(()=>{
    if(!resumeFootprints||!showingMe)return;
    if(!offline&&addressBookOwner&&marketId){setMeFootprintScope(searchScope);openGeneral({kind:'footprints'});}
    else Alert.alert('Footprints','Connect to the internet and choose a shopping country to continue.');
    onFootprintsResumed?.();
  },[resumeFootprints,showingMe,offline,addressBookOwner,marketId,searchScope]);
  useLayoutEffect(()=>()=>photoPicker.invalidate(),[photoPicker,searchScope,searchOwner,searchEntry,search,capture,offline,preview.enabled,showingMe]);
  const {locale:searchLocale}=useWantissLanguage();
  const photoText=(s:string)=>generalShoppingText(s,searchLocale);
  const openSearchLibrary=()=>{
    if(offline||!marketId){Alert.alert(photoText('Search with a photo'),photoText(offline?'Reconnect to search.':'Choose a shopping country to search.'));return;}
    void photoPicker.open(
      asset=>setCapture({scope:searchScope,mode:'photo',initialAsset:asset}),
      ()=>Alert.alert(photoText('Search with a photo'),photoText('Could not open your photo library. Try again.'))
    );
  };
  const openVisualCapture=()=>{
    if(offline||!marketId||Platform.OS==='web'){openSearchLibrary();return;}
    setCapture({scope:searchScope,mode:'photo'});
  };
  const {history,record,clear,remove}=useHomeSearchHistory(searchOwner);
  const photoHistory=useHomeSearchPhotos(searchOwner);
  const openSearchEntry=(query='')=>{clearTimeout(searchTransition.current);searchReturn.current=undefined;editingSearch.current=undefined;setSearch(undefined);setCapture(undefined);setSearchEntry({scope:searchScope,query});};
  const openSearch=(query:string,guide=false)=>{const next=query.trim();if(!next)return;const prior=editingSearch.current?.scope===searchScope?editingSearch.current:undefined;const keepBrowse=!guide&&prior?.preferences?.tab==='browse';const preferences:SearchResultsPreferences|undefined=keepBrowse?{kind:'product',tab:'browse',filters:{sort:'relevance',category:null,color:null,stock:false,recent:false,deals:false},list:false,browseColumns:prior?.preferences?.browseColumns}:undefined;record(next);editingSearch.current=undefined;setSearchEntry({scope:searchScope,query:''});setSearch({scope:searchScope,query:next,guide,preferences});};
  const editSearch=()=>{if(search){editingSearch.current=search;setSearchEntry({scope:searchScope,query:search.query});setSearch(undefined);}};
  const entryActive=!preview.enabled&&searchEntry?.scope===searchScope;
  const resultsActive=!preview.enabled&&search?.scope===searchScope;
  const captureActive=capture?.scope===searchScope;
  const searchResultsBack=useRef<(()=>boolean)|undefined>(undefined);
  const closeSearch=()=>{if(captureActive)setCapture(undefined);else if(resultsActive)setSearch(undefined);else if(editingSearch.current?.scope===searchScope){const prior=editingSearch.current;editingSearch.current=undefined;setSearchEntry({scope:searchScope,query:''});setSearch(prior);}else setSearchEntry(undefined);};
  const closeSearchFlow=()=>{editingSearch.current=undefined;setSearch(undefined);setCapture(undefined);setSearchEntry(undefined);};
  const searchProduct=(product:GeneralProduct,kind:'product'|'shop'='product',photoResume?:PhotoSearchResume)=>{
    if(!addressBookOwner||!marketId){Alert.alert('General shopping','Choose a shopping country and sign in to continue.');return;}
    searchReturn.current=entryActive||resultsActive||photoResume?{scope:searchScope,entry:entryActive?searchEntry:undefined,result:resultsActive?latestSearch.current:undefined,capture:photoResume?{scope:searchScope,mode:'photo',resume:photoResume}:undefined}:undefined;
    closeSearchFlow();clearTimeout(searchTransition.current);
    // Do not present a second native modal while the first one is dismissing.
    searchTransition.current=setTimeout(()=>{if(currentSearchScope.current===searchScope)openGeneral({kind,product},true);},Platform.OS==='ios'?400:100);
  };
  const returnFromSearchProduct=()=>{
    setLiveFollowingRevision(value=>value+1);
    const prior=searchReturn.current;searchReturn.current=undefined;
    if(!prior||prior.scope!==searchScope)return;
    clearTimeout(searchTransition.current);
    searchTransition.current=setTimeout(()=>{if(currentSearchScope.current===prior.scope){setSearchEntry(prior.entry);setSearch(prior.result);setCapture(prior.capture);}},Platform.OS==='ios'?400:100);
  };
  const searchGoodies=onGoodiesDiscoveryPress?(intent:GoodiesDiscoveryIntent)=>{closeSearchFlow();onGoodiesDiscoveryPress(intent);}:undefined;
  const searchStayz=onStayzDiscoveryPress?(id:string)=>{closeSearchFlow();onStayzDiscoveryPress(id);}:undefined;
  const replayPhoto=(photo:SearchPhoto)=>setCapture({scope:searchScope,mode:'photo',initialPhoto:photo.jpeg});

  const goodies=useGoodiesDiscovery(scope,marketId,channel==='forYou'&&!offline&&!!onGoodiesDiscoveryPress&&!preview.enabled,onGoodiesDiscoveryPress);
  const activeController=channel==='forYou'&&onGoodiesDiscoveryPress?goodies:channelController;
  const visual=selectHomeVisualState(activeController.resource,{marketStatus:loginMarket?.status,marketId,offline,presentationStatus:home.presentationStatus});
  const goodPage='page' in goodies.resource?goodies.resource.page:undefined;
  const goodCards=channel==='forYou'&&goodPage&&canShowHomeResults(visual)&&(goodPage.entries.length||goodPage.hasMore)?<GoodiesDiscoveryCards dark={dark} entries={goodPage.entries} copy={home.copy} onOpen={goodies.open} onMore={goodies.loadMore} onRefresh={goodies.refresh} busy={goodies.retryBlocked}/>:undefined;
  const stays=useStayzDiscovery({
    marketId, scope, enabled: channel==='forYou'&&!offline&&!preview.enabled&&!!onStayzDiscoveryPress,
    onOpen: onStayzDiscoveryPress,
  });
  const stayzCards=channel==='forYou'&&!offline&&(stays.page?.entries.length||stays.page?.next||stays.hasPrevious||stays.routeError)
    ? <StayzDiscoveryCards dark={dark} results={stays} copy={home.copy}/> : undefined;
  const onChannelPress=(id:HomeChannelId)=>{if(id==='categories'&&!preview.enabled&&visibleHomeChannels(order).some(row=>row.id===id)){if(offline){Alert.alert('Categories','Connect to the internet to browse categories.');return;}if(!marketId||!addressBookOwner){setMarketEntryOpen(true);return;}openGeneral({kind:'categories'});return;}if(id==='newArrivals'&&preview.enabled&&visibleHomeChannels(order).some(row=>row.id===id)){preview.openHomeArrivals();return;}if(id==='newArrivals'&&!preview.enabled&&!offline&&marketId&&addressBookOwner&&visibleHomeChannels(order).some(row=>row.id===id)){openGeneral({kind:'arrivals'});return;}setChannelSelection(previous=>selectHomeChannel(previous,scope,id,order));};
  const [homeTopRequest,setHomeTopRequest]=useState(0);
  const onHomePress=()=>{
    if(channel!==DEFAULT_HOME_CHANNEL&&visibleHomeChannels(order).some(row=>row.id===DEFAULT_HOME_CHANNEL)){onChannelPress(DEFAULT_HOME_CHANNEL);return;}
    if(followingActive){followingRef.current?.returnToTop();return;}
    if(liveFollowingActive){liveFollowingRef.current?.returnToTop();return;}
    setHomeTopRequest(previous=>previous+1);
  };
  const returnToMain=()=>{onMainHomePress?.();onHomePress();};
  const meDock:MeDockProps={onHomePress:returnToMain,onMessagesPress,
    onPressBrowsingHistory:()=>{if(!addressBookOwner||!marketId||offline){Alert.alert('Footprints','Connect to the internet and choose a shopping country to continue.');return;}setMeFootprintScope(searchScope);openGeneral({kind:'footprints'});},
    onShowcasePress:preview.enabled?()=>preview.discover():openGeneralShowcase?()=>{returnToMain();openGeneralShowcase();}:undefined,
    onCartPress:preview.enabled?preview.openCart:openGeneralCart?()=>{returnToMain();openGeneralCart();}:undefined,
    previewCartCount:preview.enabled?preview.cartCount:generalCartCount,dockIndicators};
  const[scrollLocked,setScrollLocked]=useState(false),p=useRef(new Animated.Value(0)).current;
  const [marketEntryOpen,setMarketEntryOpen]=useState(false);
  const [searchHeaderHeight,setSearchHeaderHeight]=useState(55);
  // Keep the independent Favs rail geometry intact; normal Home feeds scroll behind the search row.
  const searchOverlap=followingActive||liveFollowingActive?0:searchHeaderHeight;
  const [unavailableShortcut,setUnavailableShortcut]=useState<HomeFeatureShortcut|null>(null);
  const entryGate=useHomeFeatureEntry(goodiesEntryOwner,goodiesEntryScope,offline,__DEV__,setUnavailableShortcut);
  useLayoutEffect(()=>setUnavailableShortcut(null),[goodiesEntryScope]);
  const closeFeatureNotice=()=>{entryGate.close();setUnavailableShortcut(null);};
  const closeChannelHub=()=>{closeFeatureNotice();shortcut.close();setDirectoryScope(undefined);};
  const openChannelHub=()=>{
    if(preview.enabled||showingMe||entryActive||resultsActive||captureActive||marketEntryOpen)return;
    if(!marketId||!goodiesEntryOwner||!goodiesEntryScope){setMarketEntryOpen(true);return;}
    setDirectoryScope(directoryIdentity);
  };
  const directoryAvailable:ChannelFeature[]=[];
  const directoryCallbacks:Partial<Record<ChannelFeature,(()=>void)|undefined>>={goodies:openGoodies,woulib:onWoulibPress,services:onServicesPress,konsoliss:onKonsolissPress,stayz:onStayzPress,flyz:onFlyzPress,habita:onHabitaPress,rideza:onRidezaPress,frenzies:onFrenziesPress,artsLits:onArtsLitsPress,gatherz:onGatherzPress,glowz:onGlowzPress,prezo:onPrezoPress,bidz:onBidzPress};
  for(const feature of Object.keys(directoryCallbacks) as ChannelFeature[])if(typeof directoryCallbacks[feature]==='function')directoryAvailable.push(feature);
  const onDirectoryQuick=(action:Exclude<QuickMenuAction,'dark'>)=>{
    closeChannelHub();
    if(action==='home')return;
    if(action==='orders'||action==='saved'){
      if(generalReady)openGeneral({kind:action});else Alert.alert('General shopping','Connect to an available shopping market to continue.');
    }else if(action==='messages'&&onMessagesPress)onMessagesPress();
    else onDirectoryAction?.(action);
  };
  const onHomePull=(action:Exclude<HomePullAction,'none'>):boolean=>{
    if(channel!=='forYou'||preview.enabled||showingMe||directoryOpen||scrollLocked||entryActive||resultsActive||captureActive||marketEntryOpen||unavailableShortcut||entryGate.entry||shortcut.state==='loading')return false;
    if(action==='hub'){openChannelHub();return !!marketId&&!!goodiesEntryOwner&&!!goodiesEntryScope;}
    if(offline||!marketId||!goodiesEntryOwner||homeRefreshRequest.current||activeController.retryBlocked||home.presentationStatus==='refreshing')return false;
    const refresh=generalFeedRefresh.current;
    if(!refresh&&!activeController.refresh&&!activeController.retry)return false;
    const token=Symbol('home-pull-refresh');homeRefreshRequest.current=token;setHomeRefreshing(true);setHomeCataloguePending(true);
    home.retryPresentation();
    (activeController.refresh??activeController.retry)?.();
    if(activeController!==channelController)channelController.refresh?.();
    const task=refresh?.()??Promise.resolve(true);
    void task.finally(()=>{if(homeRefreshRequest.current===token)setHomeCataloguePending(false);}).catch(()=>undefined);
    return true;
  };
  useLayoutEffect(()=>{
    if(!homeRefreshing||homeCataloguePending||home.presentationStatus==='refreshing'||home.presentationStatus==='loading'||['initialLoading','refreshing','loadingMore'].includes(activeController.resource.status))return;
    homeRefreshRequest.current=null;setHomeRefreshing(false);
  },[homeRefreshing,homeCataloguePending,home.presentationStatus,activeController.resource.status]);
  useLayoutEffect(()=>{
    if(!homeRefreshing)return;
    const token=homeRefreshRequest.current;
    const watchdog=setTimeout(()=>{
      if(homeRefreshRequest.current===token){homeRefreshRequest.current=null;setHomeCataloguePending(false);setHomeRefreshing(false);}
    },15000);
    return()=>clearTimeout(watchdog);
  },[homeRefreshing]);
  const onCategoryPress=(label:string)=>{
    if(label==='More'){openChannelHub();return;}
    if(label==='Goodies'){closeFeatureNotice();onGoodiesPress();return;}
    shortcut.close();
    dispatchHomeFeatureShortcut(label,__DEV__,{woulib:onWoulibPress,services:onServicesPress,konsoliss:onKonsolissPress,stayz:onStayzPress,flyz:onFlyzPress,habita:onHabitaPress,rideza:onRidezaPress,frenzies:onFrenziesPress,artsLits:onArtsLitsPress,gatherz:onGatherzPress,glowz:onGlowzPress,prezo:onPrezoPress,bidz:onBidzPress},setUnavailableShortcut,(entry,onOpen)=>{void entryGate.press(entry,()=>{recordDirectoryLaunch(entry.feature);onOpen();});});
  };
  const renderHomeFeed=(catalogue?:React.ReactNode)=><HomeFeed channel={channel} dark={dark} context={{scope,marketId:loginMarket?.status==='ready'?loginMarket.marketId:undefined}} resource={activeController.resource} onRetryChannel={activeController.retry} onRefreshChannel={activeController.refresh} retryBlocked={activeController.retryBlocked} marketStatus={loginMarket?.status} offline={offline} presentationStatus={home.presentationStatus} onRetryPresentation={home.retryPresentation} onChooseMarket={()=>setMarketEntryOpen(true)} onRetryMarket={onMarketRetry} onExplore={visibleHomeChannels(order).some(row=>row.id==='forYou')?()=>onChannelPress('forYou'):undefined} additionalResults={stayzCards} catalogue={catalogue}>{goodCards}</HomeFeed>;
  return <HomeCtx.Provider value={home}><ProfilePreviewProvider scope={JSON.stringify([scope,goodiesEntryScope])} recognition={wishRecognition(preview.wishSession,WISH_ME)} wishModel={preview}>
    {renderMe?renderMe(meDock):<>
    <View style={{flex:1}} onLayout={event=>setHomeHeight(event.nativeEvent.layout.height)}>
    <View pointerEvents={directoryOpen?'none':'auto'} accessibilityElementsHidden={directoryOpen} importantForAccessibility={directoryOpen?'no-hide-descendants':'auto'} style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#fff'}}>
    <StatusBar style={dark?'light':'dark'}/>
    <MainTabSelector onLocationPress={()=>setMarketEntryOpen(true)} channel={channel} onChannelPress={onChannelPress}/>
    <View testID="home-search-overlay" pointerEvents="box-none" onLayout={event=>setSearchHeaderHeight(event.nativeEvent.layout.height)} style={{paddingTop:8,zIndex:2}}>
    <View pointerEvents="box-none" style={{marginHorizontal:12}}>
    <SearchBar key={JSON.stringify([scope,loginMarket?.status==='ready'?loginMarket.marketId:null])} onOpen={preview.enabled?undefined:()=>openSearchEntry()} onSearch={preview.enabled?preview.searchResults:openSearch} marketId={preview.enabled||offline?undefined:marketId}
      history={preview.enabled?undefined:history} onClearHistory={clear}
      onScan={()=>setCapture({scope:searchScope,mode:'scan'})} onCamera={openVisualCapture}/>
    </View>
    {homeDesignPreviewAvailable()&&!preview.enabled&&!liveFollowingActive?<HomePreviewModeBar model={preview}/>:null}
    </View>
    <View testID="home-feed-under-search" style={{flex:followingActive||liveFollowingActive?0:1,minHeight:0,marginTop:-searchOverlap}}>
    <HomeChannelScrollView persistKey={addressBookOwner&&marketId&&!preview.enabled?continuityKey(addressBookOwner,marketId,'home-offsets'):undefined} scope={homeScrollScope(scope,loginMarket?.status==='ready'?loginMarket.marketId:undefined)+(preview.enabled?':design-preview':'')} channel={channel} scrollEnabled={!scrollLocked} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingTop:searchOverlap,paddingBottom:105}} suspended={followingActive||liveFollowingActive} topRequest={homeTopRequest} pull={!preview.enabled&&channel==='forYou'?{enabled:!offline&&!directoryOpen&&!scrollLocked&&!entryActive&&!resultsActive&&!captureActive&&!marketEntryOpen&&!unavailableShortcut&&!entryGate.entry&&shortcut.state!=='loading'&&!!marketId&&!!goodiesEntryOwner&&!!goodiesEntryScope,refreshing:homeRefreshing,onAction:onHomePull,motion:homePullMotion,externalCurtain:true}:undefined} onNearEnd={!preview.enabled&&channel==='forYou'?()=>generalFeedPager.current?.():undefined}>
    <HomeCarouselStage
      carousel={<MainDragCarousel p={p} onDragActive={setScrollLocked} onCategoryPress={onCategoryPress}/>}
      teaser={preview.enabled?<PreviewHomeTeaser p={p} onProduct={preview.openProduct} onStory={preview.story}/>:home.eligibility?.teaser?<TeaserRow p={p}/>:<HomeNeutralTeaser dark={dark} p={p} copy={home.copy}/>}
    />
    {preview.enabled?<PreviewHomeBanner onStory={preview.story} onCategory={preview.category}/>:home.eligibility?.banner?<View style={{marginHorizontal:6,marginTop:6}}>
    <MainPromoBanner/>
    </View>:<HomeNeutralBanner dark={dark} copy={home.copy}/>}
    {homeDesignPreviewAvailable()&&preview.enabled?<HomePreviewModeBar model={preview}/>:null}
    {preview.enabled?<DiscoveryPreviewFeed channel={channel} favorites={preview.favorites} onProduct={preview.openProduct} onDiscover={preview.discover} onCategory={preview.category} onStory={preview.story} onSearch={preview.search} onCart={preview.openCart} cartCount={preview.cartCount} filters={preview.feedFilters} onFiltersChange={preview.setFeedFilters}/>:!offline&&marketId&&addressBookOwner?
    <GeneralShopping key={marketId+':'+addressBookOwner} marketId={marketId} ownerId={addressBookOwner} dark={dark}
      showFeed={channel==='forYou'} showFavorites={false} feedPager={generalFeedPager} feedRefresh={generalFeedRefresh} onSearch={record} searchHistory={history}
      onRootClose={returnFromSearchProduct} onHomeExit={()=>{searchReturn.current=undefined;clearTimeout(searchTransition.current);}}
      request={generalRequest?.scope===searchScope?generalRequest.value:undefined}
      cartHost={{onMessages:onMessagesPress,onMe:onMePress,onHome:returnToMain,dockIndicators}} onDirectoryAction={onDirectoryAction}
      onCartCount={count=>setGeneralCart(previous=>previous?.scope===searchScope&&previous.count===count?previous:{scope:searchScope,count})}
      onRequestHandled={()=>setGeneralRequest(undefined)}
      onAvailability={enabled=>setGeneralStatus(previous=>previous?.scope===searchScope&&previous.enabled===enabled?previous:{scope:searchScope,enabled})}
      renderFeed={renderHomeFeed}/>:renderHomeFeed(channel==='forYou'&&!offline&&loginMarket?.status==='loading'?<GeneralFeedLoading/>:undefined)}
    </HomeChannelScrollView>
    </View>
    {followingMounted?<View key={followingScope} testID="following-body-slot" pointerEvents={followingActive?'auto':'none'} accessibilityElementsHidden={!followingActive} importantForAccessibility={followingActive?'auto':'no-hide-descendants'} style={{flex:1,minHeight:0,display:followingActive?'flex':'none'}}>
      <PreviewFollowingFeed ref={followingRef} model={preview} active={followingActive} memberUserId={goodiesEntryOwner} onDepthChange={setFollowingDeep} onExitPreview={preview.toggleEnabled}/>
    </View>:null}
    {liveFollowingActive&&!offline&&marketId&&addressBookOwner?<View style={{height:0}}>
     <GeneralShopping key={'favs:'+marketId+':'+addressBookOwner} marketId={marketId} ownerId={addressBookOwner} dark={dark}
      showFeed={false} showFavorites={false} favsHost feedPager={generalFeedPager} onSearch={record} searchHistory={history}
      onRootClose={returnFromSearchProduct} onHomeExit={()=>{searchReturn.current=undefined;clearTimeout(searchTransition.current);onChannelPress('forYou');}}
      request={generalRequest?.scope===searchScope?generalRequest.value:undefined}
      cartHost={{onMessages:onMessagesPress,onMe:onMePress,onHome:returnToMain,dockIndicators}} onDirectoryAction={onDirectoryAction}
      onCartCount={count=>setGeneralCart(previous=>previous?.scope===searchScope&&previous.count===count?previous:{scope:searchScope,count})}
      onRequestHandled={()=>setGeneralRequest(undefined)}
      onAvailability={enabled=>setGeneralStatus(previous=>previous?.scope===searchScope&&previous.enabled===enabled?previous:{scope:searchScope,enabled})}
      renderFeed={()=>null}/>
    </View>:null}
    {liveFollowingMounted?<View key={liveFollowingScope} testID="general-following-body-slot" pointerEvents={liveFollowingActive?'auto':'none'} accessibilityElementsHidden={!liveFollowingActive} importantForAccessibility={liveFollowingActive?'auto':'no-hide-descendants'} style={{flex:1,minHeight:0,display:liveFollowingActive?'flex':'none'}}>
      <GeneralLiveTypographyContext.Provider value={true}><GeneralFollowingFeed ref={liveFollowingRef} active={liveFollowingActive} marketId={marketId} ownerId={addressBookOwner} offline={offline} revision={liveFollowingRevision} onDepthChange={setLiveFollowingDeep} onRequest={request=>openGeneral(request)} onExplore={()=>onChannelPress('forYou')} onChooseMarket={()=>setMarketEntryOpen(true)}/></GeneralLiveTypographyContext.Provider>
    </View>:null}
    {liveFollowingActive&&liveFollowingDeep?<PreviewReturnTopButton testID="general-following-return-top" bottom={101} onPress={()=>liveFollowingRef.current?.returnToTop()}/>:null}
    {followingActive&&followingDeep?<PreviewReturnTopButton testID="following-return-top" bottom={101} onPress={()=>followingRef.current?.returnToTop()}/>:null}
    <View pointerEvents="box-none" style={{position:'absolute',left:8,right:23,bottom:102,height:40}}>
    {!preview.enabled&&!liveFollowingActive&&home.eligibility?.popup?<MainPromoPopup/>:null}
    </View>
    <View style={bottomNavFullWidthAnchor}>
    <BottomNav indicators={dockIndicators} onHomePress={onHomePress} onMePress={onMePress} onMessagesPress={onMessagesPress} onShowcasePress={preview.enabled?()=>preview.discover():openGeneralShowcase} onCartPress={preview.enabled?preview.openCart:openGeneralCart} previewCartCount={preview.enabled?preview.cartCount:generalCartCount}/>
    </View>
    </View>
    {directoryEligible&&(channel==='forYou'||directoryOpen)?<HomePullCurtain motion={homePullMotion} open={directoryOpen} height={homeHeight} headerHeight={100+searchHeaderHeight}><HomeDirectoryLayer key={directoryIdentity} visible={directoryOpen} registry={directoryRegistry} offline={offline} available={directoryAvailable} preferences={directoryPreferences} onClose={closeChannelHub} onFeature={feature=>onCategoryPress(featureLabel(feature))} onQuick={onDirectoryQuick} launching={!!entryGate.entry||shortcut.state==='loading'} onCancelLaunch={()=>{closeFeatureNotice();shortcut.close();}}/></HomePullCurtain>:null}
    </View>
    <MarketEntryNotice visible={marketEntryOpen} onClose={()=>setMarketEntryOpen(false)} loginMarket={loginMarket} onMarketConfirmed={onMarketConfirmed} onMarketRetry={onMarketRetry} copy={home.copy}/>
    <Modal transparent visible={shortcut.state!=='idle' && shortcut.state!=='allowed' && shortcut.state!=='loading'} animationType="fade" onRequestClose={shortcut.close}>
      <GoodiesShortcutNotice state={shortcut.state} copy={home.copy} onClose={shortcut.close} onRetry={onGoodiesPress} onHistory={goodiesEntryOwner&&goodiesEntryScope&&onGoodiesHistoryPress ? ()=>{shortcut.close();onGoodiesHistoryPress();} : undefined}/>
    </Modal>
    <Modal transparent visible={unavailableShortcut!==null} animationType="fade" onRequestClose={closeFeatureNotice}>
      {unavailableShortcut?<HomeFeatureShortcutNotice entry={unavailableShortcut} copy={home.copy} onClose={closeFeatureNotice}/>:null}
    </Modal>
    {entryActive||resultsActive||captureActive?<Modal visible transparent={captureActive&&capture?.mode==='photo'} animationType="slide" onRequestClose={()=>{if(!captureActive&&resultsActive&&searchResultsBack.current?.())return;closeSearch();}}>
     {captureActive&&capture?<HomeSearchCapture key={searchScope+':'+searchOwner+':'+capture.mode+':'+(capture.resume?'resume':capture.initialPhoto?'replay':capture.initialAsset?'selected':'options')} embedded mode={capture.mode} marketId={marketId} ownerId={addressBookOwner??undefined} offline={offline}
      initialAsset={capture.initialAsset} initialPhoto={capture.initialPhoto} initialResume={capture.resume} onRememberPhoto={photoHistory.remember}
      onClose={closeSearch} onOpen={searchGoodies} onOpenGeneral={addressBookOwner?(product,resume)=>searchProduct(product,'product',resume):undefined} onOpenGeneralShop={addressBookOwner?(product,resume)=>searchProduct(product,'shop',resume):undefined}/>:
      resultsActive&&search?<HomeSearchResults readCache={liveSearchCache} key={searchScope+':'+search.query} embedded preferences={search.preferences} onPreferencesChange={preferences=>{if(latestSearch.current?.query===search.query&&latestSearch.current.scope===searchScope)latestSearch.current={...latestSearch.current,preferences};setSearch(previous=>previous?.query===search.query&&previous.scope===searchScope?{...previous,preferences}:previous);}} guide={search.guide} query={search.query} marketId={marketId} owner={searchOwner??undefined} onPhoto={openSearchLibrary} onGuideChange={visible=>setSearch(previous=>previous?{...previous,guide:visible}:previous)} registerBack={callback=>{searchResultsBack.current=callback;}} onSearch={(term,showGuide)=>openSearch(term,showGuide)}
       offline={offline} scope={scope} onMenuUniversal={onDirectoryAction?action=>{closeSearchFlow();onDirectoryAction(action);}:undefined} onMenuHome={()=>{closeSearchFlow();returnToMain();}} onMenuMessages={onMessagesPress?()=>{closeSearchFlow();onMessagesPress();}:undefined} onMenuMe={onMePress?()=>{closeSearchFlow();onMePress();}:undefined} onMenuCart={openGeneralCart?()=>{closeSearchFlow();clearTimeout(searchTransition.current);searchTransition.current=setTimeout(()=>{if(currentSearchScope.current===searchScope)openGeneralCart();},Platform.OS==='ios'?400:100);}:undefined} onMenuOrders={addressBookOwner&&!offline?()=>{closeSearchFlow();clearTimeout(searchTransition.current);searchTransition.current=setTimeout(()=>{if(currentSearchScope.current===searchScope)openGeneral({kind:'orders'});},Platform.OS==='ios'?400:100);}:undefined} onClose={closeSearch} onEditSearch={editSearch} onOpen={searchGoodies} onOpenStayz={searchStayz}
       onOpenGeneral={addressBookOwner?searchProduct:undefined} onOpenGeneralShop={addressBookOwner?product=>searchProduct(product,'shop'):undefined}/>:
      entryActive&&searchEntry?<HomeSearchEntry readCache={liveSearchCache} key={searchScope+':'+searchEntry.query} owner={searchOwner??undefined} marketId={marketId} offline={offline}
       initialQuery={searchEntry.query} history={history} photos={photoHistory.photos} onBack={closeSearch} onSearch={openSearch} onGuide={query=>openSearch(query,true)}
       onCapture={openSearchLibrary}
       onPhoto={replayPhoto} onProduct={searchProduct} onShop={product=>searchProduct(product,'shop')} onClearHistory={()=>{clear();photoHistory.clear();}} onRemoveText={remove} onRemovePhoto={photoHistory.remove}/>:null}
    </Modal>:null}
    </>}
    {showingMe&&meFootprintScope===searchScope&&!offline&&marketId&&addressBookOwner?<View style={{height:0}}>
     <GeneralShopping key={'me-footprints:'+searchScope} marketId={marketId} ownerId={addressBookOwner} dark={dark}
      showFeed={false} footprintsHost featureChannels={{scope:directoryIdentity,offline,available:directoryAvailable.filter(isFootprintFeature),onLaunch:(feature,itemId)=>{const open=directoryCallbacks[feature];if(!open)return;if(itemId&&onFootprintsFeatureLaunch){onFootprintsFeatureLaunch(feature,itemId);return;}onFootprintsFeatureLaunch?.(feature);recordDirectoryLaunch(feature);open();}}} feedPager={generalFeedPager} onSearch={record} searchHistory={history}
      request={generalRequest?.scope===searchScope?generalRequest.value:undefined}
      onRequestHandled={()=>setGeneralRequest(undefined)}
      onAvailability={()=>{}} onExit={()=>setMeFootprintScope(undefined)}
      onHomeExit={()=>{setMeFootprintScope(undefined);returnToMain();}}
      cartHost={{onMessages:onMessagesPress,onMe:()=>setMeFootprintScope(undefined),onHome:returnToMain,dockIndicators}} onDirectoryAction={onDirectoryAction}
      renderFeed={()=>null}/>
    </View>:null}
    <HomePreviewJourney model={preview} cartHost={{onMessages:onMessagesPress,onMe:onMePress,onHome:returnToMain,dockIndicators}}/>
    </ProfilePreviewProvider></HomeCtx.Provider>}

