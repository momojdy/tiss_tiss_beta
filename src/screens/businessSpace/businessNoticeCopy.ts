import type {WantissLocale} from '../../lib/locales';
const messages:Record<string,string[]>={
  "Category": [
    "Catégorie",
    "Kategori",
    "Categoría",
    "分类"
  ],
  "Choose product category": [
    "Choisir la catégorie du produit",
    "Chwazi kategori pwodwi a",
    "Elegir la categoría del producto",
    "选择商品分类"
  ],
  "Choose a product category": [
    "Choisir une catégorie de produit",
    "Chwazi yon kategori pwodwi",
    "Elige una categoría de producto",
    "请选择商品分类"
  ],
  "Select a specific product type before submitting this listing.": [
    "Sélectionnez un type de produit précis avant d’envoyer cette fiche.",
    "Chwazi kalite pwodwi egzak la anvan ou soumèt fich sa a.",
    "Selecciona un tipo de producto específico antes de enviar la ficha.",
    "提交商品前请选择具体商品类型。"
  ],
  "Legacy category. Use Edit and republish product to choose a specific type.": [
    "Ancienne catégorie. Modifiez et republiez le produit pour choisir un type précis.",
    "Ansyen kategori. Modifye epi repibliye pwodwi a pou chwazi kalite egzak la.",
    "Categoría anterior. Edita y vuelve a publicar el producto para elegir un tipo específico.",
    "旧分类。请编辑并重新发布商品以选择具体类型。"
  ],
  "Search product types": [
    "Rechercher un type de produit",
    "Chèche kalite pwodwi",
    "Buscar tipos de producto",
    "搜索商品类型"
  ],
  "Categories could not load.": [
    "Impossible de charger les catégories.",
    "Nou pa t ka chaje kategori yo.",
    "No se pudieron cargar las categorías.",
    "无法加载分类。"
  ],
  "Retry": [
    "Réessayer",
    "Eseye ankò",
    "Reintentar",
    "重试"
  ],
  "Previous": [
    "Précédent",
    "Anvan",
    "Anterior",
    "上一页"
  ],
  "Next": [
    "Suivant",
    "Apre",
    "Siguiente",
    "下一页"
  ],
  "Retry images": [
    "Recharger les images",
    "Rechaje imaj yo",
    "Volver a cargar imágenes",
    "重新加载图片"
  ],
  "No matching categories.": [
    "Aucune catégorie correspondante.",
    "Pa gen kategori ki koresponn.",
    "No hay categorías coincidentes.",
    "没有匹配的分类。"
  ],
  "Mark all as read": [
    "Tout marquer comme lu",
    "Make tout kòm li",
    "Marcar todo como leído",
    "全部标为已读"
  ],
  "No notifications yet": [
    "Aucune notification pour le moment",
    "Poko gen notifikasyon",
    "Aún no hay notificaciones",
    "暂无通知"
  ],
  "Notifications": [
    "Notifications",
    "Notifikasyon",
    "Notificaciones",
    "通知"
  ]
};
export function businessNoticeCopy(locale:WantissLocale,source:string){
 if(locale==='en') return source;
 return messages[source]?.[({fr:0,ht:1,es:2,'zh-Hans':3})[locale]]||source;
}
