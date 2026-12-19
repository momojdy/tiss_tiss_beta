import {GeneralShoppingLineIcon} from './GeneralShoppingLineIcon';
import React from 'react';
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {Image} from 'expo-image';
import type {GeneralProduct} from '../../../lib/generalCommerce';
import {generalMoney} from '../../../lib/generalCommerce';
import {generalCardTitle,generalCardFacts,generalCardEngagement} from '../../../lib/generalCardFacts';
import type {MarketSearchFilters,MarketSearchSort,MarketSearchTab,ShoppingContent,SearchMetadata,ProductSearchMetadata,ShopSearchPreviews,MarketAttribute,MarketFacets,PriceRange} from '../../../lib/marketSearch';
import {DEFAULT_MARKET_FILTERS,displayedComparison,MARKET_ATTRIBUTES} from '../../../lib/marketSearch';
import type {WantissLocale} from '../../../lib/locales';
import {useGeneralCover,useGeneralGalleryReader,useGeneralPreviewPhotos} from './GeneralCoverMedia';
import {MAGENTA,F_INTER} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

const copy={
 en:{twoColumns:'2 columns',threeColumns:'3 columns',newOnly:"New in",newArrival:"New arrivals",emptyRecent:"No new arrivals match your search",emptyHint:"Try another search or refresh.",refresh:"Refresh",saveAmount:"Save",listings:"listings",sellerRatings:"seller ratings",emptyShops:"No shops match your search",emptyProducts:"No products match your search",dealsOnly:'Deals only',shopDeals:'Shops with deals',footprint:"Recently viewed",emptyFootprint:"No recently viewed products.",clear:"Clear",orders:"Orders",support:'Support',report:'Report',sold:'sold in 30 days',ratings:'reviews',saved:'Saved products',emptySaved:'No saved products in this market yet.',deals:'Deals',browse:'Browse',content:'Content',history:'Search history',photos:'Product photos',review:'Verified buyer review',nextPhoto:'Next photo',menu:'More actions',menuMessages:'Messages',menuHome:'Home',menuMe:'Me',menuCart:'Cart',relevance:'Relevance',sales:'Sales',newest:'Newest',color:'Color',category:'Category',stock:'In stock',filter:'Filters',reset:'Reset',apply:'Apply',all:'All',shops:'Shops',grid:'Grid view',list:'List view',shop:'Visit shop',noFacet:'No options for these results',results:'Products',more:'Load more',unavailable:'Product search could not load',retry:'Retry',imageUnavailable:'Image unavailable',price_asc:"Price: low to high",price_desc:"Price: high to low",price:"Price range",minPrice:"Min price",maxPrice:"Max price",currency:"Currency",size:"Size",design:"Design",material:"Material",occasion:"Occasion",style:"Style",audience:"For whom",structure:"Internal features",availability:"Availability",other:"Other filters",adjust:"Try adjusting your filters",alternatives:"Other matching products"},
 fr:{twoColumns:'2 colonnes',threeColumns:'3 colonnes',newOnly:"Nouveautés",newArrival:"Nouveautés",emptyRecent:"Aucune nouveauté pour cette recherche",emptyHint:"Essayez une autre recherche ou actualisez.",refresh:"Actualiser",saveAmount:"Économisez",listings:"articles",sellerRatings:"avis boutique",emptyShops:"Aucune boutique trouvée",emptyProducts:"Aucun produit trouvé",dealsOnly:'Offres uniquement',shopDeals:'Boutiques avec des offres',footprint:"Articles récemment vus",emptyFootprint:"Aucun article consulté récemment.",clear:"Effacer",orders:"Commandes",support:'Assistance',report:'Signaler',sold:'vendus en 30 j',ratings:'avis',saved:'Produits enregistrés',emptySaved:'Aucun produit enregistré dans ce marché.',deals:'Offres',browse:'Explorer',content:'Contenu',history:'Historique de recherche',photos:'Photos du produit',review:'Avis d’un acheteur vérifié',nextPhoto:'Photo suivante',menu:'Plus d’actions',menuMessages:'Messages',menuHome:'Accueil',menuMe:'Moi',menuCart:'Panier',relevance:'Pertinence',sales:'Ventes',newest:'Nouveautés',color:'Couleur',category:'Catégorie',stock:'En stock',filter:'Filtres',reset:'Réinitialiser',apply:'Appliquer',all:'Tout',shops:'Boutiques',grid:'Grille',list:'Liste',shop:'Visiter la boutique',noFacet:'Aucune option pour ces résultats',results:'Produits',more:'Voir plus',unavailable:'Recherche de produits indisponible',retry:'Réessayer',imageUnavailable:'Image indisponible',price_asc:"Prix croissant",price_desc:"Prix décroissant",price:"Prix",minPrice:"Prix min.",maxPrice:"Prix max.",currency:"Devise",size:"Taille",design:"Motif",material:"Matière",occasion:"Occasion",style:"Style",audience:"Public",structure:"Compartiments",availability:"Disponibilité",other:"Autres filtres",adjust:"Modifiez vos filtres",alternatives:"Autres produits correspondants"},
 ht:{twoColumns:'2 kolòn',threeColumns:'3 kolòn',newOnly:"Nouvo",newArrival:"Nouvo atik",emptyRecent:"Pa gen nouvo atik pou rechèch sa a",emptyHint:"Eseye yon lòt rechèch oswa rafrechi.",refresh:"Rafrechi",saveAmount:"Ekonomize",listings:"atik",sellerRatings:"opinyon sou boutik",emptyShops:"Pa gen boutik pou rechèch sa a",emptyProducts:"Pa gen pwodwi pou rechèch sa a",dealsOnly:'Òf sèlman',shopDeals:'Boutik ki gen òf',footprint:"Atik ou gade dènyèman",emptyFootprint:"Ou poko gade okenn atik.",clear:"Efase",orders:"Kòmand",support:'Sipò',report:'Siyale',sold:'vann nan 30 jou',ratings:'opinyon',saved:'Pwodwi anrejistre',emptySaved:'Pa gen pwodwi anrejistre nan mache sa a.',deals:'Òf',browse:'Eksplore',content:'Kontni',history:'Istwa rechèch',photos:'Foto pwodwi',review:'Kòmantè achtè verifye',nextPhoto:'Pwochen foto',menu:'Plis aksyon',menuMessages:'Mesaj',menuHome:'Akèy',menuMe:'Mwen',menuCart:'Panyen',relevance:'Rezilta ki pi bon',sales:'Lavant',newest:'Pi resan',color:'Koulè',category:'Kategori',stock:'Disponib',filter:'Filtè',reset:'Reyajiste',apply:'Aplike',all:'Tout',shops:'Boutik',grid:'Griy',list:'Lis',shop:'Vizite boutik',noFacet:'Pa gen opsyon pou rezilta sa yo',results:'Pwodwi',more:'Chaje plis',unavailable:'Rechèch pwodwi pa disponib',retry:'Eseye ankò',imageUnavailable:'Foto pa disponib',price_asc:"Pri: pi ba an premye",price_desc:"Pri: pi wo an premye",price:"Ranje pri",minPrice:"Pri minimòm",maxPrice:"Pri maksimòm",currency:"Lajan",size:"Gwosè",design:"Desen",material:"Materyèl",occasion:"Okazyon",style:"Stil",audience:"Pou kiyès",structure:"Konpatiman",availability:"Disponibilite",other:"Lòt filtè",adjust:"Eseye chanje filtè yo",alternatives:"Lòt pwodwi ki mache"},
 es:{twoColumns:'2 columnas',threeColumns:'3 columnas',newOnly:"Recién llegados",newArrival:"Novedades",emptyRecent:"No hay novedades para esta búsqueda",emptyHint:"Prueba otra búsqueda o actualiza.",refresh:"Actualizar",saveAmount:"Ahorra",listings:"artículos",sellerRatings:"valoraciones de tienda",emptyShops:"No hay tiendas para esta búsqueda",emptyProducts:"No hay productos para esta búsqueda",dealsOnly:'Solo ofertas',shopDeals:'Tiendas con ofertas',footprint:"Vistos recientemente",emptyFootprint:"No hay productos vistos recientemente.",clear:"Borrar",orders:"Pedidos",support:'Ayuda',report:'Reportar',sold:'vendidos en 30 días',ratings:'opiniones',saved:'Productos guardados',emptySaved:'Aún no hay productos guardados en este mercado.',deals:'Ofertas',browse:'Explorar',content:'Contenido',history:'Historial de búsqueda',photos:'Fotos del producto',review:'Opinión de comprador verificado',nextPhoto:'Siguiente foto',menu:'Más acciones',menuMessages:'Mensajes',menuHome:'Inicio',menuMe:'Yo',menuCart:'Carrito',relevance:'Relevancia',sales:'Ventas',newest:'Novedades',color:'Color',category:'Categoría',stock:'En stock',filter:'Filtros',reset:'Restablecer',apply:'Aplicar',all:'Todo',shops:'Tiendas',grid:'Cuadrícula',list:'Lista',shop:'Visitar tienda',noFacet:'Sin opciones para estos resultados',results:'Productos',more:'Ver más',unavailable:'No se pudo cargar la búsqueda',retry:'Reintentar',imageUnavailable:'Imagen no disponible',price_asc:"Precio: menor a mayor",price_desc:"Precio: mayor a menor",price:"Rango de precios",minPrice:"Precio mín.",maxPrice:"Precio máx.",currency:"Moneda",size:"Talla",design:"Diseño",material:"Material",occasion:"Ocasión",style:"Estilo",audience:"Público",structure:"Compartimentos",availability:"Disponibilidad",other:"Otros filtros",adjust:"Prueba cambiar los filtros",alternatives:"Otros productos relacionados"},
 'zh-Hans':{twoColumns:'2 列',threeColumns:'3 列',newOnly:"新品",newArrival:"新品上架",emptyRecent:"没有符合搜索条件的新品",emptyHint:"试试其他关键词或刷新。",refresh:"刷新",saveAmount:"省",listings:"件商品",sellerRatings:"店铺评价",emptyShops:"没有找到符合条件的店铺",emptyProducts:"没有找到符合条件的商品",dealsOnly:'仅看优惠',shopDeals:'有优惠的店铺',footprint:"浏览记录",emptyFootprint:"暂无浏览记录。",clear:"清空",orders:"订单",support:'客服',report:'举报',sold:'件近30天已售',ratings:'条评价',saved:'收藏商品',emptySaved:'此购物市场暂无收藏商品。',deals:'优惠',browse:'浏览',content:'内容',history:'搜索记录',photos:'商品图片',review:'已验证买家评价',nextPhoto:'下一张图片',menu:'更多操作',menuMessages:'消息',menuHome:'首页',menuMe:'我的',menuCart:'购物车',relevance:'综合',sales:'销量',newest:'新品',color:'颜色',category:'分类',stock:'有货',filter:'筛选',reset:'重置',apply:'应用',all:'全部',shops:'店铺',grid:'双列',list:'列表',shop:'进入店铺',noFacet:'暂无可选条件',results:'商品',more:'加载更多',unavailable:'商品搜索暂时不可用',retry:'重试',imageUnavailable:'暂无图片',price_asc:"价格从低到高",price_desc:"价格从高到低",price:"价格区间",minPrice:"最低价",maxPrice:"最高价",currency:"币种",size:"尺寸",design:"图案",material:"材质",occasion:"适用场景",style:"风格",audience:"适用人群",structure:"内部结构",availability:"库存",other:"其他筛选",adjust:"修改筛选条件试试",alternatives:"其他相关商品"},
};
export const marketSearchCopy=(locale:WantissLocale)=>copy[locale]??copy.en;
export type MarketSearchCopy=typeof copy.en;
const palette=(dark:boolean)=>({ink:dark?MAIN_DARK.ink:'#29232A',muted:dark?MAIN_DARK.muted:'#786F79',soft:dark?MAIN_DARK.raised:'#F5F0F4',bg:dark?MAIN_DARK.background:'#FFF',accent:dark?MAIN_DARK.accent:MAGENTA,line:dark?MAIN_DARK.line:'#EEE8ED'});
export type FilterSection='all'|'color'|'category'|'sort'|MarketAttribute;
const selectedAttributes=(filters:MarketSearchFilters)=>Object.keys(filters.attributes??{}).length>0;
export function SearchFilterBar({filters,setFilters,dark,words,list,browseColumns=3,onBrowseColumns,allowLayout=true,tab,guide=false,facets={},colors=[],categories=[],open,onLayout,onFilter,onSection}:{filters:MarketSearchFilters;setFilters:(f:MarketSearchFilters)=>void;dark:boolean;words:MarketSearchCopy;list:boolean;browseColumns?:2|3;onBrowseColumns?:(columns:2|3)=>void;allowLayout?:boolean;tab?:MarketSearchTab;guide?:boolean;facets?:MarketFacets;colors?:string[];categories?:string[];open?:FilterSection;onLayout:()=>void;onFilter:()=>void;onSection:(section:FilterSection)=>void}){
 const c=palette(dark);
 const chip=(label:string,active:boolean,press:()=>void,section?:FilterSection)=><Pressable key={section??label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active,expanded:section?open===section:undefined}} onPress={press} style={{flexDirection:'row',gap:3,alignItems:'center',paddingHorizontal:6,paddingVertical:8}}><Text numberOfLines={1} style={{fontFamily:F_INTER,fontSize:11.5,fontWeight:'400',color:active||open===section&&section?c.accent:c.muted,maxWidth:130}}>{label}</Text>{section?<Icon name={open===section?'chevron-up':'chevron-down'} size={14} color={active||open===section?c.accent:c.muted}/>:null}</Pressable>;
 const dealToggle=()=>setFilters({...filters,deals:!filters.deals});
 const recentToggle=()=>setFilters({...filters,recent:!filters.recent});
 const sortChip=chip(filters.sort==='sales'?words.relevance:words[filters.sort],filters.sort!=='sales',()=>onSection('sort'),'sort');
 const salesChip=chip(words.sales,filters.sort==='sales',()=>setFilters({...filters,sort:'sales'}));
 const attributeChips=MARKET_ATTRIBUTES.filter(a=>facets[a]?.length||filters.attributes?.[a]).map(a=>chip(filters.attributes?.[a]??words[a],!!filters.attributes?.[a],()=>onSection(a),a));

 return <View testID={guide?'guide-filter-bar':'market-filter-bar'} style={{paddingHorizontal:5,borderBottomWidth:0.5,borderBottomColor:c.line}}>
  <View style={{flexDirection:'row',alignItems:'center'}}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1,flexGrow:1}} contentContainerStyle={{alignItems:'center'}}>
    {sortChip}{salesChip}{tab!=='shops'&&tab!=='content'?<>{tab==='all'||guide?chip(words.newOnly,filters.recent,recentToggle):null}{colors.length||filters.color?chip(filters.color??words.color,!!filters.color,()=>onSection('color'),'color'):null}{categories.length||filters.category?chip(filters.category??words.category,!!filters.category,()=>onSection('category'),'category'):null}{attributeChips}{chip(words.dealsOnly,!!filters.deals,dealToggle)}</>:null}
   </ScrollView>
   {allowLayout&&tab==='browse'&&onBrowseColumns?<View testID="search-browse-layout" style={{flexDirection:'row',alignItems:'center',gap:2}}>
    {([2,3] as const).map(columns=><Pressable key={columns} testID={'search-browse-columns-'+columns} accessibilityRole="button" accessibilityLabel={columns===2?words.twoColumns:words.threeColumns} accessibilityState={{selected:browseColumns===columns}} onPress={()=>onBrowseColumns(columns)} hitSlop={3} style={{minWidth:26,minHeight:32,alignItems:'center',justifyContent:'center',borderRadius:6,backgroundColor:browseColumns===columns?c.soft:'transparent'}}><Text style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',color:browseColumns===columns?c.accent:c.muted}}>{columns}</Text></Pressable>)}
   </View>:allowLayout?<Pressable accessibilityRole="button" accessibilityLabel={list?words.grid:words.list} onPress={onLayout} hitSlop={5} style={{padding:7}}><GeneralShoppingLineIcon name={list?'grid':'compact'} size={20} color={c.muted}/></Pressable>:null}
   {tab!=='content'?<Pressable accessibilityRole="button" accessibilityLabel={words.filter} onPress={onFilter} hitSlop={5} style={{padding:7}}><GeneralShoppingLineIcon name="filter" size={21} color={filters.color||filters.category||filters.stock||filters.recent||filters.deals||selectedAttributes(filters)||filters.currency?c.accent:c.muted}/></Pressable>:null}
  </View>
  {!guide&&tab==='shops'?<Pressable testID="shop-deals-filter" accessibilityRole="button" accessibilityLabel={words.shopDeals} accessibilityState={{selected:!!filters.deals}} onPress={dealToggle} style={{marginHorizontal:6,marginBottom:5,borderWidth:.5,borderColor:c.accent,borderRadius:12,backgroundColor:filters.deals?c.accent:c.bg,paddingVertical:6,alignItems:'center'}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:filters.deals?c.bg:c.accent}}>{words.shopDeals}</Text></Pressable>:null}
 </View>;
}
type FacetProps={colors:string[];categories:string[];facets:MarketFacets;priceRanges:PriceRange[]};
function setFacet(filters:MarketSearchFilters,section:'color'|'category'|MarketAttribute,value:string|null):MarketSearchFilters{
 if(section==='color'||section==='category')return {...filters,[section]:value};
 const attributes={...filters.attributes};if(value===null)delete attributes[section];else attributes[section]=value;return {...filters,attributes};
}
const getFacet=(filters:MarketSearchFilters,section:'color'|'category'|MarketAttribute)=>section==='color'||section==='category'?filters[section]:filters.attributes?.[section]??null;
const valuesFor=(props:FacetProps,section:'color'|'category'|MarketAttribute)=>section==='color'?props.colors:section==='category'?props.categories:props.facets[section]??[];
function sortOptions(filters:MarketSearchFilters,ranges:PriceRange[]):MarketSearchSort[]{
 return ['relevance','sales','newest',...(filters.currency||ranges.length===1?['price_asc','price_desc'] as const:[])];
}
function chooseSort(filters:MarketSearchFilters,sort:MarketSearchSort,ranges:PriceRange[]):MarketSearchFilters{
 return {...filters,sort,...(sort==='price_asc'||sort==='price_desc'?{currency:filters.currency??ranges[0]?.currency}:{})};
}
export function SearchInlineFilter(props:FacetProps&{section:Exclude<FilterSection,'all'>;filters:MarketSearchFilters;dark:boolean;words:MarketSearchCopy;onApply:(v:MarketSearchFilters)=>void}){
 const {section,filters,dark,words,onApply}=props,c=palette(dark);
 const options=section==='sort'?sortOptions(filters,props.priceRanges).map(sort=>({label:words[sort],active:filters.sort===sort,action:()=>onApply(chooseSort(filters,sort,props.priceRanges))})): [{label:words.all,active:getFacet(filters,section)===null,action:()=>onApply(setFacet(filters,section,null))},...valuesFor(props,section).map(value=>({label:value,active:getFacet(filters,section)===value,action:()=>onApply(setFacet(filters,section,value))}))];
 return <ScrollView testID={'search-inline-'+section} nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{maxHeight:290,backgroundColor:c.bg,borderBottomWidth:.5,borderBottomColor:c.line}} contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',paddingHorizontal:9,paddingVertical:4}}>
  {options.map(({label,active,action})=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={action} style={{width:section==='sort'?'100%':'50%',minHeight:43,justifyContent:'center',paddingHorizontal:5,borderBottomWidth:section==='sort'?.5:0,borderBottomColor:c.line}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:active?c.accent:c.ink}}>{label}</Text></Pressable>)}
  {section!=='sort'&&options.length===1?<Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.muted,padding:8}}>{words.noFacet}</Text>:null}
 </ScrollView>;
}
export function SearchFilterPanel(props:FacetProps&{initial:MarketSearchFilters;dark:boolean;words:MarketSearchCopy;recentLabel:string;closeLabel:string;onClose:()=>void;onApply:(value:MarketSearchFilters)=>void}){
 const {initial,dark,words,recentLabel,closeLabel,onClose,onApply}=props,c=palette(dark),[draft,setDraft]=React.useState(initial);
 const sections=['availability','price',...(props.colors.length||initial.color?['color'] as const:[]),...(props.categories.length||initial.category?['category'] as const:[]),...MARKET_ATTRIBUTES.filter(key=>valuesFor(props,key).length||getFacet(initial,key))] as const;
 const [section,setSection]=React.useState<(typeof sections)[number]>('availability');
 const [min,setMin]=React.useState(initial.minPrice===undefined?'':String(initial.minPrice/100)),[max,setMax]=React.useState(initial.maxPrice===undefined?'':String(initial.maxPrice/100));
 const currency=draft.currency??(props.priceRanges.length===1?props.priceRanges[0].currency:undefined),range=props.priceRanges.find(r=>r.currency===currency);
 const amount=(val:string)=>val.trim()===''?undefined:/^\d{1,8}([.,]\d{1,2})?$/.test(val.trim())?Math.round(Number(val.replace(',','.'))*100):NaN;
 const minPrice=amount(min),maxPrice=amount(max),valid=(!min&&!max||!!currency)&&!Number.isNaN(minPrice)&&!Number.isNaN(maxPrice)&&(minPrice===undefined||maxPrice===undefined||minPrice<=maxPrice);
 const option=(label:string,active:boolean,press:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={press} style={{backgroundColor:active?c.accent:c.soft,borderRadius:7,paddingHorizontal:10,paddingVertical:9}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:active?c.bg:c.ink}}>{label}</Text></Pressable>;
 const group=(key:'color'|'category'|MarketAttribute)=><View key={key} style={{gap:7}}><Text style={{fontFamily:F_INTER,fontSize:12,color:c.ink}}>{words[key]}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{option(words.all,getFacet(draft,key)===null,()=>setDraft(setFacet(draft,key,null)))}{valuesFor(props,key).map(v=>option(v,getFacet(draft,key)===v,()=>setDraft(setFacet(draft,key,v))))}</View></View>;
 return <View style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#0005',justifyContent:'flex-end'}}>
  <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={{flex:1}}/>
  <View testID="search-full-filter" style={{height:'81%',backgroundColor:c.bg,borderTopLeftRadius:14,borderTopRightRadius:14,padding:10,gap:10}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',minHeight:38}}><Text style={{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:c.ink}}>{words.filter}</Text><Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={{position:'absolute',right:4}}><Icon name="close" size={21} color={c.ink}/></Pressable></View>
   <View style={{flex:1,flexDirection:'row',gap:8}}>
    <ScrollView style={{width:88,flexGrow:0,backgroundColor:c.soft,borderRadius:7}} contentContainerStyle={{paddingBottom:6}}>{sections.map(key=><Pressable key={key} accessibilityRole="button" accessibilityState={{selected:section===key}} onPress={()=>setSection(key)} style={{paddingHorizontal:7,paddingVertical:14,backgroundColor:section===key?c.bg:c.soft}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:section===key?c.accent:c.muted}}>{words[key]}</Text></Pressable>)}</ScrollView>
    <ScrollView keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{gap:14,paddingBottom:12}}>
     {section==='availability'?<><Text style={{fontFamily:F_INTER,color:c.ink,fontSize:12}}>{words.availability}</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{option(words.stock,draft.stock,()=>setDraft({...draft,stock:!draft.stock}))}{option(recentLabel,draft.recent,()=>setDraft({...draft,recent:!draft.recent}))}{option(words.deals,!!draft.deals,()=>setDraft({...draft,deals:!draft.deals}))}</View></>:section==='price'?<>
      {props.priceRanges.length>1?<View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{props.priceRanges.map(r=>option(r.currency,currency===r.currency,()=>{setDraft({...draft,currency:r.currency});setMin('');setMax('');}))}</View>:null}
      {range?<Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.muted}}>{generalMoney(range.min,range.currency)} – {generalMoney(range.max,range.currency)}</Text>:null}
      {range&&range.max>range.min?<View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{Array.from({length:3},(_,i)=>{const lo=Math.floor(range.min+(range.max-range.min)*i/3),hi=Math.floor(range.min+(range.max-range.min)*(i+1)/3);return option((lo/100).toFixed(2)+' – '+(hi/100).toFixed(2),minPrice===lo&&maxPrice===hi,()=>{setMin(String(lo/100));setMax(String(hi/100));});})}</View>:null}
      <View style={{flexDirection:'row',gap:5}}>{([[words.minPrice,min,setMin],[words.maxPrice,max,setMax]] as const).map(([label,value,set])=><TextInput key={label} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.muted} keyboardType="decimal-pad" value={value} onChangeText={set} style={{flex:1,minWidth:0,backgroundColor:c.soft,borderRadius:6,padding:8,color:c.ink,fontFamily:F_INTER,fontSize:11.5}}/>)}</View>
     </>:group(section)}
    </ScrollView>
   </View>
   <View style={{flexDirection:'row',gap:8}}><Pressable accessibilityRole="button" onPress={()=>{setDraft(DEFAULT_MARKET_FILTERS);setMin('');setMax('');}} style={{flex:1,backgroundColor:c.soft,borderRadius:8,padding:12,alignItems:'center'}}><Text style={{fontFamily:F_INTER,fontSize:12,color:c.ink}}>{words.reset}</Text></Pressable><Pressable accessibilityRole="button" disabled={!valid} accessibilityState={{disabled:!valid}} onPress={()=>onApply({...draft,currency:draft.currency??(minPrice!==undefined||maxPrice!==undefined?currency:undefined),minPrice,maxPrice})} style={{flex:1,backgroundColor:c.accent,opacity:valid?1:.5,borderRadius:8,padding:12,alignItems:'center'}}><Text style={{fontFamily:F_INTER,fontSize:12,color:c.bg}}>{words.apply}</Text></Pressable></View>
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
type CardProps={product:GeneralProduct;marketId:string;dark:boolean;words:MarketSearchCopy;locale?:WantissLocale;metadata?:ProductSearchMetadata;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void};
type CardKind='all'|'products'|'deals'|'recent'|'browse'|'content';
const photoRatio:Record<CardKind,number>={all:1,products:0.82,deals:0.82,recent:1,browse:0.74,content:0.86};
const textMeta={fontFamily:F_INTER,fontSize:11,fontWeight:'400' as const};
const optionWord:Record<WantissLocale,string>={en:'options',fr:'options',ht:'opsyon',es:'opciones','zh-Hans':'款可选'};
const engagementWords:Record<WantissLocale,Record<'sold'|'saved'|'views',string>>={
 en:{sold:'sold',saved:'saved',views:'views'},fr:{sold:'vendus',saved:'enregistrements',views:'vues'},ht:{sold:'vann',saved:'anrejistre',views:'vizit'},es:{sold:'vendidos',saved:'guardados',views:'vistas'},'zh-Hans':{sold:'件已售',saved:'人收藏',views:'次浏览'}
};
export function generalEngagementLabel(product:GeneralProduct,locale:WantissLocale='en'){
 const engagement=generalCardEngagement(product);
 if(!engagement)return undefined;
 const singular:Partial<Record<WantissLocale,Partial<Record<'sold'|'saved'|'views',string>>>>={en:{views:'view'},fr:{sold:'vendu',saved:'enregistrement',views:'vue'},es:{sold:'vendido',saved:'guardado',views:'vista'}};
 const word=engagement.count===1?singular[locale]?.[engagement.kind]??engagementWords[locale][engagement.kind]:engagementWords[locale][engagement.kind];
 return engagement.count.toLocaleString(locale==='ht'?'fr-HT':locale)+' '+word;
}
function ResultFacts({product,dark,words,metadata,locale='en',compact=false,includeReviews=true}:{product:GeneralProduct;dark:boolean;words:MarketSearchCopy;metadata?:ProductSearchMetadata;locale?:WantissLocale;compact?:boolean;includeReviews?:boolean}){
 const c=palette(dark),facts=generalCardFacts(product),comparison=displayedComparison(product),saving=Math.max(0,comparison-product.price_minor),size=compact?10:11,engagement=generalEngagementLabel(product,locale);
 return <View testID="search-card-facts" style={{gap:3}}>
  {includeReviews&&metadata&&metadata.review_count>0&&metadata.rating!==null?<Text numberOfLines={1} style={{...textMeta,fontSize:size,color:c.muted}}>★ {metadata.rating.toFixed(1)} · {metadata.review_count} {words.ratings}</Text>:null}
  {saving>0?<View style={{flexDirection:'row',gap:4,flexWrap:'wrap',alignItems:'baseline'}}><Text style={{...textMeta,fontSize:size,color:c.accent}}>{words.saveAmount} {generalMoney(saving,product.currency)}</Text><Text style={{...textMeta,fontSize:size,color:c.muted,textDecorationLine:'line-through'}}>{generalMoney(comparison,product.currency)}</Text></View>:null}
  {engagement||facts.availableOptions>1?<View style={{flexDirection:'row',alignItems:'center',gap:4,flexWrap:'wrap'}}>
   {engagement?<Text style={{...textMeta,fontSize:size,color:c.muted}}>{engagement}</Text>:null}
   {facts.availableOptions>1?<Text style={{...textMeta,fontSize:size,color:c.muted}}>{engagement?'· ':''}{facts.availableOptions} {optionWord[locale]}</Text>:null}
  </View>:null}
  {(facts.colors.length||facts.optionLabels.length)>0?<Text numberOfLines={1} style={{...textMeta,fontSize:size,color:c.muted}}>{(facts.colors.length?facts.colors:facts.optionLabels).join(' · ')}</Text>:null}
 </View>;
}

