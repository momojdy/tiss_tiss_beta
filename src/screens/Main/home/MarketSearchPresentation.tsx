import React from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {Image} from 'expo-image';
import type {GeneralProduct} from '../../../lib/generalCommerce';
import {generalMoney} from '../../../lib/generalCommerce';
import type {MarketSearchFilters,MarketSearchSort} from '../../../lib/marketSearch';
import {DEFAULT_MARKET_FILTERS} from '../../../lib/marketSearch';
import type {WantissLocale} from '../../../lib/locales';
import {useGeneralCover} from './GeneralCoverMedia';
import {MAGENTA,F_INTER} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

const copy={
 en:{menu:'More actions',menuMessages:'Messages',menuHome:'Home',menuMe:'Me',menuCart:'Cart',relevance:'Relevance',sales:'Sales',newest:'Newest',color:'Color',category:'Category',stock:'In stock',filter:'Filters',reset:'Reset',apply:'Apply',all:'All',shops:'Shops',grid:'Grid view',list:'List view',shop:'Visit shop',noFacet:'No options for these results',results:'Products',more:'Load more',unavailable:'Product search could not load',retry:'Retry',imageUnavailable:'Image unavailable'},
 fr:{menu:'Plus d’actions',menuMessages:'Messages',menuHome:'Accueil',menuMe:'Moi',menuCart:'Panier',relevance:'Pertinence',sales:'Ventes',newest:'Nouveautés',color:'Couleur',category:'Catégorie',stock:'En stock',filter:'Filtres',reset:'Réinitialiser',apply:'Appliquer',all:'Tout',shops:'Boutiques',grid:'Grille',list:'Liste',shop:'Visiter la boutique',noFacet:'Aucune option pour ces résultats',results:'Produits',more:'Voir plus',unavailable:'Recherche de produits indisponible',retry:'Réessayer',imageUnavailable:'Image indisponible'},
 ht:{menu:'Plis aksyon',menuMessages:'Mesaj',menuHome:'Akèy',menuMe:'Mwen',menuCart:'Panyen',relevance:'Rezilta ki pi bon',sales:'Lavant',newest:'Pi resan',color:'Koulè',category:'Kategori',stock:'Disponib',filter:'Filtè',reset:'Reyajiste',apply:'Aplike',all:'Tout',shops:'Boutik',grid:'Griy',list:'Lis',shop:'Vizite boutik',noFacet:'Pa gen opsyon pou rezilta sa yo',results:'Pwodwi',more:'Chaje plis',unavailable:'Rechèch pwodwi pa disponib',retry:'Eseye ankò',imageUnavailable:'Foto pa disponib'},
 es:{menu:'Más acciones',menuMessages:'Mensajes',menuHome:'Inicio',menuMe:'Yo',menuCart:'Carrito',relevance:'Relevancia',sales:'Ventas',newest:'Novedades',color:'Color',category:'Categoría',stock:'En stock',filter:'Filtros',reset:'Restablecer',apply:'Aplicar',all:'Todo',shops:'Tiendas',grid:'Cuadrícula',list:'Lista',shop:'Visitar tienda',noFacet:'Sin opciones para estos resultados',results:'Productos',more:'Ver más',unavailable:'No se pudo cargar la búsqueda',retry:'Reintentar',imageUnavailable:'Imagen no disponible'},
 'zh-Hans':{menu:'更多操作',menuMessages:'消息',menuHome:'首页',menuMe:'我的',menuCart:'购物车',relevance:'综合',sales:'销量',newest:'新品',color:'颜色',category:'分类',stock:'有货',filter:'筛选',reset:'重置',apply:'应用',all:'全部',shops:'店铺',grid:'双列',list:'列表',shop:'进入店铺',noFacet:'暂无可选条件',results:'商品',more:'加载更多',unavailable:'商品搜索暂时不可用',retry:'重试',imageUnavailable:'暂无图片'},
};
export const marketSearchCopy=(locale:WantissLocale)=>copy[locale]??copy.en;
export type MarketSearchCopy=typeof copy.en;
const palette=(dark:boolean)=>({ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#786F79',soft:dark?MAIN_DARK.raised:'#F5F0F4',bg:dark?MAIN_DARK.background:'#FFF',accent:dark?MAIN_DARK.accent:MAGENTA,line:dark?MAIN_DARK.line:'#EEE8ED'});
export function SearchFilterBar({filters,setFilters,dark,words,list,onLayout,onFilter,onCategory,onColor,onSort}:{filters:MarketSearchFilters;setFilters:(f:MarketSearchFilters)=>void;dark:boolean;words:MarketSearchCopy;list:boolean;onLayout:()=>void;onFilter:()=>void;onCategory:()=>void;onColor:()=>void;onSort:()=>void}){
 const c=palette(dark);
 const chip=(label:string,active:boolean,press:()=>void,icon?:React.ComponentProps<typeof Icon>['name'])=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={press} style={{flexDirection:'row',gap:3,alignItems:'center',paddingHorizontal:6,paddingVertical:7}}><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:active?c.accent:c.muted,maxWidth:110}}>{label}</Text>{icon?<Icon name={icon} size={14} color={active?c.accent:c.muted}/>:null}</Pressable>;
 return <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:5,borderBottomWidth:0.5,borderBottomColor:c.line}}>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1,flexGrow:1}}>{chip(filters.sort==='newest'?words.newest:words.relevance,filters.sort!=='sales',onSort,'chevron-down')}{chip(words.sales,filters.sort==='sales',()=>setFilters({...filters,sort:'sales'}))}
   {chip(filters.color??words.color,!!filters.color,onColor,'chevron-down')}{chip(filters.category??words.category,!!filters.category,onCategory,'chevron-down')}
  </ScrollView>
  <Pressable accessibilityRole="button" accessibilityLabel={list?words.grid:words.list} onPress={onLayout} hitSlop={5} style={{padding:7}}><Icon name={list?'view-grid-outline':'view-list-outline'} size={20} color={c.muted}/></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={words.filter} onPress={onFilter} hitSlop={5} style={{padding:7}}><Icon name="filter-variant" size={21} color={filters.color||filters.category||filters.stock||filters.recent?c.accent:c.muted}/></Pressable>
 </View>;
}
export function SearchFilterPanel({initial,colors,categories,section,dark,words,recentLabel,closeLabel,onClose,onApply}:{initial:MarketSearchFilters;colors:string[];categories:string[];section:'all'|'color'|'category'|'sort';dark:boolean;words:MarketSearchCopy;recentLabel:string;closeLabel:string;onClose:()=>void;onApply:(value:MarketSearchFilters)=>void}){
 const c=palette(dark),[draft,setDraft]=React.useState(initial);
 const option=(label:string,active:boolean,press:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={press} style={{backgroundColor:active?c.accent:c.soft,borderRadius:8,paddingHorizontal:11,paddingVertical:8}}><Text style={{fontSize:11.5,color:active?c.bg:c.ink}}>{label}</Text></Pressable>;
 const group=(title:string,values:string[],selected:string|null,key:'category'|'color')=><View style={{gap:8}}><Text style={{fontSize:13,fontWeight:'400',color:c.ink}}>{title}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{option(words.all,selected===null,()=>setDraft({...draft,[key]:null}))}{values.map(v=>option(v,selected===v,()=>setDraft({...draft,[key]:selected===v?null:v})))}</View>{!values.length?<Text style={{fontSize:11,color:c.muted}}>{words.noFacet}</Text>:null}</View>;
 return <View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0005',justifyContent:'flex-end'}}>
  <View style={{maxHeight:'82%',backgroundColor:c.bg,borderTopLeftRadius:20,borderTopRightRadius:20,padding:15,gap:12}}>
   <View style={{flexDirection:'row',alignItems:'center'}}><Text style={{flex:1,fontSize:15,fontWeight:'400',color:c.ink}}>{section==='color'?words.color:section==='category'?words.category:section==='sort'?words.relevance:words.filter}</Text><Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}><Icon name="close" size={23} color={c.ink}/></Pressable></View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:16,paddingBottom:8}}>{section==='all'||section==='sort'?<View style={{gap:8}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{(['relevance','sales','newest'] as MarketSearchSort[]).map(sort=>option(words[sort],draft.sort===sort,()=>setDraft({...draft,sort})))}</View></View>:null}{section==='all'||section==='color'?group(words.color,colors,draft.color,'color'):null}{section==='all'||section==='category'?group(words.category,categories,draft.category,'category'):null}{section==='all'?<View style={{gap:8}}><Text style={{fontWeight:'400',fontSize:13,color:c.ink}}>{words.filter}</Text><View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{option(words.stock,draft.stock,()=>setDraft({...draft,stock:!draft.stock}))}{option(recentLabel,draft.recent,()=>setDraft({...draft,recent:!draft.recent}))}</View></View>:null}</ScrollView>
   <View style={{flexDirection:'row',gap:8}}><Pressable accessibilityRole="button" onPress={()=>setDraft(DEFAULT_MARKET_FILTERS)} style={{flex:1,backgroundColor:c.soft,borderRadius:9,padding:12,alignItems:'center'}}><Text style={{fontSize:12,color:c.ink}}>{words.reset}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>onApply(draft)} style={{flex:2,backgroundColor:c.accent,borderRadius:9,padding:12,alignItems:'center'}}><Text style={{fontSize:12,fontWeight:'400',color:c.bg}}>{words.apply}</Text></Pressable></View>
  </View>
 </View>;
}
function SearchCard({product,marketId,dark,words,list,shopOnly,onProduct,onShop}:{product:GeneralProduct;marketId:string;dark:boolean;words:MarketSearchCopy;list:boolean;shopOnly:boolean;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void}){
 const c=palette(dark),cover=useGeneralCover(marketId,product.id),wide=list||shopOnly;

 return <View style={{flexDirection:wide?'row':'column',gap:5,marginBottom:9,minWidth:0}}>
  <Pressable accessibilityRole="button" accessibilityLabel={shopOnly?product.merchant_name:product.title} onPress={()=>shopOnly?onShop?.(product):onProduct(product)} style={{width:wide?shopOnly?78:112:'100%',aspectRatio:1,borderRadius:6,overflow:'hidden',backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}>
   {cover?.url?<Image source={{uri:cover.url}} contentFit="cover" recyclingKey={product.id} style={{width:'100%',height:'100%'}}/>:<Icon name="image-outline" accessibilityLabel={words.imageUnavailable} size={23} color={c.muted}/>}
  </Pressable>
  <View style={{flex:wide?1:undefined,minWidth:0,gap:3,paddingHorizontal:2,paddingTop:wide?4:0}}>
   <Pressable accessibilityRole="button" onPress={()=>shopOnly?onShop?.(product):onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:16,color:c.ink}}>{shopOnly?product.merchant_name:product.title}</Text></Pressable>
   {!shopOnly?<View style={{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',gap:5}}><Text style={{fontFamily:F_INTER,fontSize:14,fontWeight:'500',color:c.accent}}>{generalMoney(product.price_minor,product.currency)}</Text>{product.compare_at_minor!=null&&product.compare_at_minor>product.price_minor?<Text style={{fontFamily:F_INTER,fontSize:10.5,fontWeight:'400',textDecorationLine:'line-through',color:c.muted}}>{generalMoney(product.compare_at_minor,product.currency)}</Text>:null}</View>:null}
   {onShop?<Pressable accessibilityRole="button" accessibilityLabel={words.shop+' '+product.merchant_name} onPress={()=>onShop(product)} style={{flexDirection:'row',alignItems:'center',gap:3,alignSelf:'flex-start',maxWidth:'100%',borderRadius:5,backgroundColor:c.soft,paddingVertical:3,paddingHorizontal:5}}><Text numberOfLines={1} style={{color:c.muted,fontSize:10.5,flexShrink:1}}>{shopOnly?words.shop:product.merchant_name}</Text><Icon name="chevron-right" size={13} color={c.muted}/></Pressable>:null}
  </View>
 </View>;
}
function ShopPreviewPhoto({product,marketId,dark,onProduct}:{product:GeneralProduct;marketId:string;dark:boolean;onProduct:(p:GeneralProduct)=>void}){
 const c=palette(dark),cover=useGeneralCover(marketId,product.id);
 if(!cover?.url)return null;
 return <Pressable accessibilityRole="button" accessibilityLabel={product.title} onPress={()=>onProduct(product)} style={{width:'32%',aspectRatio:1,borderRadius:6,overflow:'hidden',backgroundColor:c.soft}}>
  <Image source={{uri:cover.url}} recyclingKey={product.id} contentFit="cover" style={{width:'100%',height:'100%'}}/>
  <View style={{position:'absolute',bottom:0,right:0,backgroundColor:'#0008',paddingHorizontal:5,paddingVertical:3}}><Text style={{fontFamily:F_INTER,fontSize:10.5,color:'#FFF'}}>{generalMoney(product.price_minor,product.currency)}</Text></View>
 </Pressable>;
}
export function SearchProductResults({products,marketId,dark,words,list,shops,shopExamples,onProduct,onShop}:{products:GeneralProduct[];marketId:string;dark:boolean;words:MarketSearchCopy;list:boolean;shops:boolean;shopExamples?:Record<string,GeneralProduct[]>;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void}){
 const c=palette(dark);
 const cards=(rows:GeneralProduct[])=>rows.map(product=><SearchCard key={product.id} {...{product,marketId,dark,words,list,shopOnly:false,onProduct,onShop}}/>);
 if(shops)return <View testID="market-search-list">{products.map(product=><View key={product.business_id} style={{paddingVertical:10,paddingHorizontal:3,gap:7,borderBottomWidth:.5,borderBottomColor:c.line}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:7}}><Icon name="storefront-outline" size={20} color={c.muted}/><Text numberOfLines={1} style={{flex:1,fontFamily:F_INTER,fontSize:12.5,color:c.ink,fontWeight:'400'}}>{product.merchant_name}</Text>
   {onShop?<Pressable accessibilityRole="button" accessibilityLabel={words.shop+' '+product.merchant_name} onPress={()=>onShop(product)} style={{backgroundColor:c.accent,borderRadius:6,paddingHorizontal:9,paddingVertical:6}}><Text style={{fontFamily:F_INTER,fontSize:10.5,color:'#FFF'}}>{words.shop}</Text></Pressable>:null}</View>
  <View style={{flexDirection:'row',gap:5}}>{(shopExamples?.[product.business_id]??[product]).map(row=><ShopPreviewPhoto key={row.id} product={row} {...{marketId,dark,onProduct}}/>)}</View>
 </View>)}</View>;
 return list?<View testID="market-search-list">{cards(products)}</View>:<View testID="market-search-grid" style={{flexDirection:'row',gap:6}}>{[0,1].map(col=><View key={col} style={{flex:1,minWidth:0}}>{cards(products.filter((_,i)=>i%2===col))}</View>)}</View>;
}
