import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK,useMainStyles} from '../../../shared/appearance/mainStyles';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useHome } from './HomeContentContext';
import { MAGENTA } from './homeConstants';
import { useHomeSloganStyle } from '../../../lib/useHomeSloganStyle';
import { HomeSloganCarousel } from '../../../lib/HomeSloganCarousel';
import { s as lightStyles } from './homeStyles';
import { HomeSearchInput } from '../../../lib/HomeSearchInput';
import { readHomeSearch, validHomeSearchQuery } from '../../../lib/homeSearch';
import { goodiesDiscoveryRpc } from '../../../lib/goodiesDiscoveryRpc';

type Props = {
  onOpen?: () => void;
  onSearch?: (query: string) => void;
  marketId?: string;
  history?: readonly string[];
  trending?: readonly string[];
  onClearHistory?: () => void;
  onScan?: () => void;
  onCamera?: () => void;
};

export function SearchBar({onOpen,onSearch,marketId,history=[],trending=[],onClearHistory,onScan,onCamera}:Props={}) {
  const {copy:h}=useHome();
  const sloganStyle=useHomeSloganStyle();const {dark}=useMainAppearance();const s=useMainStyles(lightStyles);
  const [query,setQuery]=useState('');
  const [focused,setFocused]=useState(false);
  const blur=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const focusChanged=(value:boolean)=>{
    clearTimeout(blur.current);
    if(value)setFocused(true);
    else blur.current=setTimeout(()=>setFocused(false),180);
  };
  useEffect(()=>()=>clearTimeout(blur.current),[]);

  const [popular,setPopular]=useState<{market:string;items:string[]}>();
  const [matches,setMatches]=useState<{query:string; items:string[]}>();
  useEffect(()=>{
    const text=query.trim();
    if(!marketId||!focused||Array.from(text).length<2||!validHomeSearchQuery(text))return;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      void readHomeSearch(goodiesDiscoveryRpc,marketId,text,controller.signal,{limit:5}).then(page=>{
        if(!controller.signal.aborted) setMatches({query,items:[...new Set(page.entries.map(entry=>entry.listing.title))]});
      }).catch(()=>{ if(!controller.signal.aborted) setMatches({query,items:[]}); });
    },350);
    const deadline=setTimeout(()=>controller.abort(),5000);
    return()=>{clearTimeout(timer);clearTimeout(deadline);controller.abort();};
  },[marketId,focused,query]);

  useEffect(()=>{
    if(!marketId||!focused)return;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),5000);
    void goodiesDiscoveryRpc('wantiss_search_trending_v1',{p_market:marketId},controller.signal).then(({data})=>{
      if(!controller.signal.aborted&&Array.isArray(data))setPopular({market:marketId,items:data.filter((item):item is string=>typeof item==='string'&&validHomeSearchQuery(item)).slice(0,5)});
    }).catch(()=>{}).finally(()=>clearTimeout(timeout));
    return()=>{controller.abort();clearTimeout(timeout);};
  },[focused,marketId]);
  const submit=(value:string)=>{clearTimeout(blur.current);setFocused(false);onSearch?.(value);};
  const items=focused&&query.trim()&&matches?.query===query?matches.items:[];
  const showRecent=focused&&!query.trim()&&history.length>0;
  const trendItems=popular?.market===marketId?popular?.items??trending:trending;
  const showTrending=focused&&!query.trim()&&trendItems.length>0;
  const choices=(values:readonly string[],label:string)=><View accessibilityLabel={label}>
    {values.map(value=><Pressable key={value} accessibilityRole="button" onPress={()=>submit(value)}
      style={{paddingHorizontal:8,paddingVertical:10}}><Text style={{color:dark?MAIN_DARK.ink:'#2A1824'}} numberOfLines={1}>{value}</Text></Pressable>)}
  </View>;
  return <View>
    <HomeSearchInput copy={h} onOpen={onOpen} onSearch={onSearch?submit:undefined} onQueryChange={setQuery}
      onFocusChange={focusChanged} onScan={onScan} onCamera={onCamera}
      slogan={<HomeSloganCarousel slogans={[h.slogan_2,h.slogan_3,h.slogan_1]} sloganStyle={dark?{...sloganStyle,color:MAIN_DARK.ink}:sloganStyle}/>}
      scan={<MaterialCommunityIcons name="line-scan" size={30} color={MAGENTA}/>}
      camera={<MaterialCommunityIcons name="camera-outline" size={25} color="rgba(136,136,142,0.635)"/>}
      barStyle={[s.search,{backgroundColor:dark?MAIN_DARK.background:'#fff'}]} inputStyle={[s.searchInput,{fontStyle:'normal'}]} buttonStyle={s.searchBtn} buttonTextStyle={s.searchBtnText}/>
    {items.length>0||showRecent||showTrending?<View style={{backgroundColor:dark?MAIN_DARK.background:'#fff',borderBottomLeftRadius:10,borderBottomRightRadius:10}}>
    {!!items.length&&choices(items,'Search suggestions')}
    {showRecent?<View><Text style={{color:dark?MAIN_DARK.accent:MAGENTA,padding:8}}>Recent searches</Text>{choices(history,'Recent searches')}
      <Pressable accessibilityRole="button" onPress={onClearHistory} style={{padding:8}}><Text style={{color:dark?MAIN_DARK.accent:MAGENTA}}>Clear history</Text></Pressable></View>:null}
    {showTrending?<View><Text style={{color:dark?MAIN_DARK.accent:MAGENTA,padding:8}}>Trending searches</Text>{choices(trendItems,'Trending searches')}</View>:null}
    </View>:null}
  </View>;
}