/** Format the recorded publication day, never the product's most recent edit date. */
export function searchArrivalDate(product:Pick<GeneralProduct,'first_published_at'|'published_at'>,locale:WantissLocale='en'){
 const value=product.first_published_at??product.published_at;
 const day=typeof value==='string'?value.match(/^\d{4}-\d{2}-\d{2}(?=T|$)/)?.[0]:undefined;
 if(!day)return undefined;
 const stamp=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(stamp))return undefined;
 const date=new Date(stamp);
 if(date.toISOString().slice(0,10)!==day)return undefined;
 return new Intl.DateTimeFormat(locale==='ht'?'fr-HT':locale,{month:'2-digit',day:'2-digit',timeZone:'UTC'}).format(date);
}

/** Native horizontal paging; first two photos are signed in the cover batch.
 * Later photos are loaded on actual interaction, never one full gallery per grid card. */
export function ResultPhoto({product,marketId,dark,words,metadata,onProduct,kind}:CardProps&{kind:CardKind}){
 const c=palette(dark),previews=useGeneralPreviewPhotos(marketId,product.id),readGallery=useGeneralGalleryReader(marketId);
 const [gallery,setGallery]=React.useState<Awaited<ReturnType<typeof readGallery>>>();
 const [width,setWidth]=React.useState(0),[index,setIndex]=React.useState(0),[busy,setBusy]=React.useState(false),[failed,setFailed]=React.useState(false);
 const active=React.useRef(true),pending=React.useRef(false),pager=React.useRef<ScrollView>(null),target=React.useRef<number|undefined>(undefined);
 const photos=gallery??previews,total=gallery?.length??Math.max(previews.length,metadata?.photo_count??0);
 React.useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
 const loadGallery=async()=>{
  if(gallery||pending.current)return;
  pending.current=true;setBusy(true);setFailed(false);
  try{const rows=(await readGallery(product.id)).filter(row=>!!row.url);if(!active.current)return;if(rows.length)setGallery(rows);else{target.current=undefined;setFailed(true);}}
  catch{target.current=undefined;if(active.current)setFailed(true);}finally{pending.current=false;if(active.current)setBusy(false);}
 };
 React.useEffect(()=>{
  if(target.current===undefined||!width||!photos.length)return;
  if(!gallery&&target.current>=photos.length)return;
  const next=target.current%photos.length;
  target.current=undefined;pager.current?.scrollTo({x:next*width,y:0,animated:true});
  setIndex(next);
 },[gallery,width,photos.length]);
 const advance=()=>{
  if(!photos.length||busy)return;
  const next=gallery?(index+1)%gallery.length:index+1;
  if(next<photos.length&&width){pager.current?.scrollTo({x:next*width,y:0,animated:true});setIndex(next);if(!gallery)void loadGallery();}
  else{target.current=next;void loadGallery();}
 };
 const photoAt=(idx:number)=><Pressable key={photos[idx]?.id??'unavailable'} accessibilityRole="button" accessibilityLabel={product.title} onPress={()=>onProduct(product)} style={{width:width||'100%',height:'100%',justifyContent:'center',alignItems:'center'}}>
  {photos[idx]?.url&&Math.abs(index-idx)<=1?<Image source={{uri:photos[idx].url}} contentFit="cover" recyclingKey={photos[idx].id} style={{width:'100%',height:'100%'}}/>:!photos[idx]?.url?<Icon name="image-outline" accessibilityLabel={words.imageUnavailable} size={23} color={c.muted}/>:null}
 </Pressable>;
 return <View testID={'search-photo-'+kind} onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{position:'relative',aspectRatio:photoRatio[kind],borderRadius:7,overflow:'hidden',backgroundColor:c.soft}}>
  {width>0&&photos.length>0?<ScrollView ref={pager} testID={'search-photo-pager-'+product.id} horizontal pagingEnabled nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} bounces={false} scrollEnabled={photos.length>1}
    onScrollBeginDrag={()=>{if(!gallery)void loadGallery();}}
    onScroll={event=>{const page=Math.max(0,Math.min(photos.length-1,Math.round(event.nativeEvent.contentOffset.x/width)));setIndex(current=>current===page?current:page);}}
    scrollEventThrottle={32} style={{flex:1}} contentContainerStyle={{height:'100%'}}>{photos.map((_,idx)=>photoAt(idx))}</ScrollView>:photoAt(0)}
  {photos.length>0&&(total>1||!metadata&&!gallery)?<Pressable accessibilityRole="button" accessibilityLabel={failed?words.retry:words.nextPhoto} accessibilityState={{busy}} onPress={advance} hitSlop={5} style={{position:'absolute',bottom:5,alignSelf:'center',backgroundColor:'#27232A88',paddingHorizontal:5,paddingVertical:4,borderRadius:9,flexDirection:'row',gap:3,alignItems:'center'}}>
   {failed||busy?<Icon name={failed?'refresh':'dots-horizontal'} color="#FFF" size={11}/>:null}
   {total>1?<View style={{flexDirection:'row',gap:3}}>{Array.from({length:Math.min(total,5)},(_,i)=><View key={i} testID={i===Math.min(index,4)?'search-photo-current-'+(index+1)+'-of-'+total:undefined} style={{width:4,height:4,borderRadius:2,backgroundColor:i===Math.min(index,4)?'#FFF':'#FFFFFF80'}}/>)}</View>:<Icon name="image-multiple-outline" color="#FFF" size={11}/>}
   {gallery&&total>5?<Text style={{color:'#FFF',fontSize:9}}>{index+1}/{gallery.length}</Text>:null}
  </Pressable>:null}
 </View>;
}
function MerchantLink({product,dark,words,onShop,pill=true}:{product:GeneralProduct;dark:boolean;words:MarketSearchCopy;onShop?:CardProps['onShop'];pill?:boolean}){
 const c=palette(dark);
 if(!onShop)return null;
 return <Pressable accessibilityRole="button" accessibilityLabel={words.shop+' '+product.merchant_name} onPress={()=>onShop(product)} style={{flexDirection:'row',alignItems:'center',gap:2,paddingHorizontal:pill?5:0,paddingVertical:3,borderRadius:6,alignSelf:'flex-start',maxWidth:'100%',backgroundColor:pill?c.soft:'transparent'}}><Text numberOfLines={1} style={{...textMeta,color:c.muted,flexShrink:1}}>{product.merchant_name}</Text><Icon name="chevron-right" size={13} color={c.muted}/></Pressable>;
}
function CommerceResultCard(props:CardProps&{kind:'all'|'products'|'deals'|'recent';list?:boolean}){
 const {product,dark,words,metadata,onProduct,kind}=props,c=palette(dark),comparison=displayedComparison(product),saving=Math.max(0,comparison-product.price_minor);
 const fresh=metadata?.recent===true||product.is_new===true;
 const published=kind==='recent'&&fresh?searchArrivalDate(product,props.locale):undefined;
 return <View testID={'search-card-'+kind} style={{gap:props.list?9:4,marginBottom:props.list?9:11,minWidth:0,flexDirection:props.list?'row':'column'}}>
  <View style={{width:props.list?'38%':'100%'}}><ResultPhoto {...props}/>{published?<View testID="search-recent-date" pointerEvents="none" accessibilityLabel={words.newArrival+': '+published} style={{position:'absolute',top:0,left:0,borderBottomRightRadius:5,borderTopLeftRadius:7,paddingHorizontal:5,paddingVertical:3,backgroundColor:'#29232AB8'}}><Text style={{fontFamily:F_INTER,color:'#FFF',fontSize:10.5,fontWeight:'400'}}>{published}</Text></View>:null}</View>
  <View style={{paddingHorizontal:2,gap:3,flex:props.list?1:undefined,minWidth:0,justifyContent:props.list?'space-between':'flex-start'}}>
   <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:16,color:c.ink}}>{saving>0?<Text style={{...textMeta,color:c.accent}}>{words.deals} · </Text>:null}{kind==='recent'?generalCardTitle(product):product.title}</Text></Pressable>
   {(fresh&&kind!=='recent')||(metadata&&metadata.review_count>0&&metadata.rating!==null)?<View style={{flexDirection:'row',gap:5,flexWrap:'wrap',alignItems:'center'}}>
    {fresh&&kind!=='recent'?<Text style={{...textMeta,color:c.accent}}>{words.newArrival}</Text>:null}
    {metadata&&metadata.review_count>0&&metadata.rating!==null?<Text style={{...textMeta,color:c.muted}}>★ {metadata.rating.toFixed(1)} · {metadata.review_count} {words.ratings}</Text>:null}
   </View>:null}
   <View style={{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',gap:4}}>
    <Text style={{fontFamily:F_INTER,fontSize:14,fontWeight:'400',color:c.accent}}>{generalMoney(product.price_minor,product.currency)}</Text>
    {kind!=='recent'&&metadata&&metadata.units_30d>0?<Text style={{...textMeta,color:c.muted}}>{metadata.units_30d} {words.sold}</Text>:null}
   </View>
   {kind==='recent'?<ResultFacts {...props} includeReviews={false}/>:saving>0?<View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5}}><Text style={{...textMeta,color:c.accent}}>{words.saveAmount} {generalMoney(saving,product.currency)}</Text><Text style={{...textMeta,textDecorationLine:'line-through',color:c.muted}}>{generalMoney(comparison,product.currency)}</Text></View>:null}
   <MerchantLink {...props}/>
  </View>
 </View>;
}
function BrowseResultCard(props:CardProps&{list:boolean;compact?:boolean}){
 const {product,dark,onProduct}=props,c=palette(dark);
 return <View testID="search-card-browse" style={{gap:props.compact?4:7,marginBottom:props.compact?9:11,minWidth:0,flexDirection:props.list?'row':'column'}}>
  <View style={{width:props.list?'38%':'100%'}}><ResultPhoto {...props} kind="browse"/></View><View style={{flex:props.list?1:undefined,gap:4,minWidth:0}}>
  <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:props.compact?11.5:12,lineHeight:props.compact?15:16,fontWeight:'400',color:c.ink}}>{generalCardTitle(product)}</Text></Pressable>

  <View style={{flexDirection:'row',alignItems:'baseline',gap:5,flexWrap:'wrap'}}><Text style={{fontFamily:F_INTER,fontSize:props.compact?12.5:14,color:c.accent,fontWeight:'400'}}>{generalMoney(product.price_minor,product.currency)}</Text></View>
  <ResultFacts {...props}/>
  <MerchantLink {...props}/>
 </View></View>;
}
function ContentResultCard(props:CardProps&{review?:ShoppingContent[string]}){
 const {product,dark,words,onProduct,review,metadata}=props,c=palette(dark),cover=useGeneralCover(props.marketId,product.id);
 return <View testID="search-card-content" style={{flexDirection:'row',gap:7,marginBottom:12,minWidth:0}}>
  <View style={{width:'38%'}}><ResultPhoto {...props} kind="content"/></View><View style={{flex:1,minWidth:0,gap:5}}>
  <Pressable accessibilityRole="button" onPress={()=>onProduct(product)}><Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:12,lineHeight:16,color:c.ink}}>{product.title}</Text></Pressable>
  {review?<View style={{backgroundColor:c.soft,padding:6,borderRadius:6,gap:3}}><Text style={{...textMeta,color:c.muted}}>{words.review} · {review.rating}/5</Text>{review.body?<Text numberOfLines={2} style={{fontFamily:F_INTER,fontSize:11.5,color:c.ink}}>{review.body}</Text>:null}</View>:null}
  <Pressable accessibilityRole="button" onPress={()=>onProduct(product)} style={{backgroundColor:c.soft,borderRadius:6,padding:4,flexDirection:'row',gap:5,alignItems:'center'}}>
   {cover?.url?<Image source={{uri:cover.url}} contentFit="cover" style={{width:30,height:30,borderRadius:4}}/>:null}
   <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={1} style={{...textMeta,color:c.ink}}>{product.title}</Text><View style={{flexDirection:'row',alignItems:'baseline',gap:4,flexWrap:'wrap'}}><Text style={{fontFamily:F_INTER,fontSize:12,color:c.accent,fontWeight:'400'}}>{generalMoney(product.price_minor,product.currency)}</Text>{metadata&&metadata.units_30d>0?<Text numberOfLines={1} style={{...textMeta,color:c.muted}}>{metadata.units_30d} {words.sold}</Text>:null}</View></View>
  </Pressable>
  <View style={{flex:1}}/><MerchantLink {...props}/>
 </View></View>;
}
export function SearchProductResults({products,marketId,dark,words,locale,list,browseColumns=3,shops,tab,content,metadata,shopExamples,onProduct,onShop,onExposureRef,onExposureLayout}:{products:GeneralProduct[];marketId:string;dark:boolean;words:MarketSearchCopy;locale?:WantissLocale;list:boolean;browseColumns?:2|3;shops:boolean;tab?:MarketSearchTab;content?:ShoppingContent;metadata?:SearchMetadata;shopExamples?:ShopSearchPreviews;onProduct:(p:GeneralProduct)=>void;onShop?:(p:GeneralProduct)=>void;onExposureRef?:(id:string,view:View|null)=>void;onExposureLayout?:()=>void}){
 const c=palette(dark),kind=tab??'all',columns=kind==='browse'?browseColumns:2;
 if(kind==='browse')list=false;
 const cards=(rows:GeneralProduct[])=>rows.map(product=>{
  const props={product,marketId,dark,words,locale,onProduct,onShop,metadata:metadata?.[product.id]};
  const card=kind==='browse'?<BrowseResultCard key={product.id} {...props} list={list} compact={columns===3}/>:kind==='content'?<ContentResultCard key={product.id} {...props} review={content?.[product.id]}/>:<CommerceResultCard key={product.id} {...props} list={list} kind={kind==='shops'?'all':kind}/>;
  return onExposureRef?<View key={product.id} collapsable={false} ref={view=>onExposureRef(product.id,view)} onLayout={onExposureLayout}>{card}</View>:card;
 });
 if(shops)return <View testID="market-search-list" style={{gap:3}}>{products.map(product=>{
  const profile=shopExamples?.[product.business_id];
  return <View ref={onExposureRef?view=>onExposureRef(product.id,view):undefined} collapsable={onExposureRef?false:undefined} onLayout={onExposureLayout} testID="market-search-shop-row" key={product.business_id} style={{paddingTop:8,paddingBottom:11,gap:7,borderBottomWidth:.5,borderBottomColor:c.line}}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{width:35,height:35,borderRadius:8,backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}}><Text style={{fontFamily:F_INTER,fontSize:13,color:c.accent,fontWeight:'400'}}>{Array.from(product.merchant_name.trim())[0]?.toUpperCase()??''}</Text></View>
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
 return list||kind==='content'?<View testID={gridId}>{cards(products)}</View>:<View testID={gridId} style={{flexDirection:'row',gap:6}}>{Array.from({length:columns},(_,col)=><View key={col} style={{flex:1,minWidth:0}}>{cards(products.filter((_,i)=>i%columns===col))}</View>)}</View>;
}

export function SearchEmptyState({dark,words,tab,height,onRetry,filtered=false}:{dark:boolean;words:MarketSearchCopy;tab:MarketSearchTab;height:number;onRetry:()=>void;filtered?:boolean}){
 const c=palette(dark);
 return <View testID={'market-search-empty-'+tab} style={{minHeight:filtered?185:Math.max(250,height*.59),justifyContent:'center',alignItems:'center',gap:10,paddingHorizontal:24}}>
  <View style={{width:62,height:62,borderRadius:31,backgroundColor:c.soft,justifyContent:'center',alignItems:'center'}}>{tab==='shops'?<GeneralShoppingLineIcon name="shop" color={c.accent} size={31}/>:<Icon name="magnify" color={c.accent} size={31}/>}</View>
  <Text style={{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:c.ink,textAlign:'center'}}>{tab==='recent'?words.emptyRecent:tab==='shops'?words.emptyShops:words.emptyProducts}</Text>
  {filtered?<Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.muted,textAlign:'center'}}>{words.adjust}</Text>:null}
  <Pressable accessibilityRole="button" onPress={onRetry} style={{backgroundColor:c.soft,borderRadius:9,paddingHorizontal:14,paddingVertical:8}}><Text style={{fontFamily:F_INTER,fontSize:11.5,color:c.accent}}>{filtered?words.reset:words.refresh}</Text></Pressable>
 </View>;
}
export function SearchResultsLoading({dark,label,tab,list=false,browseColumns=3}:{dark:boolean;label:string;tab:MarketSearchTab;list?:boolean;browseColumns?:2|3}){
 const c=palette(dark),shops=tab==='shops';
 if(tab==='browse')list=false;
 return <View testID="search-results-loading" accessibilityRole="progressbar" accessibilityLabel={label} style={{gap:12,paddingTop:5}}>
  {[0,1,2].map(row=>shops?<View key={row} style={{gap:7}}><View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:35,height:35,borderRadius:8,backgroundColor:c.soft}}/><View style={{height:10,width:'55%',borderRadius:4,backgroundColor:c.soft}}/></View><View style={{flexDirection:'row',gap:5}}>{[0,1,2].map(col=><View key={col} style={{flex:1,aspectRatio:1,borderRadius:6,backgroundColor:c.soft}}/>)}</View></View>:list||tab==='content'?<View key={row} style={{flexDirection:'row',gap:8}}><View style={{width:'38%',aspectRatio:photoRatio[tab],borderRadius:7,backgroundColor:c.soft}}/><View style={{flex:1,gap:9,paddingTop:4}}>{[90,65,40].map(width=><View key={width} style={{width:(width+'%') as `${number}%`,height:10,borderRadius:4,backgroundColor:c.soft}}/>)}</View></View>:<View key={row} style={{flexDirection:'row',gap:6}}>{Array.from({length:tab==='browse'?browseColumns:2},(_,col)=><View key={col} style={{flex:1,gap:5}}><View style={{aspectRatio:photoRatio[tab],borderRadius:7,backgroundColor:c.soft}}/><View style={{height:10,width:'85%',backgroundColor:c.soft,borderRadius:4}}/><View style={{height:9,width:'50%',backgroundColor:c.soft,borderRadius:4}}/></View>)}</View>)}
 </View>;
}
