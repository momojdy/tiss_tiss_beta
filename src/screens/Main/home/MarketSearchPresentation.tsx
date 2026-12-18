import React from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {Image} from 'expo-image';
import type {GeneralProduct} from '../../../lib/generalCommerce';
import {generalMoney} from '../../../lib/generalCommerce';
import type {MarketSearchFilters,MarketSearchSort,MarketSearchTab,ShoppingContent,SearchMetadata,ProductSearchMetadata,ShopSearchPreviews} from '../../../lib/marketSearch';
import {DEFAULT_MARKET_FILTERS,displayedComparison} from '../../../lib/marketSearch';
import type {WantissLocale} from '../../../lib/locales';
import {useGeneralCover,useGeneralGalleryReader} from './GeneralCoverMedia';
import {MAGENTA,F_INTER} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

const copy={
 en:{newOnly:"New in",newArrival:"New arrivals",emptyRecent:"No new arrivals match your search",emptyHint:"Try another search or refresh.",refresh:"Refresh",saveAmount:"Save",listings:"listings",sellerRatings:"seller ratings",emptyShops:"No shops match your search",emptyProducts:"No products match your search",dealsOnly:'Deals only',shopDeals:'Shops with deals',footprint:"Recently viewed",emptyFootprint:"No recently viewed products.",clear:"Clear",orders:"Orders",support:'Support',report:'Report',sold:'sold in 30 days',ratings:'reviews',saved:'Saved products',emptySaved:'No saved products in this market yet.',deals:'Deals',browse:'Browse',content:'Content',history:'Search history',photos:'Product photos',review:'Verified buyer review',nextPhoto:'Next photo',menu:'More actions',menuMessages:'Messages',menuHome:'Home',menuMe:'Me',menuCart:'Cart',relevance:'Relevance',sales:'Sales',newest:'Newest',color:'Color',category:'Category',stock:'In stock',filter:'Filters',reset:'Reset',apply:'Apply',all:'All',shops:'Shops',grid:'Grid view',list:'List view',shop:'Visit shop',noFacet:'No options for these results',results:'Products',more:'Load more',unavailable:'Product search could not load',retry:'Retry',imageUnavailable:'Image unavailable'},
 fr:{newOnly:"Nouveautés",newArrival:"Nouveautés",emptyRecent:"Aucune nouveauté pour cette recherche",emptyHint:"Essayez une autre recherche ou actualisez.",refresh:"Actualiser",saveAmount:"Économisez",listings:"articles",sellerRatings:"avis boutique",emptyShops:"Aucune boutique trouvée",emptyProducts:"Aucun produit trouvé",dealsOnly:'Offres uniquement',shopDeals:'Boutiques avec des offres',footprint:"Articles récemment vus",emptyFootprint:"Aucun article consulté récemment.",clear:"Effacer",orders:"Commandes",support:'Assistance',report:'Signaler',sold:'vendus en 30 j',ratings:'avis',saved:'Produits enregistrés',emptySaved:'Aucun produit enregistré dans ce marché.',deals:'Offres',browse:'Explorer',content:'Contenu',history:'Historique de recherche',photos:'Photos du produit',review:'Avis d’un acheteur vérifié',nextPhoto:'Photo suivante',menu:'Plus d’actions',menuMessages:'Messages',menuHome:'Accueil',menuMe:'Moi',menuCart:'Panier',relevance:'Pertinence',sales:'Ventes',newest:'Nouveautés',color:'Couleur',category:'Catégorie',stock:'En stock',filter:'Filtres',reset:'Réinitialiser',apply:'Appliquer',all:'Tout',shops:'Boutiques',grid:'Grille',list:'Liste',shop:'Visiter la boutique',noFacet:'Aucune option pour ces résultats',results:'Produits',more:'Voir plus',unavailable:'Recherche de produits indisponible',retry:'Réessayer',imageUnavailable:'Image indisponible'},
 ht:{newOnly:"Nouvo",newArrival:"Nouvo atik",emptyRecent:"Pa gen nouvo atik pou rechèch sa a",emptyHint:"Eseye yon lòt rechèch oswa rafrechi.",refresh:"Rafrechi",saveAmount:"Ekonomize",listings:"atik",sellerRatings:"opinyon sou boutik",emptyShops:"Pa gen boutik pou rechèch sa a",emptyProducts:"Pa gen pwodwi pou rechèch sa a",dealsOnly:'Òf sèlman',shopDeals:'Boutik ki gen òf',footprint:"Atik ou gade dènyèman",emptyFootprint:"Ou poko gade okenn atik.",clear:"Efase",orders:"Kòmand",support:'Sipò',report:'Siyale',sold:'vann nan 30 jou',ratings:'opinyon',saved:'Pwodwi anrejistre',emptySaved:'Pa gen pwodwi anrejistre nan mache sa a.',deals:'Òf',browse:'Eksplore',content:'Kontni',history:'Istwa rechèch',photos:'Foto pwodwi',review:'Kòmantè achtè verifye',nextPhoto:'Pwochen foto',menu:'Plis aksyon',menuMessages:'Mesaj',menuHome:'Akèy',menuMe:'Mwen',menuCart:'Panyen',relevance:'Rezilta ki pi bon',sales:'Lavant',newest:'Pi resan',color:'Koulè',category:'Kategori',stock:'Disponib',filter:'Filtè',reset:'Reyajiste',apply:'Aplike',all:'Tout',shops:'Boutik',grid:'Griy',list:'Lis',shop:'Vizite boutik',noFacet:'Pa gen opsyon pou rezilta sa yo',results:'Pwodwi',more:'Chaje plis',unavailable:'Rechèch pwodwi pa disponib',retry:'Eseye ankò',imageUnavailable:'Foto pa disponib'},
 es:{newOnly:"Recién llegados",newArrival:"Novedades",emptyRecent:"No hay novedades para esta búsqueda",emptyHint:"Prueba otra búsqueda o actualiza.",refresh:"Actualizar",saveAmount:"Ahorra",listings:"artículos",sellerRatings:"valoraciones de tienda",emptyShops:"No hay tiendas para esta búsqueda",emptyProducts:"No hay productos para esta búsqueda",dealsOnly:'Solo ofertas',shopDeals:'Tiendas con ofertas',footprint:"Vistos recientemente",emptyFootprint:"No hay productos vistos recientemente.",clear:"Borrar",orders:"Pedidos",support:'Ayuda',report:'Reportar',sold:'vendidos en 30 días',ratings:'opiniones',saved:'Productos guardados',emptySaved:'Aún no hay productos guardados en este mercado.',deals:'Ofertas',browse:'Explorar',content:'Contenido',history:'Historial de búsqueda',photos:'Fotos del producto',review:'Opinión de comprador verificado',nextPhoto:'Siguiente foto',menu:'Más acciones',menuMessages:'Mensajes',menuHome:'Inicio',menuMe:'Yo',menuCart:'Carrito',relevance:'Relevancia',sales:'Ventas',newest:'Novedades',color:'Color',category:'Categoría',stock:'En stock',filter:'Filtros',reset:'Restablecer',apply:'Aplicar',all:'Todo',shops:'Tiendas',grid:'Cuadrícula',list:'Lista',shop:'Visitar tienda',noFacet:'Sin opciones para estos resultados',results:'Productos',more:'Ver más',unavailable:'No se pudo cargar la búsqueda',retry:'Reintentar',imageUnavailable:'Imagen no disponible'},
 'zh-Hans':{newOnly:"新品",newArrival:"新品上架",emptyRecent:"没有符合搜索条件的新品",emptyHint:"试试其他关键词或刷新。",refresh:"刷新",saveAmount:"省",listings:"件商品",sellerRatings:"店铺评价",emptyShops:"没有找到符合条件的店铺",emptyProducts:"没有找到符合条件的商品",dealsOnly:'仅看优惠',shopDeals:'有优惠的店铺',footprint:"浏览记录",emptyFootprint:"暂无浏览记录。",clear:"清空",orders:"订单",support:'客服',report:'举报',sold:'件近30天已售',ratings:'条评价',saved:'收藏商品',emptySaved:'此购物市场暂无收藏商品。',deals:'优惠',browse:'浏览',content:'内容',history:'搜索记录',photos:'商品图片',review:'已验证买家评价',nextPhoto:'下一张图片',menu:'更多操作',menuMessages:'消息',menuHome:'首页',menuMe:'我的',menuCart:'购物车',relevance:'综合',sales:'销量',newest:'新品',color:'颜色',category:'分类',stock:'有货',filter:'筛选',reset:'重置',apply:'应用',all:'全部',shops:'店铺',grid:'双列',list:'列表',shop:'进入店铺',noFacet:'暂无可选条件',results:'商品',more:'加载更多',unavailable:'商品搜索暂时不可用',retry:'重试',imageUnavailable:'暂无图片'},
};
export const marketSearchCopy=(locale:WantissLocale)=>copy[locale]??copy.en;
export type MarketSearchCopy=typeof copy.en;
const palette=(dark:boolean)=>({ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#786F79',soft:dark?MAIN_DARK.raised:'#F5F0F4',bg:dark?MAIN_DARK.background:'#FFF',accent:dark?MAIN_DARK.accent:MAGENTA,line:dark?MAIN_DARK.line:'#EEE8ED'});
export function SearchFilterBar({filters,setFilters,dark,words,list,allowLayout=true,tab,guide=false,onLayout,onFilter,onCategory,onColor,onSort}:{filters:MarketSearchFilters;setFilters:(f:MarketSearchFilters)=>void;dark:boolean;words:MarketSearchCopy;list:boolean;allowLayout?:boolean;tab?:MarketSearchTab;guide?:boolean;onLayout:()=>void;onFilter:()=>void;onCategory:()=>void;onColor:()=>void;onSort:()=>void}){
 const c=palette(dark);
 const chip=(label:string,active:boolean,press:()=>void,icon?:React.ComponentProps<typeof Icon>['name'])=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={press} style={{flexDirection:'row',gap:3,alignItems:'center',paddingHorizontal:6,paddingVertical:7}}><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:active?c.accent:c.muted,maxWidth:110}}>{label}</Text>{icon?<Icon name={icon} size={14} color={active?c.accent:c.muted}/>:null}</Pressable>;
 const compact=tab==='browse'||tab==='content'||tab==='recent';
 const dealToggle=()=>setFilters({...filters,deals:!filters.deals});
 const recentToggle=()=>setFilters({...filters,recent:!filters.recent});
 const sortChip=chip(filters.sort==='newest'?words.newest:words.relevance,filters.sort!=='sales',onSort,'chevron-down');
 const salesChip=chip(words.sales,filters.sort==='sales',()=>setFilters({...filters,sort:'sales'}));
 const quick=(label:string,selected:boolean,action:()=>void)=><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}} onPress={action} style={{paddingHorizontal:9,paddingVertical:6,borderRadius:7,backgroundColor:selected?c.accent:c.soft,marginRight:4}}><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,color:selected?c.bg:c.ink}}>{label}</Text></Pressable>;
 return <View testID={guide?'guide-filter-bar':'market-filter-bar'} style={{paddingHorizontal:5,borderBottomWidth:0.5,borderBottomColor:c.line}}>
  <View style={{flexDirection:'row',alignItems:'center'}}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1,flexGrow:1}} contentContainerStyle={{alignItems:'center'}}>
    {guide?<>{quick(words.deals,!!filters.deals,dealToggle)}{quick(words.newest,filters.recent,recentToggle)}{sortChip}{chip(filters.category??words.category,!!filters.category,onCategory,'chevron-down')}{chip(filters.color??words.color,!!filters.color,onColor,'chevron-down')}</>:<>{sortChip}{salesChip}{!compact&&tab!=='shops'?<>{tab==='all'?chip(words.newOnly,filters.recent,recentToggle):tab==='products'?chip(words.dealsOnly,!!filters.deals,dealToggle):null}{chip(filters.color??words.color,!!filters.color,onColor,'chevron-down')}{chip(filters.category??words.category,!!filters.category,onCategory,'chevron-down')}{tab==='all'?chip(words.dealsOnly,!!filters.deals,dealToggle):null}</>:null}</>}
   </ScrollView>
   {allowLayout?<Pressable accessibilityRole="button" accessibilityLabel={list?words.grid:words.list} onPress={onLayout} hitSlop={5} style={{padding:7}}><Icon name={list?'view-grid-outline':'view-list-outline'} size={20} color={c.muted}/></Pressable>:null}
   {tab!=='browse'?<Pressable accessibilityRole="button" accessibilityLabel={words.filter} onPress={onFilter} hitSlop={5} style={{padding:7}}><Icon name="filter-variant" size={21} color={filters.color||filters.category||filters.stock||filters.recent||filters.deals?c.accent:c.muted}/></Pressable>:null}
  </View>
  {!guide&&tab==='shops'?<Pressable testID="shop-deals-filter" accessibilityRole="button" accessibilityLabel={words.shopDeals} accessibilityState={{selected:!!filters.deals}} onPress={dealToggle} style={{marginHorizontal:6,marginBottom:5,borderWidth:.5,borderColor:c.accent,borderRadius:12,backgroundColor:filters.deals?c.accent:c.bg,paddingVertical:6,alignItems:'center'}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:filters.deals?c.bg:c.accent}}>{words.shopDeals}</Text></Pressable>:null}
 </View>;
}
export function SearchFilterPanel({initial,colors,categories,section,dark,words,recentLabel,closeLabel,onClose,onApply}:{initial:MarketSearchFilters;colors:string[];categories:string[];section:'all'|'color'|'category'|'sort';dark:boolean;words:MarketSearchCopy;recentLabel:string;closeLabel:string;onClose:()=>void;onApply:(value:MarketSearchFilters)=>void}){
 const c=palette(dark),[draft,setDraft]=React.useState(initial);
 const option=(label:string,active:boolean,press:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={press} style={{backgroundColor:active?c.accent:c.soft,borderRadius:8,paddingHorizontal:11,paddingVertical:8}}><Text style={{fontSize:11.5,color:active?c.bg:c.ink}}>{label}</Text></Pressable>;
 const group=(title:string,values:string[],selected:string|null,key:'category'|'color')=><View style={{gap:8}}><Text style={{fontSize:13,fontWeight:'400',color:c.ink}}>{title}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{option(words.all,selected===null,()=>setDraft({...draft,[key]:null}))}{values.map(v=>option(v,selected===v,()=>setDraft({...draft,[key]:selected===v?null:v})))}</View>{!values.length?<Text style={{fontSize:11,color:c.muted}}>{words.noFacet}</Text>:null}</View>;
 return <View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0005',justifyContent:'flex-end'}}>
  <View style={{maxHeight:'82%',backgroundColor:c.bg,borderTopLeftRadius:20,borderTopRightRadius:20,padding:15,gap:12}}>
   <View style={{flexDirection:'row',alignItems:'center'}}><Text style={{flex:1,fontSize:15,fontWeight:'400',color:c.ink}}>{section==='color'?words.color:section==='category'?words.category:section==='sort'?words.relevance:words.filter}</Text><Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}><Icon name="close" size={23} color={c.ink}/></Pressable></View>
   <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:16,paddingBottom:8}}>{section==='all'||section==='sort'?<View style={{gap:8}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{(['relevance','sales','newest'] as MarketSearchSort[]).map(sort=>option(words[sort],draft.sort===sort,()=>setDraft({...draft,sort})))}</View></View>:null}{section==='all'||section==='color'?group(words.color,colors,draft.color,'color'):null}{section==='all'||section==='category'?group(words.category,categories,draft.category,'category'):null}{section==='all'?<View style={{gap:8}}><Text style={{fontWeight:'400',fontSize:13,color:c.ink}}>{words.filter}</Text><View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{option(words.stock,draft.stock,()=>setDraft({...draft,stock:!draft.stock}))}{option(recentLabel,draft.recent,()=>setDraft({...draft,recent:!draft.recent}))}{option(words.deals,!!draft.deals,()=>setDraft({...draft,deals:!draft.deals}))}</View></View>:null}</ScrollView>
   <View style={{flexDirection:'row',gap:8}}><Pressable accessibilityRole="button" onPress={()=>setDraft(DEFAULT_MARKET_FILTERS)} style={{flex:1,backgroundColor:c.soft,borderRadius:9,padding:12,alignItems:'center'}}><Text style={{fontSize:12,color:c.ink}}>{words.reset}</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>onApply(draft)} style={{flex:2,backgroundColor:c.accent,borderRadius:9,padding:12,alignItems:'center'}}><Text style={{fontSize:12,fontWeight:'400',color:c.bg}}>{words.apply}</Text></Pressable></View>
  </View>
 </View>;
}
function SearchCard({product,marketId,dark,words,list,shopOnly,onProduct,onShop}:{product:GeneralProduct;marketId:string;dark:boolean;words:MarketSearchCopy;list:boolean;shopOnly:boolean;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void}){
 const c=palette(dark),cover=useGeneralCover(marketId,product.id),wide=list||shopOnly,comparison=displayedComparison(product);

 return <View style={{flexDirection:wide?'row':'column',gap:5,marginBottom:9,minWidth:0}}>
  <Pressable accessibilityRole="button" accessibilityLabel={shopOnly?product.merchant_name:product.title} onPress={()=>shopOnly?onShop?.(product):onProduct(product)} style={{width:wide?shopOnly?78:112:'100%',aspectRatio:1,borderRadius:6,overflow:'hidden',backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}>
   {cover?.url?<Image source={{uri:cover.url}} contentFit="cover" recyclingKey={product.id} style={{width:'100%',height:'100%'}}/>:<Icon name="image-outline" accessibilityLabel={words.imageUnavailable} size={23} color={c.muted}/>}
  </Pressable>
  <View style={{flex:wide?1:undefined,minWidth:0,gap:3,paddingHorizontal:2,paddingTop:wide?4:0}}>
   <Pressable accessibilityRole="button" onPress={()=>shopOnly?onShop?.(product):onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:16,color:c.ink}}>{shopOnly?product.merchant_name:product.title}</Text></Pressable>
   {!shopOnly?<View style={{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',gap:5}}><Text style={{fontFamily:F_INTER,fontSize:14,fontWeight:'500',color:c.accent}}>{generalMoney(product.price_minor,product.currency)}</Text>{comparison>product.price_minor?<Text style={{fontFamily:F_INTER,fontSize:10.5,fontWeight:'400',textDecorationLine:'line-through',color:c.muted}}>{generalMoney(comparison,product.currency)}</Text>:null}</View>:null}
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
type CardProps={product:GeneralProduct;marketId:string;dark:boolean;words:MarketSearchCopy;metadata?:ProductSearchMetadata;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void};
type CardKind='all'|'products'|'deals'|'recent'|'browse'|'content';
const photoRatio:Record<CardKind,number>={all:1,products:0.82,deals:0.82,recent:1,browse:0.74,content:0.86};
const textMeta={fontFamily:F_INTER,fontSize:10.5,fontWeight:'400' as const};
function ResultPhoto({product,marketId,dark,words,metadata,onProduct,kind}:CardProps&{kind:CardKind}){
 const c=palette(dark),cover=useGeneralCover(marketId,product.id),readGallery=useGeneralGalleryReader(marketId);
 const [gallery,setGallery]=React.useState<Awaited<ReturnType<typeof readGallery>>>();
 const [index,setIndex]=React.useState(0),[busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const active=React.useRef(true);
 const touch=React.useRef<number|undefined>(undefined);
 const swiped=React.useRef(false);
 const photo=gallery?.[index]??cover;
 React.useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const advance=async()=>{
  if(busy)return;
  if(gallery){setIndex(i=>(i+1)%gallery.length);return;}
  setBusy(true);setFailed(false);
  try{const rows=(await readGallery(product.id)).filter(row=>!!row.url);if(!active.current)return;if(rows.length){setGallery(rows);setIndex(rows.length>1?1:0);}else setFailed(true);}
  catch{if(active.current)setFailed(true);}finally{if(active.current)setBusy(false);}
 };
 const total=gallery?.length??metadata?.photo_count??0;
 return <View testID={'search-photo-'+kind} style={{position:'relative',aspectRatio:photoRatio[kind],borderRadius:7,overflow:'hidden',backgroundColor:c.soft}}>
  <Pressable accessibilityRole="button" accessibilityLabel={product.title} onTouchStart={event=>{touch.current=event.nativeEvent.pageX;swiped.current=false;}} onTouchEnd={event=>{if(touch.current!==undefined&&Math.abs(event.nativeEvent.pageX-touch.current)>35){swiped.current=true;void advance();}touch.current=undefined;}} onPress={()=>{if(swiped.current){swiped.current=false;return;}onProduct(product);}} style={{flex:1,justifyContent:'center',alignItems:'center'}}>
   {photo?.url?<Image source={{uri:photo.url}} contentFit="cover" recyclingKey={photo.id} style={{width:'100%',height:'100%'}}/>:<Icon name="image-outline" accessibilityLabel={words.imageUnavailable} size={23} color={c.muted}/>}
  </Pressable>
  {photo?.url&&(total>1||!metadata&&!gallery)?<Pressable accessibilityRole="button" accessibilityLabel={failed?words.retry:words.nextPhoto} accessibilityState={{busy}} onPress={()=>void advance()} hitSlop={5} style={{position:'absolute',bottom:6,alignSelf:kind==='browse'?'flex-end':'center',marginRight:kind==='browse'?5:0,backgroundColor:'#27232A88',paddingHorizontal:6,paddingVertical:5,borderRadius:12,flexDirection:'row',gap:4,alignItems:'center'}}>
   {kind==='browse'||!total||busy||failed?<Icon name={failed?'refresh':busy?'dots-horizontal':'image-multiple-outline'} color="#FFF" size={12}/>:null}
   {total>1?<View style={{flexDirection:'row',gap:4}}>{Array.from({length:Math.min(total,5)},(_,i)=><View key={i} style={{width:4,height:4,borderRadius:2,backgroundColor:i===Math.min(index,4)?'#FFF':'#FFFFFF80'}}/>)}</View>:null}
   {gallery?<Text style={{color:'#FFF',fontSize:9}}>{index+1}/{gallery.length}</Text>:null}
  </Pressable>:null}
 </View>;
}
function MerchantLink({product,dark,words,onShop,pill=true}:{product:GeneralProduct;dark:boolean;words:MarketSearchCopy;onShop?:CardProps['onShop'];pill?:boolean}){
 const c=palette(dark);
 if(!onShop)return null;
 return <Pressable accessibilityRole="button" accessibilityLabel={words.shop+' '+product.merchant_name} onPress={()=>onShop(product)} style={{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:pill?5:0,paddingVertical:3,borderRadius:6,alignSelf:'flex-start',maxWidth:'100%',backgroundColor:pill?c.soft:'transparent'}}><Text numberOfLines={1} style={{...textMeta,color:c.muted,flexShrink:1}}>{product.merchant_name}</Text><Icon name="chevron-right" size={13} color={c.muted}/></Pressable>;
}
function CommerceResultCard(props:CardProps&{kind:'all'|'products'|'deals'|'recent'}){
 const {product,dark,words,metadata,onProduct,kind}=props,c=palette(dark),comparison=displayedComparison(product),saving=Math.max(0,comparison-product.price_minor);
 const fresh=metadata?.recent===true||product.is_new===true;
 return <View testID={'search-card-'+kind} style={{gap:4,marginBottom:12,minWidth:0}}>
  <ResultPhoto {...props}/>
  <View style={{paddingHorizontal:2,gap:4}}>
   <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:16,color:c.ink}}>{saving>0?<Text style={{...textMeta,color:c.accent}}>{words.deals} · </Text>:null}{product.title}</Text></Pressable>
   {fresh||metadata&&metadata.review_count>0&&metadata.rating!==null?<View style={{flexDirection:'row',gap:5,flexWrap:'wrap',alignItems:'center'}}>
    {fresh?<Text style={{...textMeta,color:c.accent}}>{words.newArrival}</Text>:null}
    {metadata&&metadata.review_count>0&&metadata.rating!==null?<Text style={{...textMeta,color:c.muted}}>★ {metadata.rating.toFixed(1)} · {metadata.review_count} {words.ratings}</Text>:null}
   </View>:null}
   <View style={{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',gap:4}}>
    <Text style={{fontFamily:F_INTER,fontSize:15,fontWeight:'500',color:c.accent}}>{generalMoney(product.price_minor,product.currency)}</Text>
    {metadata&&metadata.units_30d>0?<Text style={{...textMeta,color:c.muted}}>{metadata.units_30d} {words.sold}</Text>:null}
   </View>
   {saving>0?<View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5}}><Text style={{...textMeta,color:c.accent}}>{words.saveAmount} {generalMoney(saving,product.currency)}</Text><Text style={{...textMeta,textDecorationLine:'line-through',color:c.muted}}>{generalMoney(comparison,product.currency)}</Text></View>:null}
   <MerchantLink {...props}/>
  </View>
 </View>;
}
function BrowseResultCard(props:CardProps){
 const {product,dark,onProduct}=props,c=palette(dark);
 return <View testID="search-card-browse" style={{gap:4,marginBottom:11,minWidth:0}}>
  <ResultPhoto {...props} kind="browse"/>
  <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,lineHeight:16,color:c.ink}}>{product.title}</Text></Pressable>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:4,flexWrap:'wrap'}}><MerchantLink {...props} pill={false}/><Text style={{fontFamily:F_INTER,fontSize:13,color:c.accent,fontWeight:'500'}}>{generalMoney(product.price_minor,product.currency)}</Text></View>
 </View>;
}
function ContentResultCard(props:CardProps&{review?:ShoppingContent[string]}){
 const {product,dark,words,onProduct,review,metadata}=props,c=palette(dark),cover=useGeneralCover(props.marketId,product.id);
 return <View testID="search-card-content" style={{gap:4,marginBottom:12,minWidth:0}}>
  <ResultPhoto {...props} kind="content"/>
  <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,lineHeight:16,color:c.ink}}>{product.title}</Text></Pressable>
  {review?<View style={{backgroundColor:c.soft,padding:6,borderRadius:6,gap:3}}><Text style={{...textMeta,color:c.muted}}>{words.review} · {review.rating}/5</Text>{review.body?<Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:11.5,color:c.ink}}>{review.body}</Text>:null}</View>:null}
  <Pressable accessibilityRole="button" onPress={()=>onProduct(product)} style={{backgroundColor:c.soft,borderRadius:6,padding:4,flexDirection:'row',gap:5,alignItems:'center'}}>
   {cover?.url?<Image source={{uri:cover.url}} contentFit="cover" style={{width:30,height:30,borderRadius:4}}/>:null}
   <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={1} style={{...textMeta,color:c.ink}}>{product.title}</Text><View style={{flexDirection:'row',alignItems:'baseline',gap:4,flexWrap:'wrap'}}><Text style={{fontFamily:F_INTER,fontSize:12,color:c.accent,fontWeight:'500'}}>{generalMoney(product.price_minor,product.currency)}</Text>{metadata&&metadata.units_30d>0?<Text numberOfLines={1} style={{...textMeta,color:c.muted}}>{metadata.units_30d} {words.sold}</Text>:null}</View></View>
  </Pressable>
  <MerchantLink {...props}/>
 </View>;
}
export function SearchProductResults({products,marketId,dark,words,list,shops,tab,content,metadata,shopExamples,onProduct,onShop}:{products:GeneralProduct[];marketId:string;dark:boolean;words:MarketSearchCopy;list:boolean;shops:boolean;tab?:MarketSearchTab;content?:ShoppingContent;metadata?:SearchMetadata;shopExamples?:ShopSearchPreviews;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void}){
 const c=palette(dark),kind=tab??'all';
 const cards=(rows:GeneralProduct[])=>rows.map(product=>{
  const props={product,marketId,dark,words,onProduct,onShop,metadata:metadata?.[product.id]};
  return kind==='browse'?<BrowseResultCard key={product.id} {...props}/>:kind==='content'?<ContentResultCard key={product.id} {...props} review={content?.[product.id]}/>:list?<SearchCard key={product.id} {...props} list shopOnly={false}/>:<CommerceResultCard key={product.id} {...props} kind={kind==='shops'?'all':kind}/>;
 });
 if(shops)return <View testID="market-search-list" style={{gap:3}}>{products.map(product=>{
  const profile=shopExamples?.[product.business_id];
  return <View testID="market-search-shop-row" key={product.business_id} style={{paddingTop:8,paddingBottom:11,gap:7,borderBottomWidth:.5,borderBottomColor:c.line}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{width:35,height:35,borderRadius:8,backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:F_INTER,fontSize:14,color:c.accent,fontWeight:'500'}}>{Array.from(product.merchant_name.trim())[0]?.toUpperCase()??''}</Text></View>
    <View style={{flex:1,minWidth:0,gap:3}}>
     <Pressable accessibilityRole="button" onPress={()=>onShop?.(product)} disabled={!onShop}><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:12.5,color:c.ink,fontWeight:'400'}}>{product.merchant_name}</Text></Pressable>
     {profile&&(profile.sellerRating!==undefined||profile.listingCount!==undefined)?<View testID="search-shop-metadata" style={{flexDirection:'row',gap:6,alignItems:'center',flexWrap:'wrap'}}>
      {profile?.sellerRating!==undefined&&profile.sellerRatingCount!==undefined?<Text style={{...textMeta,color:c.accent}}>★ {profile.sellerRating.toFixed(1)} · {profile.sellerRatingCount} {words.sellerRatings}</Text>:null}
      {profile?.listingCount!==undefined?<Text style={{...textMeta,color:c.muted}}>{profile.listingCount} {words.listings}</Text>:null}
     </View>:null}
    </View>
    {onShop?<Pressable accessibilityRole="button" accessibilityLabel={words.shop+' '+product.merchant_name} onPress={()=>onShop(product)} style={{backgroundColor:c.accent,borderRadius:7,paddingHorizontal:9,paddingVertical:7}}><Text style={{fontFamily:F_INTER,fontSize:10.5,color:dark?c.bg:'#FFF'}}>{words.shop}</Text></Pressable>:null}
   </View>
   <View testID="search-shop-preview-strip" style={{flexDirection:'row',gap:5}}>{(profile?.products??[product]).slice(0,3).map(row=><ShopPreviewPhoto key={row.id} product={row} {...{marketId,dark,onProduct}}/>)}</View>
  </View>;
 })}</View>;
 const gridId=kind==='content'?'market-search-content':kind==='browse'?'market-search-browse':list?'market-search-list':'market-search-grid';
 return list?<View testID={gridId}>{cards(products)}</View>:<View testID={gridId} style={{flexDirection:'row',gap:6}}>{[0,1].map(col=><View key={col} style={{flex:1,minWidth:0}}>{cards(products.filter((_,i)=>i%2===col))}</View>)}</View>;
}

