import React,{useMemo,useState} from 'react';
import {ActivityIndicator,FlatList,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {Image} from 'expo-image';
import {categoryName,searchGeneralCategories,useGeneralCategories,type GeneralCategory} from '../../../lib/generalCategories';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {useGeneralCover} from './GeneralCoverMedia';
import {MAGENTA} from './homeConstants';

const copy={
 en:{title:'Categories',search:'Search categories',all:'See all',empty:'No categories found.',retry:'Retry',error:'Categories could not load.',back:'Back',cart:'Cart'},
 fr:{title:'Catégories',search:'Rechercher une catégorie',all:'Tout voir',empty:'Aucune catégorie trouvée.',retry:'Réessayer',error:'Impossible de charger les catégories.',back:'Retour',cart:'Panier'},
 ht:{title:'Kategori',search:'Chèche kategori',all:'Wè tout',empty:'Pa gen kategori.',retry:'Eseye ankò',error:'Kategori yo pa t chaje.',back:'Retounen',cart:'Panye'},
};
function Cover({marketId,id,color}:{marketId:string;id:string;color:string}){
 const cover=useGeneralCover(marketId,id);
 const [failed,setFailed]=useState<string>();
 return cover?.url&&cover.url!==failed?<Image source={{uri:cover.url}} contentFit="contain" onError={()=>setFailed(cover.url??undefined)} style={{width:'100%',height:'100%'}}/>:<MaterialCommunityIcons name="shape-outline" size={26} color={color}/>;
}
export function GeneralCategoryBrowser({marketId,ownerId,dark,onBack,onCart,onResults}:{marketId:string;ownerId:string;dark:boolean;onBack:()=>void;onCart?:()=>void;onResults:(node:GeneralCategory)=>void}){
 const data=useGeneralCategories(marketId,ownerId),{locale}=useWantissLanguage(),c=copy[locale as keyof typeof copy]??copy.en;
 const ink=dark?'#fff':'#242424',mut=dark?'#aaa':'#777',surface=dark?'#1c1c1c':'#fff',rail=dark?'#282828':'#f5f5f5',line=dark?'#393939':'#e8e8e8';
 const [rootId,setRootId]=useState<string>(),[nodeId,setNodeId]=useState<string>(),[query,setQuery]=useState('');
 const roots=data.index.children.get(null)??[],root=roots.find(n=>n.id===rootId)??roots[0];
 const node=nodeId?data.index.byId.get(nodeId):undefined;
 const selected=node&&root&&data.index.path(node.id)[0]?.id===root.id?node:root;
 const children=selected?data.index.children.get(selected.id)??[]:[];
 const results=useMemo(()=>searchGeneralCategories(data.rows??[],query,locale).slice(0,100),[data.rows,query,locale]);
 const choose=(n:GeneralCategory)=>{if(n.is_leaf){onResults(n);return;}const path=data.index.path(n.id);setRootId(path[0]?.id);setNodeId(n.id);setQuery('');};
 const button=(n:GeneralCategory)=><Pressable key={n.id} accessibilityRole="button" onPress={()=>choose(n)} style={{width:'33.333%',alignItems:'center',padding:4,gap:4}}>
  <View style={{width:'100%',aspectRatio:1,backgroundColor:rail,borderRadius:8,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
   {n.cover_product_id?<Cover marketId={marketId} id={n.cover_product_id} color={mut}/>:<MaterialCommunityIcons name="shape-outline" size={26} color={mut}/>}
  </View><Text style={{fontSize:11,color:ink,textAlign:'center'}}>{categoryName(n,locale)}</Text>
 </Pressable>;
 const seeAll=(n:GeneralCategory)=><Pressable accessibilityRole="button" onPress={()=>onResults(n)} hitSlop={8}><Text style={{fontSize:12,color:MAGENTA,fontWeight:'600'}}>{c.all} ›</Text></Pressable>;
 return <SafeAreaView style={{flex:1,backgroundColor:surface}} testID="general-category-browser">
  <View style={{flexDirection:'row',alignItems:'center',height:48,paddingHorizontal:12,gap:10}}>
   <Pressable accessibilityRole="button" accessibilityLabel={c.back} onPress={onBack} hitSlop={12}><MaterialCommunityIcons name="chevron-left" size={26} color={ink}/></Pressable>
   <Text style={{flex:1,fontSize:17,fontWeight:'600',color:ink}}>{c.title}</Text>
   {onCart?<Pressable accessibilityRole="button" accessibilityLabel={c.cart} onPress={onCart} hitSlop={12}><MaterialCommunityIcons name="cart-outline" size={23} color={ink}/></Pressable>:null}
  </View>
  <View style={{marginHorizontal:12,marginVertical:6,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,backgroundColor:rail,borderRadius:18,minHeight:38}}>
   <MaterialCommunityIcons name="magnify" size={20} color={mut}/>
   <TextInput value={query} onChangeText={setQuery} placeholder={c.search} placeholderTextColor={mut} accessibilityLabel={c.search} autoCorrect={false} style={{flex:1,color:ink,fontSize:13}}/>
   {query?<Pressable onPress={()=>setQuery('')} accessibilityLabel="Clear" accessibilityRole="button"><MaterialCommunityIcons name="close" size={18} color={mut}/></Pressable>:null}
  </View>
  {data.loading&&!data.rows?<ActivityIndicator style={{margin:24}} color={MAGENTA}/>:null}
  {data.error?<Pressable accessibilityRole="button" onPress={data.retry} style={{padding:12}}><Text style={{color:MAGENTA}}>{c.error} {c.retry}</Text></Pressable>:null}
  {data.rows?query.trim()?<FlatList data={results} refreshing={data.loading} onRefresh={data.retry} keyExtractor={n=>n.id} keyboardShouldPersistTaps="handled" ListEmptyComponent={<Text style={{padding:16,color:mut}}>{c.empty}</Text>} renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>choose(item)} style={{padding:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:line}}><Text style={{color:ink,fontWeight:'600'}}>{categoryName(item,locale)}</Text><Text style={{color:mut,fontSize:11}}>{data.index.path(item.id).map(n=>categoryName(n,locale)).join(' › ')}</Text></Pressable>}/>:
   <View style={{flex:1,flexDirection:'row',borderTopWidth:StyleSheet.hairlineWidth,borderColor:line}}>
    <ScrollView style={{width:'29%',flexGrow:0,backgroundColor:rail}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
     {roots.map(n=><Pressable key={n.id} accessibilityRole="button" accessibilityState={{selected:n.id===root?.id}} onPress={()=>{setRootId(n.id);setNodeId(undefined);}} style={{paddingVertical:14,paddingHorizontal:10,backgroundColor:n.id===root?.id?surface:rail,borderLeftWidth:2,borderLeftColor:n.id===root?.id?MAGENTA:'transparent'}}><Text style={{fontSize:12,color:n.id===root?.id?MAGENTA:ink,fontWeight:n.id===root?.id?'600':'400'}}>{categoryName(n,locale)}</Text></Pressable>)}
    </ScrollView>
    <ScrollView key={selected?.id??'empty'} style={{flex:1}} refreshControl={<RefreshControl refreshing={data.loading} onRefresh={data.retry} tintColor={MAGENTA}/>} contentContainerStyle={{padding:10,paddingBottom:24,gap:12}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
     {selected?<>
      {selected.id!==root?.id?<Pressable onPress={()=>setNodeId(selected.parent_id??undefined)} accessibilityRole="button"><Text style={{color:MAGENTA,fontSize:12}}>‹ {categoryName(data.index.byId.get(selected.parent_id??'')??root!,locale)}</Text></Pressable>:null}
      <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Text style={{flex:1,fontSize:15,fontWeight:'600',color:ink}}>{categoryName(selected,locale)}</Text>{seeAll(selected)}</View>
      {selected.id===root?.id?children.map(group=><View key={group.id} style={{gap:6}}>
       <View style={{flexDirection:'row',alignItems:'center',gap:5}}><Text style={{flex:1,fontSize:12,fontWeight:'600',color:ink}}>{categoryName(group,locale)}</Text>{seeAll(group)}</View>
       <View style={{flexDirection:'row',flexWrap:'wrap'}}>{(data.index.children.get(group.id)??[group]).map(button)}</View>
      </View>):<View style={{flexDirection:'row',flexWrap:'wrap'}}>{children.map(button)}</View>}
     </>:<Text style={{color:mut}}>{c.empty}</Text>}
    </ScrollView>
   </View>:null}
 </SafeAreaView>;
}
