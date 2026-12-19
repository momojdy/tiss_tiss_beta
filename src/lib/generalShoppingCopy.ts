import type {WantissLocale} from './locales';
// General shopping-specific copy: never use these translations for another feature.
const copy:Record<string,readonly [string,string,string,string]>={
  "Color": [
    "Couleur",
    "Koulè",
    "Color",
    "颜色"
  ],
  "Colour": [
    "Couleur",
    "Koulè",
    "Color",
    "颜色"
  ],
  "Design": [
    "Motif",
    "Desen",
    "Diseño",
    "图案"
  ],
  "Style": [
    "Style",
    "Stil",
    "Estilo",
    "款式"
  ],
  "Pattern": [
    "Motif",
    "Desen",
    "Estampado",
    "图案"
  ],
  "Finish": [
    "Finition",
    "Fini",
    "Acabado",
    "表面处理"
  ],
  "Design / Color": [
    "Motif / couleur",
    "Desen / koulè",
    "Diseño / color",
    "图案 / 颜色"
  ],
  "Size": [
    "Taille",
    "Gwosè",
    "Talla",
    "尺码"
  ],
  "Variant": [
    "Variante",
    "Varyant",
    "Variante",
    "规格"
  ],
  "Show list": [
    "Afficher la liste",
    "Montre lis la",
    "Mostrar lista",
    "显示列表"
  ],
  "Show grid": [
    "Afficher la grille",
    "Montre griy la",
    "Mostrar cuadrícula",
    "显示网格"
  ],
  "List": [
    "Liste",
    "Lis",
    "Lista",
    "列表"
  ],
  "Grid": [
    "Grille",
    "Griy",
    "Cuadrícula",
    "网格"
  ],
  "Variant-specific photos have not been linked.": [
    "Les photos de cette variante n’ont pas été associées.",
    "Foto pou varyant sa a poko lye.",
    "Las fotos específicas de la variante aún no se han vinculado.",
    "尚未关联此规格的专属照片。"
  ],
  "Unavailable": [
    "Indisponible",
    "Pa disponib",
    "No disponible",
    "不可用"
  ],
  "Enlarge {label}": [
    "Agrandir {label}",
    "Elaji {label}",
    "Ampliar {label}",
    "放大{label}"
  ],
  "Choose an available combination to continue.": [
    "Choisissez une combinaison disponible pour continuer.",
    "Chwazi yon konbinezon ki disponib pou kontinye.",
    "Elige una combinación disponible para continuar.",
    "请选择有货的组合后继续。"
  ],
  "Close product image": [
    "Fermer la photo du produit",
    "Fèmen foto pwodwi a",
    "Cerrar imagen del producto",
    "关闭商品图片"
  ],
  "Couldn't load arrivals": [
    "Impossible de charger les nouveautés",
    "Nou pa t kapab chaje nouvote yo",
    "No se pudieron cargar las novedades",
    "无法加载新品"
  ],
  "Try loading this date again.": [
    "Réessayez de charger cette date.",
    "Eseye chaje dat sa a ankò.",
    "Vuelve a cargar esta fecha.",
    "请重试加载此日期。"
  ],
  "Retry": [
    "Réessayer",
    "Eseye ankò",
    "Reintentar",
    "重试"
  ],
  "No new finds on this date": [
    "Aucune nouveauté à cette date",
    "Pa gen nouvo pwodwi nan dat sa a",
    "No hay novedades en esta fecha",
    "此日期没有新品"
  ],
  "Choose another day to explore new products.": [
    "Choisissez un autre jour pour découvrir de nouveaux produits.",
    "Chwazi yon lòt jou pou dekouvri nouvo pwodwi.",
    "Elige otro día para descubrir nuevos productos.",
    "请选择其他日期查看新品。"
  ],
  "See latest arrivals": [
    "Voir les dernières nouveautés",
    "Gade dènye nouvote yo",
    "Ver las últimas novedades",
    "查看最新到货"
  ],
  "Save {amount}": [
    "Économisez {amount}",
    "Ekonomize {amount}",
    "Ahorra {amount}",
    "省下 {amount}"
  ],
  "{count} options": [
    "{count} options",
    "{count} opsyon",
    "{count} opciones",
    "{count} 个选项"
  ],
  "Similar photos · indexing": [
    "Photos similaires · indexation",
    "Foto ki sanble · ap endekse",
    "Fotos similares · indexando",
    "相似图片 · 正在建立索引"
  ],
  "Similar photos": [
    "Photos similaires",
    "Foto ki sanble",
    "Fotos similares",
    "相似图片"
  ],
  "Related products by text": [
    "Produits associés par texte",
    "Pwodwi ki gen rapò selon tèks",
    "Productos relacionados por texto",
    "文本相关商品"
  ],
  "Results for “{query}”": [
    "Résultats pour « {query} »",
    "Rezilta pou “{query}”",
    "Resultados para «{query}»",
    "“{query}”的搜索结果"
  ],
  "Saved products": [
    "Produits enregistrés",
    "Pwodwi ki anrejistre",
    "Productos guardados",
    "已收藏商品"
  ],
  "Friends’ wishlists": [
    "Listes d’envies des amis",
    "Lis swè zanmi yo",
    "Listas de deseos de amigos",
    "好友心愿单"
  ],
  "Manage": [
    "Gérer",
    "Jere",
    "Gestionar",
    "管理"
  ],
  "Saved collections": [
    "Collections enregistrées",
    "Koleksyon ki anrejistre",
    "Colecciones guardadas",
    "已收藏合集"
  ],
  "All saved": [
    "Tous les produits enregistrés",
    "Tout sa ki anrejistre",
    "Todos los guardados",
    "全部收藏"
  ],
  "Friend": [
    "Ami",
    "Zanmi",
    "Amigo",
    "好友"
  ],
  "Back": [
    "Retour",
    "Retounen",
    "Atrás",
    "返回"
  ],
  "Close": [
    "Fermer",
    "Fèmen",
    "Cerrar",
    "关闭"
  ],
  "Loading…": [
    "Chargement…",
    "Ap chaje…",
    "Cargando…",
    "正在加载…"
  ],
  "Could not load wishlist. Tap to retry.": [
    "Impossible de charger la liste d’envies. Appuyez pour réessayer.",
    "Nou pa t kapab chaje lis swè a. Peze pou eseye ankò.",
    "No se pudo cargar la lista de deseos. Toca para reintentar.",
    "无法加载心愿单。点击重试。"
  ],
  "No shared products.": [
    "Aucun produit partagé.",
    "Pa gen pwodwi pataje.",
    "No hay productos compartidos.",
    "没有分享的商品。"
  ],
  "Wantiss friend": [
    "Ami Wantiss",
    "Zanmi Wantiss",
    "Amigo de Wantiss",
    "Wantiss 好友"
  ],
  "No friends yet.": [
    "Pas encore d’amis.",
    "Ou poko gen zanmi.",
    "Aún no tienes amigos.",
    "暂无好友。"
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
  "Product hidden from recommendations": [
    "Produit masqué des recommandations",
    "Pwodwi a kache nan rekòmandasyon yo",
    "Producto oculto de las recomendaciones",
    "已从推荐中隐藏商品"
  ],
  "Could not hide product": [
    "Impossible de masquer le produit",
    "Nou pa t kapab kache pwodwi a",
    "No se pudo ocultar el producto",
    "无法隐藏商品"
  ],
  "Please try again.": [
    "Veuillez réessayer.",
    "Tanpri eseye ankò.",
    "Inténtalo de nuevo.",
    "请重试。"
  ],
  "Recommendation preferences": [
    "Préférences de recommandation",
    "Preferans rekòmandasyon",
    "Preferencias de recomendaciones",
    "推荐偏好"
  ],
  "Cancel": [
    "Annuler",
    "Anile",
    "Cancelar",
    "取消"
  ],
  "Hidden products": [
    "Produits masqués",
    "Pwodwi ki kache",
    "Productos ocultos",
    "已隐藏商品"
  ],
  "Not interested": [
    "Pas intéressé",
    "Pa enterese",
    "No me interesa",
    "不感兴趣"
  ],
  "Could not save that change. Try again.": [
    "Impossible d’enregistrer cette modification. Réessayez.",
    "Nou pa t kapab anrejistre chanjman sa a. Eseye ankò.",
    "No se pudo guardar el cambio. Inténtalo de nuevo.",
    "无法保存更改。请重试。"
  ],
  "Saved to {name}": [
    "Enregistré dans {name}",
    "Anrejistre nan {name}",
    "Guardado en {name}",
    "已收藏至{name}"
  ],
  "Footprints": [
    "Historique de navigation",
    "Tras vizit ou yo",
    "Historial de navegación",
    "浏览足迹"
  ],
  "Shopping is unavailable in this market.": [
    "Les achats ne sont pas disponibles sur ce marché.",
    "Acha pa disponib nan mache sa a.",
    "Las compras no están disponibles en este mercado.",
    "此市场暂不支持购物。"
  ],
  "Checkout retry storage is unavailable. Payment is disabled.": [
    "Le stockage de reprise de paiement est indisponible. Le paiement est désactivé.",
    "Depo pou reprann peman pa disponib. Peman dezaktive.",
    "El almacenamiento de reintentos de pago no está disponible. El pago está deshabilitado.",
    "无法保存支付重试信息。支付已停用。"
  ],
  "General shopping": [
    "Achats General",
    "Acha General",
    "Compras General",
    "General 购物"
  ],
  "The General catalogue is unavailable in this market.": [
    "Le catalogue General est indisponible sur ce marché.",
    "Katalòg General pa disponib nan mache sa a.",
    "El catálogo General no está disponible en este mercado.",
    "此市场暂不提供 General 商品目录。"
  ],
  "Showcase": [
    "Vitrine",
    "Vitrin",
    "Escaparate",
    "商品展示"
  ],
  "There are no products available in this market yet.": [
    "Aucun produit n’est encore disponible sur ce marché.",
    "Poko gen pwodwi disponib nan mache sa a.",
    "Aún no hay productos disponibles en este mercado.",
    "此市场暂无可用商品。"
  ],
  "Could not refresh products. Pull to retry.": [
    "Impossible d’actualiser les produits. Tirez pour réessayer.",
    "Nou pa t kapab rafrechi pwodwi yo. Rale pou eseye ankò.",
    "No se pudieron actualizar los productos. Desliza para reintentar.",
    "无法刷新商品。下拉重试。"
  ],
  "Confirm checkout": [
    "Confirmer la commande",
    "Konfime kòmann nan",
    "Confirmar pedido",
    "确认结账"
  ],
  "Confirm": [
    "Confirmer",
    "Konfime",
    "Confirmar",
    "确认"
  ],
  "Resume the previously confirmed checkout first.": [
    "Reprenez d’abord la commande précédemment confirmée.",
    "Reprann kòmann ou te deja konfime a anvan.",
    "Reanuda primero el pedido confirmado anteriormente.",
    "请先恢复之前已确认的结账。"
  ],
  "Products could not load": [
    "Impossible de charger les produits",
    "Nou pa t kapab chaje pwodwi yo",
    "No se pudieron cargar los productos",
    "无法加载商品"
  ],
  "Try again to load products in this market.": [
    "Réessayez de charger les produits de ce marché.",
    "Eseye chaje pwodwi ki nan mache sa a ankò.",
    "Vuelve a cargar los productos de este mercado.",
    "请重试加载此市场的商品。"
  ],
  "Selected variants added to cart": [
    "Variantes sélectionnées ajoutées au panier",
    "Varyant ou chwazi yo ajoute nan panye a",
    "Variantes seleccionadas añadidas al carrito",
    "所选规格已加入购物车"
  ],
  "Cart updated": [
    "Panier mis à jour",
    "Panye a ajou",
    "Carrito actualizado",
    "购物车已更新"
  ],
  "Added to your cart": [
    "Ajouté à votre panier",
    "Ajoute nan panye ou",
    "Añadido a tu carrito",
    "已加入购物车"
  ],
  "General orders": [
    "Commandes General",
    "Kòmann General",
    "Pedidos General",
    "General 订单"
  ],
  "Refresh orders": [
    "Actualiser les commandes",
    "Rafrechi kòmann yo",
    "Actualizar pedidos",
    "刷新订单"
  ],
  "Resume card payment": [
    "Reprendre le paiement par carte",
    "Reprann peman ak kat",
    "Reanudar pago con tarjeta",
    "继续银行卡支付"
  ],
  "Cancel before acceptance": [
    "Annuler avant acceptation",
    "Anile anvan yo aksepte",
    "Cancelar antes de la aceptación",
    "商家接单前取消"
  ],
  "Cancel order": [
    "Annuler la commande",
    "Anile kòmann nan",
    "Cancelar pedido",
    "取消订单"
  ],
  "The original payment rail will be refunded.": [
    "Le remboursement sera effectué via le moyen de paiement initial.",
    "Y ap remèt lajan an sou menm mwayen peman ou te itilize a.",
    "El reembolso se realizará mediante el método de pago original.",
    "款项将原路退回。"
  ],
  "Keep order": [
    "Conserver la commande",
    "Kenbe kòmann nan",
    "Mantener pedido",
    "保留订单"
  ],
  "Confirm receipt": [
    "Confirmer la réception",
    "Konfime ou resevwa",
    "Confirmar recepción",
    "确认收货"
  ],
  "Only confirm if you received the goods. This starts the return window.": [
    "Confirmez uniquement si vous avez reçu les marchandises. Le délai de retour commence alors.",
    "Konfime sèlman si ou resevwa machandiz yo. Se lè sa a delè retou a kòmanse.",
    "Confirma solo si recibiste los productos. Esto inicia el plazo de devolución.",
    "仅在收到商品后确认。确认后退货期限开始计算。"
  ],
  "Not received": [
    "Non reçu",
    "Poko resevwa",
    "No recibido",
    "尚未收到"
  ],
  "Received": [
    "Reçu",
    "Resevwa",
    "Recibido",
    "已收到"
  ],
  "Reason for return": [
    "Motif du retour",
    "Rezon pou retou",
    "Motivo de devolución",
    "退货原因"
  ],
  "Request return": [
    "Demander un retour",
    "Mande yon retou",
    "Solicitar devolución",
    "申请退货"
  ],
  "No General orders yet.": [
    "Aucune commande General pour le moment.",
    "Poko gen kòmann General.",
    "Aún no hay pedidos General.",
    "暂无 General 订单。"
  ],
  "No recommendations to show": [
    "Aucune recommandation à afficher",
    "Pa gen rekòmandasyon pou montre",
    "No hay recomendaciones para mostrar",
    "暂无推荐"
  ],
  "Restore hidden products to see more recommendations.": [
    "Restaurez les produits masqués pour voir davantage de recommandations.",
    "Retabli pwodwi ki kache yo pou wè plis rekòmandasyon.",
    "Restaura los productos ocultos para ver más recomendaciones.",
    "恢复隐藏商品以查看更多推荐。"
  ],
  "Could not load saved products": [
    "Impossible de charger les produits enregistrés",
    "Nou pa t kapab chaje pwodwi ou anrejistre yo",
    "No se pudieron cargar los productos guardados",
    "无法加载已收藏商品"
  ],
  "Your saved products": [
    "Vos produits enregistrés",
    "Pwodwi ou anrejistre yo",
    "Tus productos guardados",
    "你的收藏商品"
  ],
  "Try loading your saved products again.": [
    "Réessayez de charger les produits enregistrés.",
    "Eseye chaje pwodwi ou anrejistre yo ankò.",
    "Vuelve a cargar tus productos guardados.",
    "请重试加载收藏商品。"
  ],
  "Save a product to find it here.": [
    "Enregistrez un produit pour le retrouver ici.",
    "Anrejistre yon pwodwi pou jwenn li isit la.",
    "Guarda un producto para encontrarlo aquí.",
    "收藏商品后可在此查看。"
  ],
  "View saved products": [
    "Voir les produits enregistrés",
    "Gade pwodwi ki anrejistre yo",
    "Ver productos guardados",
    "查看收藏商品"
  ],
  "Could not connect to this shop.": [
    "Impossible de se connecter à cette boutique.",
    "Nou pa t kapab konekte ak boutik sa a.",
    "No se pudo conectar con esta tienda.",
    "无法连接此店铺。"
  ],
  "Connecting…": [
    "Connexion…",
    "Ap konekte…",
    "Conectando…",
    "正在连接…"
  ],
  "Loading products": [
    "Chargement des produits",
    "Ap chaje pwodwi yo",
    "Cargando productos",
    "正在加载商品"
  ],
  "Voucher unavailable or conditions not met. Review the voucher or remove it and get a new quote.": [
    "Bon indisponible ou conditions non remplies. Vérifiez-le ou retirez-le, puis demandez un nouveau devis.",
    "Koupon an pa disponib oswa kondisyon yo pa satisfè. Verifye koupon an oswa retire l epi mande yon nouvo pri.",
    "Cupón no disponible o condiciones incumplidas. Revísalo o elimínalo y solicita una nueva cotización.",
    "优惠券不可用或不符合条件。请检查或移除优惠券并重新获取报价。"
  ],
  "You cannot purchase products from your own business.": [
    "Vous ne pouvez pas acheter les produits de votre propre entreprise.",
    "Ou pa ka achte pwodwi nan pwòp biznis ou.",
    "No puedes comprar productos de tu propio negocio.",
    "你不能购买自己商家的商品。"
  ],
  "Checkout is not available for this market or listing.": [
    "Le paiement n’est pas disponible pour ce marché ou cette annonce.",
    "Peman pa disponib pou mache oswa anons sa a.",
    "El pago no está disponible para este mercado o anuncio.",
    "此市场或商品暂不支持结账。"
  ],
  "This item is no longer available for the selected quantity.": [
    "Cet article n’est plus disponible dans la quantité sélectionnée.",
    "Atik sa a pa disponib ankò nan kantite ou chwazi a.",
    "Este artículo ya no está disponible en la cantidad seleccionada.",
    "此商品已无法满足所选数量。"
  ],
  "Open General Orders and resume or check your pending card payment before starting another checkout.": [
    "Ouvrez les commandes General et reprenez ou vérifiez votre paiement par carte en attente avant de passer une autre commande.",
    "Louvri kòmann General yo epi reprann oswa verifye peman kat ki annatant anvan ou kòmanse yon lòt kòmann.",
    "Abre los pedidos General y reanuda o verifica tu pago con tarjeta pendiente antes de iniciar otro pedido.",
    "请先在 General 订单中继续或核实待处理的银行卡支付，再开始新结账。"
  ],
  "A merchant does not deliver to that area or accept the selected pickup method. Change the fulfillment method.": [
    "Un marchand ne livre pas dans cette zone ou n’accepte pas le retrait choisi. Modifiez le mode de livraison ou de retrait.",
    "Yon machann pa livre nan zòn sa a oswa pa aksepte metòd ranmasaj ou chwazi a. Chanje metòd livrezon oswa ranmasaj la.",
    "Un comerciante no entrega en esa zona o no acepta la recogida seleccionada. Cambia el método de entrega o recogida.",
    "有商家不配送至该区域或不支持所选自提方式。请更改履约方式。"
  ],
  "These products cannot yet be combined across currencies.": [
    "Ces produits ne peuvent pas encore être combinés dans différentes devises.",
    "Ou poko ka mete pwodwi sa yo ansanm nan plizyè lajan.",
    "Estos productos aún no se pueden combinar en diferentes monedas.",
    "暂不支持合并不同币种的这些商品。"
  ],
  "Price or stock changed. Refresh your cart and request a new quote.": [
    "Le prix ou le stock a changé. Actualisez le panier et demandez un nouveau devis.",
    "Pri oswa stok chanje. Rafrechi panye a epi mande yon nouvo pri.",
    "El precio o el stock ha cambiado. Actualiza el carrito y solicita una nueva cotización.",
    "价格或库存已变化。请刷新购物车并重新获取报价。"
  ],
  "Could not confirm. Refresh and retry the same operation before making a new payment.": [
    "Impossible de confirmer. Actualisez et réessayez la même opération avant de faire un nouveau paiement.",
    "Nou pa t kapab konfime. Rafrechi epi eseye menm operasyon an ankò anvan ou fè yon nouvo peman.",
    "No se pudo confirmar. Actualiza y reintenta la misma operación antes de realizar un nuevo pago.",
    "无法确认。请刷新并重试同一操作，再进行新支付。"
  ]
};
const index={fr:0,ht:1,es:2,'zh-Hans':3} as const;
export function generalShoppingText(source:string,locale:WantissLocale,values:Record<string,string|number>={}):string{
 const text=locale==='en'?source:copy[source]?.[index[locale]]??source;
 return text.replace(/\{([a-zA-Z]+)\}/g,(match,key)=>Object.prototype.hasOwnProperty.call(values,key)?String(values[key]):match);
}
