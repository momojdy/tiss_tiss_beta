import React,{useMemo,useState} from 'react';
import {ActivityIndicator,FlatList,Pressable,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {Image} from 'expo-image';
import {categoryName,searchGeneralCategories,useGeneralCategories,type GeneralCategory} from '../../../lib/generalCategories';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {useGeneralCover} from './GeneralCoverMedia';
import {MAGENTA} from './homeConstants';
import {useGeneralCategoryArt} from '../../../lib/generalCategoryArt';

const copy={
 en:{clear:'Clear search',title:'Categories',search:'Search categories',all:'See all',empty:'No categories found.',retry:'Retry',error:'Categories could not load.',back:'Back',cart:'Cart',more:'Next',previous:'Previous',artError:'Images could not load.'},
 fr:{clear:'Effacer la recherche',title:'Catégories',search:'Rechercher une catégorie',all:'Tout voir',empty:'Aucune catégorie trouvée.',retry:'Réessayer',error:'Impossible de charger les catégories.',back:'Retour',cart:'Panier',more:'Suivant',previous:'Précédent',artError:'Impossible de charger les images.'},
 ht:{clear:'Efase rechèch la',title:'Kategori',search:'Chèche kategori',all:'Wè tout',empty:'Pa gen kategori.',retry:'Eseye ankò',error:'Kategori yo pa t chaje.',back:'Retounen',cart:'Panye',more:'Pwochen',previous:'Anvan',artError:'Imaj yo pa t chaje.'},
 es:{clear:'Borrar búsqueda',title:'Categorías',search:'Buscar categorías',all:'Ver todo',empty:'No se encontraron categorías.',retry:'Reintentar',error:'No se pudieron cargar las categorías.',back:'Atrás',cart:'Carrito',more:'Siguiente',previous:'Anterior',artError:'No se pudieron cargar las imágenes.'},
 'zh-Hans':{clear:'清空搜索',title:'分类',search:'搜索分类',all:'查看全部',empty:'未找到分类。',retry:'重试',error:'无法加载分类。',back:'返回',cart:'购物车',more:'下一页',previous:'上一页',artError:'无法加载图片。'},
};
function Artwork({uri,color}:{uri?:string;color:string}){
 const [failed,setFailed]=useState<string>();
 return uri&&uri!==failed?<Image source={{uri}} contentFit="cover" onError={()=>setFailed(uri)} style={{width:'100%',height:'100%'}}/>:<MaterialCommunityIcons name="shape-outline" size={22} color={color}/>;
}
function Cover({marketId,id,color,fallback}:{marketId:string;id:string;color:string;fallback?:string}){
 const cover=useGeneralCover(marketId,id);
 const [failed,setFailed]=useState<string>();
 return cover?.url&&cover.url!==failed?<Image source={{uri:cover.url}} contentFit="contain" onError={()=>setFailed(cover.url??undefined)} style={{width:'100%',height:'100%'}}/>:<Artwork uri={fallback} color={color}/>;
}
function TileImage({node,marketId,uri,color}:{node:GeneralCategory;marketId:string;uri?:string;color:string}){
 // A browsing category owns its image. Product types may show a real
 // market-visible product directly classified in that type, never an ancestor's art.
 if(uri&&node.thumbnail_revision!=null)return <Artwork uri={uri} color={color}/>;
 return node.is_leaf&&node.cover_product_id?<Cover marketId={marketId} id={node.cover_product_id} color={color}/>:<Artwork uri={uri} color={color}/>;
}
export function GeneralCategoryBrowser({marketId,ownerId,dark,onBack,onCart,onResults}:{marketId:string;ownerId:string;dark:boolean;onBack:()=>void;onCart?:()=>void;onResults:(node:GeneralCategory)=>void}){
 const data=useGeneralCategories(marketId,ownerId),{locale}=useWantissLanguage(),c=copy[locale];
 const ink=dark?'#fff':'#242424',mut=dark?'#aaa':'#777',surface=dark?'#1c1c1c':'#fff',rail=dark?'#282828':'#f5f5f5',line=dark?'#393939':'#e8e8e8';
 const [rootId,setRootId]=useState<string>(),[nodeId,setNodeId]=useState<string>(),[query,setQuery]=useState(''),[searchPage,setSearchPage]=useState(0);
 const roots=data.index.children.get(null)??[],root=roots.find(n=>n.id===rootId)??roots[0];
 const node=nodeId?data.index.byId.get(nodeId):undefined;
 const selected=node&&root&&data.index.path(node.id)[0]?.id===root.id?node:root;
 const children=selected?data.index.children.get(selected.id)??[]:[];
 const results=useMemo(()=>searchGeneralCategories(data.rows??[],query,locale),[data.rows,query,locale]);
 const page=Math.min(searchPage,Math.max(0,Math.ceil(results.length/80)-1));
 const shown=results.slice(page*80,(page+1)*80);
 const visibleNodes=query.trim()?shown:[...roots,...(selected?[selected]:[]),...children,...(selected?.id===root?.id?children.flatMap(group=>data.index.children.get(group.id)??[]):[])];
 const art=useGeneralCategoryArt(visibleNodes,ownerId);
 const updateQuery=(value:string)=>{setQuery(value);setSearchPage(0);};
 const choose=(n:GeneralCategory)=>{if(n.is_leaf){onResults(n);return;}const path=data.index.path(n.id);setRootId(path[0]?.id);setNodeId(n.id);updateQuery('');};
 const button=(n:GeneralCategory)=><Pressable key={n.id} accessibilityRole="button" onPress={()=>choose(n)} style={{width:'33.333%',alignItems:'center',padding:4,gap:4}}>
  <View style={{width:'100%',aspectRatio:1,backgroundColor:rail,borderRadius:8,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
   <TileImage node={n} marketId={marketId} uri={art.uri(n)} color={mut}/>
  </View><Text style={{fontSize:11,color:ink,textAlign:'center'}}>{categoryName(n,locale)}</Text>
 </Pressable>;
 const seeAll=(n:GeneralCategory)=><Pressable accessibilityRole="button" onPress={()=>onResults(n)} hitSlop={8}><Text style={{fontSize:12,color:MAGENTA,fontWeight:'400'}}>{c.all} ›</Text></Pressable>;
 return <SafeAreaView style={{flex:1,backgroundColor:surface}} testID="general-category-browser">
  <View style={{flexDirection:'row',alignItems:'center',height:48,paddingHorizontal:12,gap:10}}>
   <Pressable accessibilityRole="button" accessibilityLabel={c.back} onPress={onBack} hitSlop={12}><MaterialCommunityIcons name="chevron-left" size={26} color={ink}/></Pressable>
   <Text style={{flex:1,fontSize:15,fontWeight:'400',color:ink}}>{c.title}</Text>
   {onCart?<Pressable accessibilityRole="button" accessibilityLabel={c.cart} onPress={onCart} hitSlop={12}><MaterialCommunityIcons name="cart-outline" size={23} color={ink}/></Pressable>:null}
  </View>
  <View style={{marginHorizontal:12,marginVertical:6,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,backgroundColor:rail,borderRadius:18,minHeight:38}}>
   <MaterialCommunityIcons name="magnify" size={20} color={mut}/>
   <TextInput value={query} onChangeText={updateQuery} placeholder={c.search} placeholderTextColor={mut} accessibilityLabel={c.search} autoCorrect={false} style={{flex:1,color:ink,fontSize:13}}/>
   {query?<Pressable onPress={()=>updateQuery('')} accessibilityLabel={c.clear} accessibilityRole="button"><MaterialCommunityIcons name="close" size={18} color={mut}/></Pressable>:null}
  </View>
  {data.loading&&!data.rows?<ActivityIndicator style={{margin:24}} color={MAGENTA}/>:null}
  {data.error?<Pressable accessibilityRole="button" onPress={data.retry} style={{padding:12}}><Text style={{color:MAGENTA}}>{c.error} {c.retry}</Text></Pressable>:null}
  {art.failed?<Pressable accessibilityRole="button" onPress={art.retry} style={{padding:8}}><Text style={{fontSize:11,color:mut}}>{c.artError} {c.retry}</Text></Pressable>:null}
  {data.rows?query.trim()?<FlatList key={String(page)} data={shown} refreshing={data.loading} onRefresh={data.retry} keyExtractor={n=>n.id} keyboardShouldPersistTaps="handled" ListEmptyComponent={<Text style={{padding:16,color:mut}}>{c.empty}</Text>} ListFooterComponent={results.length>80?<View style={{padding:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>{page>0?<Pressable onPress={()=>setSearchPage(page-1)} accessibilityRole="button"><Text style={{color:MAGENTA}}>{c.previous}</Text></Pressable>:<View/>}<Text style={{color:mut,fontSize:11}}>{page*80+1}–{page*80+shown.length}/{results.length}</Text>{(page+1)*80<results.length?<Pressable onPress={()=>setSearchPage(page+1)} accessibilityRole="button"><Text style={{color:MAGENTA}}>{c.more}</Text></Pressable>:<View/>}</View>:null} renderItem={({item})=><Pressable accessibilityRole="button" onPress={()=>choose(item)} style={{padding:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:line,flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:42,height:42,borderRadius:6,overflow:'hidden',backgroundColor:rail,alignItems:'center',justifyContent:'center'}}><TileImage node={item} marketId={marketId} uri={art.uri(item)} color={mut}/></View><View style={{flex:1}}><Text style={{color:ink,fontWeight:'400'}}>{categoryName(item,locale)}</Text><Text style={{color:mut,fontSize:11}}>{data.index.path(item.id).map(n=>categoryName(n,locale)).join(' › ')}</Text></View></Pressable>}/>:
   <View style={{flex:1,flexDirection:'row',borderTopWidth:StyleSheet.hairlineWidth,borderColor:line}}>
    <ScrollView style={{width:'29%',flexGrow:0,backgroundColor:rail}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
     {roots.map(n=><Pressable key={n.id} accessibilityRole="button" accessibilityState={{selected:n.id===root?.id}} onPress={()=>{setRootId(n.id);setNodeId(undefined);}} style={{paddingVertical:9,paddingHorizontal:8,gap:3,alignItems:'center',backgroundColor:n.id===root?.id?surface:rail,borderLeftWidth:2,borderLeftColor:n.id===root?.id?MAGENTA:'transparent'}}><View style={{width:34,height:34,borderRadius:6,overflow:'hidden',alignItems:'center',justifyContent:'center'}}><Artwork uri={art.uri(n)} color={mut}/></View><Text style={{fontSize:11,textAlign:'center',color:n.id===root?.id?MAGENTA:ink,fontWeight:'400'}}>{categoryName(n,locale)}</Text></Pressable>)}
    </ScrollView>
    <ScrollView key={selected?.id??'empty'} style={{flex:1}} refreshControl={<RefreshControl refreshing={data.loading} onRefresh={data.retry} tintColor={MAGENTA}/>} contentContainerStyle={{padding:10,paddingBottom:24,gap:12}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
     {selected?<>
      {selected.id!==root?.id?<Pressable onPress={()=>setNodeId(selected.parent_id??undefined)} accessibilityRole="button"><Text style={{color:MAGENTA,fontSize:12}}>‹ {categoryName(data.index.byId.get(selected.parent_id??'')??root!,locale)}</Text></Pressable>:null}
      <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Text style={{flex:1,fontSize:15,fontWeight:'400',color:ink}}>{categoryName(selected,locale)}</Text>{seeAll(selected)}</View>
      {selected.id===root?.id?children.map(group=><View key={group.id} style={{gap:6}}>
       <View style={{flexDirection:'row',alignItems:'center',gap:5}}><Pressable accessibilityRole="button" onPress={()=>choose(group)} style={{flex:1,flexDirection:'row',gap:6,alignItems:'center'}}><View style={{width:26,height:26,borderRadius:5,overflow:'hidden',alignItems:'center',justifyContent:'center'}}><Artwork uri={art.uri(group)} color={mut}/></View><Text style={{flex:1,fontSize:12,fontWeight:'400',color:ink}}>{categoryName(group,locale)} ›</Text></Pressable>{seeAll(group)}</View>
       <View style={{flexDirection:'row',flexWrap:'wrap'}}>{(data.index.children.get(group.id)??[group]).map(button)}</View>
      </View>):<View style={{flexDirection:'row',flexWrap:'wrap'}}>{children.map(button)}</View>}{!children.length?<Text style={{color:mut,fontSize:12}}>{c.empty}</Text>:null}
     </>:<Text style={{color:mut}}>{c.empty}</Text>}
    </ScrollView>
   </View>:null}
 </SafeAreaView>;
}