export function SearchEmptyState({dark,words,tab,height,onRetry}:{dark:boolean;words:MarketSearchCopy;tab:MarketSearchTab;height:number;onRetry:()=>void}){
 const c=palette(dark);
 return <View testID={'market-search-empty-'+tab} style={{minHeight:Math.max(250,height*.59),justifyContent:'center',alignItems:'center',gap:10,paddingHorizontal:24}}>
  <View style={{width:62,height:62,borderRadius:31,backgroundColor:c.soft,justifyContent:'center',alignItems:'center'}}><Icon name={tab==='shops'?'storefront-outline':'magnify'} color={c.accent} size={31}/></View>
  <Text style={{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:c.ink,textAlign:'center'}}>{tab==='recent'?words.emptyRecent:tab==='shops'?words.emptyShops:words.emptyProducts}</Text>
  <Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.muted,textAlign:'center'}}>{words.emptyHint}</Text>
  <Pressable accessibilityRole="button" onPress={onRetry} style={{backgroundColor:c.soft,borderRadius:9,paddingHorizontal:14,paddingVertical:8}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.accent}}>{words.refresh}</Text></Pressable>
 </View>;
}
export function SearchResultsLoading({dark,label,tab}:{dark:boolean;label:string;tab:MarketSearchTab}){
 const c=palette(dark),shops=tab==='shops';
 return <View testID="search-results-loading" accessibilityRole="progressbar" accessibilityLabel={label} style={{gap:12,paddingTop:5}}>
  {[0,1,2].map(row=>shops?<View key={row} style={{gap:7}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:35,height:35,borderRadius:8,backgroundColor:c.soft}}/><View style={{height:10,width:'55%',borderRadius:4,backgroundColor:c.soft}}/></View><View style={{flexDirection:'row',gap:5}}>{[0,1,2].map(col=><View key={col} style={{flex:1,aspectRatio:1,borderRadius:6,backgroundColor:c.soft}}/>)}</View></View>:<View key={row} style={{flexDirection:'row',gap:6}}>{[0,1].map(col=><View key={col} style={{flex:1,gap:5}}><View style={{aspectRatio:photoRatio[tab],borderRadius:7,backgroundColor:c.soft}}/><View style={{height:10,width:'85%',backgroundColor:c.soft,borderRadius:4}}/><View style={{height:9,width:'50%',backgroundColor:c.soft,borderRadius:4}}/></View>)}</View>)}
 </View>;
}
