import type {WantissLocale} from './locales';
import type {ChannelFeature} from './homeChannelContract';
import {FEATURE_ENTRY_BASELINE,allowsFeatureEntry,type FeatureEntryRegistry} from './featureEntryRegistry';
import {HOME_FEATURE_SHORTCUTS} from './homeFeatureShortcuts';

export const DIRECTORY_GROUPS=[
 {id:'shopping',sections:[{id:'discover',features:['goodies','bidz']},{id:'logistics',features:['konsoliss']}]},
 {id:'services',sections:[{id:'mobility',features:['woulib','rideza']},{id:'travel',features:['stayz','flyz','habita']},{id:'everyday',features:['services']}]},
 {id:'community',sections:[{id:'entertainment',features:['frenzies','artsLits','gatherz']},{id:'lifestyle',features:['glowz','prezo']}]},
] as const satisfies readonly {id:string;sections:readonly {id:string;features:readonly ChannelFeature[]}[]}[];
export type DirectoryGroupId=typeof DIRECTORY_GROUPS[number]['id'];
export type DirectorySectionId=typeof DIRECTORY_GROUPS[number]['sections'][number]['id'];
export const featureLabel=(feature:ChannelFeature)=>feature==='goodies'?'Goodies':HOME_FEATURE_SHORTCUTS.find(row=>row.feature===feature)?.label??feature;
export function directorySections(registry:FeatureEntryRegistry|null,available:readonly ChannelFeature[]){
 const local=new Set(available);
 return DIRECTORY_GROUPS.map(group=>{const sections=group.sections.map(section=>({id:section.id,features:(section.features as readonly ChannelFeature[]).filter(feature=>local.has(feature)&&FEATURE_ENTRY_BASELINE[feature]!=='unavailable'&&allowsFeatureEntry(registry,feature,false))})).filter(section=>section.features.length);return {id:group.id,sections,features:sections.flatMap(section=>section.features)};}).filter(group=>group.features.length);
}
export function recordDirectoryRecent(current:readonly ChannelFeature[],feature:ChannelFeature):ChannelFeature[]{return [feature,...current.filter(id=>id!==feature)].slice(0,10);}
export function activeDirectorySection(offset:number,contentHeight:number,viewport:number,sections:readonly {id:DirectorySectionId;y:number}[],stickyHeight:number){
 if(!sections.length)return undefined;
 if(contentHeight>viewport&&offset+viewport>=contentHeight-3)return sections[sections.length-1].id;
 let current=sections[0].id;
 for(const section of sections){if(section.y<=Math.max(0,offset)+stickyHeight+3)current=section.id;else break;}
 return current;
}
const en={hub:'Channels',all:'All channels',recent:'Recently used',emptyRecent:'Channels you open will appear here.',my:'My channels',emptyPins:'Add channels to find them quickly.',add:'Add channels',remove:'Remove from My channels',pin:'Add to My channels',up:'Move earlier',down:'Move later',manage:'Manage channels',done:'Done',home:'Return to Home',back:'Back',menu:'Open quick menu',search:'Search channels',empty:'No channels available',retry:'Retry',loading:'Loading channels…',unavailable:'Could not load channels',shopping:'Shopping',services:'Travel & services',community:'Community & lifestyle',discover:'Discover',logistics:'Consolidation',mobility:'Mobility',travel:'Travel & stays',everyday:'Everyday services',entertainment:'Entertainment & events',lifestyle:'Lifestyle',pullRefresh:'Pull to refresh',releaseRefresh:'Release to refresh',pullFurther:'Pull further for channels',releaseHub:'Release to open channels',refreshing:'Refreshing…',refreshFailed:'Could not refresh. Try again.',offline:'Connect to the internet to open channels.',clear:'Clear search'};
type Copy=typeof en;
const localized:Record<WantissLocale,Copy>={
 en,
 fr:{hub:'Canaux',all:'Tous les canaux',recent:'Utilisés récemment',emptyRecent:'Les canaux ouverts apparaîtront ici.',my:'Mes canaux',emptyPins:'Ajoutez des canaux pour les retrouver.',add:'Ajouter des canaux',remove:'Retirer de mes canaux',pin:'Ajouter à mes canaux',up:'Déplacer vers le haut',down:'Déplacer vers le bas',manage:'Gérer les canaux',done:'Terminé',home:'Retour à l’accueil',back:'Retour',menu:'Ouvrir le menu rapide',search:'Rechercher des canaux',empty:'Aucun canal disponible',retry:'Réessayer',loading:'Chargement des canaux…',unavailable:'Impossible de charger les canaux',shopping:'Achats',services:'Voyages et services',community:'Communauté et loisirs',discover:'Découvrir',logistics:'Consolidation',mobility:'Mobilité',travel:'Voyages et séjours',everyday:'Services quotidiens',entertainment:'Divertissement et événements',lifestyle:'Mode de vie',pullRefresh:'Tirer pour actualiser',releaseRefresh:'Relâcher pour actualiser',pullFurther:'Tirer davantage pour les canaux',releaseHub:'Relâcher pour ouvrir les canaux',refreshing:'Actualisation…',refreshFailed:'Actualisation impossible. Réessayez.',offline:'Connectez-vous pour ouvrir les canaux.',clear:'Effacer la recherche'},
 ht:{hub:'Chanèl',all:'Tout chanèl yo',recent:'Itilize dènyèman',emptyRecent:'Chanèl ou ouvri yo ap parèt isit la.',my:'Chanèl mwen',emptyPins:'Ajoute chanèl pou jwenn yo pi vit.',add:'Ajoute chanèl',remove:'Retire nan chanèl mwen',pin:'Ajoute nan chanèl mwen',up:'Deplase pi wo',down:'Deplase pi ba',manage:'Jere chanèl yo',done:'Fini',home:'Retounen akèy',back:'Retounen',menu:'Ouvri meni rapid',search:'Chèche chanèl',empty:'Pa gen chanèl disponib',retry:'Eseye ankò',loading:'Ap chaje chanèl yo…',unavailable:'Pa ka chaje chanèl yo',shopping:'Acha',services:'Vwayaj ak sèvis',community:'Kominote ak lwazi',discover:'Dekouvri',logistics:'Konsolidasyon',mobility:'Transpò',travel:'Vwayaj ak sejou',everyday:'Sèvis chak jou',entertainment:'Lwazi ak evènman',lifestyle:'Mòdvi',pullRefresh:'Rale pou rafrechi',releaseRefresh:'Lage pou rafrechi',pullFurther:'Rale plis pou chanèl yo',releaseHub:'Lage pou ouvri chanèl yo',refreshing:'Ap rafrechi…',refreshFailed:'Pa ka rafrechi. Eseye ankò.',offline:'Konekte sou entènèt pou ouvri chanèl yo.',clear:'Efase rechèch'},
 es:{hub:'Canales',all:'Todos los canales',recent:'Usados recientemente',emptyRecent:'Los canales que abras aparecerán aquí.',my:'Mis canales',emptyPins:'Añade canales para encontrarlos rápido.',add:'Añadir canales',remove:'Quitar de mis canales',pin:'Añadir a mis canales',up:'Mover hacia arriba',down:'Mover hacia abajo',manage:'Gestionar canales',done:'Listo',home:'Volver al inicio',back:'Atrás',menu:'Abrir menú rápido',search:'Buscar canales',empty:'No hay canales disponibles',retry:'Reintentar',loading:'Cargando canales…',unavailable:'No se pudieron cargar los canales',shopping:'Compras',services:'Viajes y servicios',community:'Comunidad y estilo de vida',discover:'Explorar',logistics:'Consolidación',mobility:'Movilidad',travel:'Viajes y estancias',everyday:'Servicios diarios',entertainment:'Ocio y eventos',lifestyle:'Estilo de vida',pullRefresh:'Desliza para actualizar',releaseRefresh:'Suelta para actualizar',pullFurther:'Desliza más para ver canales',releaseHub:'Suelta para abrir canales',refreshing:'Actualizando…',refreshFailed:'No se pudo actualizar. Reintenta.',offline:'Conéctate para abrir los canales.',clear:'Borrar búsqueda'},
 'zh-Hans':{hub:'频道',all:'全部频道',recent:'最近使用',emptyRecent:'打开过的频道将在此显示。',my:'我的频道',emptyPins:'添加频道以便快速访问。',add:'添加频道',remove:'从我的频道移除',pin:'添加到我的频道',up:'向前移动',down:'向后移动',manage:'管理频道',done:'完成',home:'返回首页',back:'返回',menu:'打开快捷菜单',search:'搜索频道',empty:'暂无可用频道',retry:'重试',loading:'正在加载频道…',unavailable:'无法加载频道',shopping:'购物',services:'旅行和服务',community:'社区和生活',discover:'发现',logistics:'集运',mobility:'出行',travel:'旅行及住宿',everyday:'日常服务',entertainment:'娱乐和活动',lifestyle:'生活方式',pullRefresh:'下拉刷新',releaseRefresh:'松开刷新',pullFurther:'继续下拉查看频道',releaseHub:'松开打开频道',refreshing:'正在刷新…',refreshFailed:'刷新失败，请重试。',offline:'请联网后打开频道。',clear:'清除搜索'},
};
export const directoryCopy=(locale:WantissLocale)=>localized[locale]??en;

const pullHints:Record<WantissLocale,string>={en:'Your channels are one pull away',fr:'Vos canaux à portée de geste',ht:'Chanèl ou yo toupre',es:'Tus canales a un gesto de distancia','zh-Hans':'常用频道随手可达'};
export const directoryPullHint=(locale:WantissLocale)=>pullHints[locale]??pullHints.en;

const quickAccess:Record<WantissLocale,string>={en:'Quick access',fr:'Accès rapide',ht:'Aksè rapid',es:'Acceso rápido','zh-Hans':'快捷访问'};
export const directoryQuickAccess=(locale:WantissLocale)=>quickAccess[locale]??quickAccess.en;
export function directoryShortcuts(recent:readonly ChannelFeature[],suggested:readonly ChannelFeature[]){
 const usesHistory=recent.length>=5;
 return {usesHistory,features:[...new Set(usesHistory?recent:[...recent,...suggested])].slice(0,10)};
}
