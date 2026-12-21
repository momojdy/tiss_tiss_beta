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
  ],
  "JUST IN": ["NOUVEAUTÉ", "FÈK RIVE", "RECIÉN LLEGADO", "新品"],
  "NEW": ["NOUVEAU", "NOUVO", "NUEVO", "新品"],
  "SHOWCASE": ["VITRINE", "VITRIN", "ESCAPARATE", "精选展示"],
  "SHOP": ["BOUTIQUE", "BOUTIK", "TIENDA", "店铺"],
  "New arrivals": ["Nouveautés", "Nouvo arivaj", "Novedades", "新品上市"],
  "New arrivals calendar": ["Calendrier des nouveautés", "Kalandriye nouvo arivaj", "Calendario de novedades", "新品日历"],
  "{count} new": ["{count} nouveautés", "{count} nouvo", "{count} novedades", "{count} 件新品"],
  "{count} products": ["{count} produits", "{count} pwodwi", "{count} productos", "{count} 件商品"],
  "{count} followers": ["{count} abonnés", "{count} abòne", "{count} seguidores", "{count} 位关注者"],
  "{count} reviews": ["{count} avis", "{count} evalyasyon", "{count} reseñas", "{count} 条评价"],
  "Products": ["Produits", "Pwodwi", "Productos", "商品"],
  "Categories": ["Catégories", "Kategori", "Categorías", "分类"],
  "New": ["Nouveau", "Nouvo", "Nuevo", "新品"],
  "Message": ["Message", "Mesaj", "Mensaje", "消息"],
  "Recommended": ["Recommandés", "Rekòmande", "Recomendados", "推荐"],
  "Sales": ["Ventes", "Lavant", "Ventas", "销量"],
  "Newest": ["Les plus récents", "Sa ki pi resan", "Más recientes", "最新"],
  "Price": ["Prix", "Pri", "Precio", "价格"],
  "All finds": ["Toutes les trouvailles", "Tout pwodwi", "Todos los hallazgos", "全部商品"],
  "Special offers": ["Offres spéciales", "Òf espesyal", "Ofertas especiales", "特别优惠"],
  "Popular": ["Populaires", "Popilè", "Populares", "热门"],
  "Vouchers": ["Bons de réduction", "Koupon", "Cupones", "优惠券"],
  "Shop editions": ["Éditions de la boutique", "Edisyon boutik la", "Ediciones de la tienda", "店铺精选"],
  "Local delivery": ["Livraison locale", "Livrezon lokal", "Entrega local", "本地配送"],
  "Saved": ["Enregistrés", "Anrejistre", "Guardados", "已收藏"],
  "Recently viewed": ["Vus récemment", "Wè resamman", "Vistos recientemente", "最近浏览"],
  "Bestsellers": ["Meilleures ventes", "Sa ki vann plis", "Más vendidos", "畅销"],
  "Open cart": ["Ouvrir le panier", "Louvri panye a", "Abrir carrito", "打开购物车"],
  "Open Wantiss quick menu": ["Ouvrir le menu rapide Wantiss", "Louvri meni rapid Wantiss", "Abrir menú rápido de Wantiss", "打开 Wantiss 快捷菜单"],
  "View availability for {title}": ["Voir la disponibilité de {title}", "Gade disponiblite {title}", "Consultar disponibilidad de {title}", "查看 {title} 的库存"],
  "Choose options for {title}": ["Choisir les options pour {title}", "Chwazi opsyon pou {title}", "Elegir opciones de {title}", "选择 {title} 的规格"],
  "Save {title}": ["Enregistrer {title}", "Anrejistre {title}", "Guardar {title}", "收藏 {title}"],
  "Unsave {title}": ["Retirer {title} des favoris", "Retire {title} nan sa ki anrejistre yo", "Quitar {title} de guardados", "取消收藏 {title}"],
  "Choose another day to explore this shop’s releases.": ["Choisissez un autre jour pour découvrir les nouveautés de cette boutique.", "Chwazi yon lòt jou pou dekouvri nouvo pwodwi boutik sa a.", "Elige otro día para descubrir las novedades de esta tienda.", "选择其他日期查看这家店的新品。"],
  "Explore our collection": ["Découvrez notre collection", "Dekouvri koleksyon nou an", "Explora nuestra colección", "探索我们的系列"],
  "Shop all": ["Tout voir", "Wè tout", "Ver todo", "查看全部"],
  "Shop picks": ["Sélection de la boutique", "Chwa boutik la", "Selección de la tienda", "店铺精选"],
  "View all": ["Tout voir", "Wè tout", "Ver todo", "查看全部"],
  "Shop home": ["Accueil de la boutique", "Akèy boutik la", "Inicio de la tienda", "店铺首页"],
  "Message this shop": ["Envoyer un message à cette boutique", "Voye mesaj bay boutik sa a", "Enviar mensaje a esta tienda", "联系店铺"],
  "Product options": ["Options du produit", "Opsyon pwodwi", "Opciones del producto", "商品选项"],
  "Current seller": ["Vendeur actuel", "Vandè aktyèl la", "Vendedor actual", "当前卖家"],
  "In stock · {count}": ["En stock · {count}", "An stok · {count}", "En stock · {count}", "有货 · {count}"],
  "Out of stock": ["Rupture de stock", "Pa gen stok", "Agotado", "缺货"],
  "Price drops": ["Baisses de prix", "Bès pri", "Bajadas de precio", "降价"],
  "Back in stock": ["De nouveau en stock", "Tounen an stok", "De nuevo en stock", "到货提醒"],
  "New promotions": ["Nouvelles promotions", "Nouvo pwomosyon", "Nuevas promociones", "新优惠"],
  "Shopping alerts": ["Alertes d'achat", "Alèt acha", "Alertas de compras", "购物提醒"],
  "Compare sellers": ["Comparer les vendeurs", "Konpare vandè yo", "Comparar vendedores", "比较卖家"],
  "Manage saved products": ["Gérer les produits enregistrés", "Jere pwodwi anrejistre yo", "Gestionar productos guardados", "管理已收藏商品"],
  "Unavailable product": ["Produit indisponible", "Pwodwi pa disponib", "Producto no disponible", "商品不可用"],
  "Search with a photo": ["Rechercher par photo", "Chèche ak foto", "Buscar con una foto", "拍照搜商品"],
  "Scan a listing code": ["Scanner le code d'une annonce", "Eskane kòd yon anons", "Escanear código de producto", "扫描商品码"],
  "Take a photo": ["Prendre une photo", "Pran yon foto", "Tomar una foto", "拍照"],
  "Choose from photos": ["Choisir dans les photos", "Chwazi nan foto yo", "Elegir de la galería", "从相册选择"],
  "Choose an image of the item you want to find.": ["Choisissez une image de l’article à rechercher.", "Chwazi yon imaj atik ou vle jwenn nan.", "Elige una imagen del artículo que quieres encontrar.", "选择要查找的商品图片。"],
  "Searching your photo…": ["Recherche de votre photo…", "N ap chèche foto w la…", "Buscando tu foto…", "正在搜索图片…"],
  "Similar products": ["Produits similaires", "Pwodwi ki sanble", "Productos similares", "相似商品"],
  "Filter visual matches": ["Filtrer les résultats visuels", "Filtre rezilta foto yo", "Filtrar coincidencias visuales", "筛选图片结果"],
  "Photo search results": ["Résultats par photo", "Rezilta rechèch foto yo", "Resultados por foto", "图片搜索结果"],
  "Selected photo": ["Photo sélectionnée", "Foto ou chwazi a", "Foto seleccionada", "已选图片"],
  "Change photo": ["Changer de photo", "Chanje foto", "Cambiar foto", "更换图片"],
  "Best match": ["Meilleure correspondance", "Pi bon rezilta", "Mejor coincidencia", "最匹配"],
  "Most sold": ["Les plus vendus", "Sa ki vann plis", "Más vendidos", "销量优先"],
  "Price: low to high": ["Prix croissant", "Pri: ba rive wo", "Precio: de menor a mayor", "价格从低到高"],
  "Price: high to low": ["Prix décroissant", "Pri: wo rive ba", "Precio: de mayor a menor", "价格从高到低"],
  "Filter": ["Filtres", "Filtre", "Filtros", "筛选"],
  "Sort": ["Trier", "Triye", "Ordenar", "排序"],
  "All matches": ["Tous les résultats", "Tout rezilta", "Todas las coincidencias", "全部匹配"],
  "No matches for these filters": ["Aucun résultat pour ces filtres", "Pa gen rezilta pou filtè sa yo", "No hay coincidencias con estos filtros", "没有符合筛选条件的结果"],
  "Clear filters": ["Effacer les filtres", "Efase filtè yo", "Borrar filtros", "清除筛选"],
  "No similar products from other sellers.": ["Aucun produit similaire chez les autres vendeurs.", "Pa gen pwodwi ki sanble nan lòt boutik.", "No hay productos similares de otros vendedores.", "其他卖家暂无相似商品。"],
  "No visually similar products found.": ["Aucun produit visuellement similaire trouvé.", "Nou pa jwenn pwodwi ki sanble ak foto a.", "No se encontraron productos visualmente similares.", "未找到相似商品。"],
  "Some catalogue photos are still being indexed.": ["Certaines photos du catalogue sont encore en cours d’indexation.", "Y ap toujou endekse kèk foto nan katalòg la.", "Algunas fotos del catálogo aún se están indexando.", "部分商品图片仍在建立索引。"],
  "Photo search unavailable. Try again.": ["La recherche par photo est indisponible. Réessayez.", "Rechèch pa foto pa disponib. Eseye ankò.", "La búsqueda por foto no está disponible. Inténtalo de nuevo.", "图片搜索暂不可用，请重试。"],
  "Reconnect to search.": ["Reconnectez-vous pour rechercher.", "Rekonekte pou chèche.", "Vuelve a conectarte para buscar.", "连接网络后再搜索。"],
  "Choose a shopping country to search.": ["Choisissez un pays d’achat pour rechercher.", "Chwazi yon peyi pou achte anvan ou chèche.", "Elige un país de compra para buscar.", "请选择购物国家后搜索。"],
  "Camera permission is required.": ["L’accès à l’appareil photo est nécessaire.", "Ou dwe bay pèmisyon pou kamera a.", "Se necesita permiso de cámara.", "需要相机权限。"],
  "This input could not be read. Try again.": ["Ce contenu n’a pas pu être lu. Réessayez.", "Nou pa t ka li sa a. Eseye ankò.", "No se pudo leer este contenido. Inténtalo de nuevo.", "无法读取内容，请重试。"],
  "Open camera": ["Ouvrir la caméra", "Louvri kamera a", "Abrir cámara", "打开相机"],
  "Flash": ["Flash", "Flach", "Flash", "闪光灯"],
  "Open scanner": ["Ouvrir le scanner", "Louvri eskanè a", "Abrir escáner", "打开扫码器"],
  "These results expired. Try again.": ["Ces résultats ont expiré. Réessayez.", "Rezilta sa yo ekspire. Eseye ankò.", "Estos resultados caducaron. Inténtalo de nuevo.", "结果已过期，请重试。"],
  "Search timed out. Try again.": ["La recherche a expiré. Réessayez.", "Rechèch la pran twòp tan. Eseye ankò.", "La búsqueda agotó el tiempo de espera. Inténtalo de nuevo.", "搜索超时，请重试。"],
  "No eligible listing matches this code.": ["Aucune annonce disponible ne correspond à ce code.", "Pa gen anons disponib pou kòd sa a.", "Ningún anuncio disponible coincide con este código.", "未找到与此码匹配的可用商品。"],
  "No exact listing matches this photo.": ["Aucune annonce exacte ne correspond à cette photo.", "Pa gen anons ki koresponn egzakteman ak foto a.", "Ningún anuncio coincide exactamente con esta foto.", "未找到与图片完全匹配的商品。"],
  "Search could not load. Try again.": ["La recherche n’a pas pu se charger. Réessayez.", "Rechèch la pa t ka chaje. Eseye ankò.", "No se pudo cargar la búsqueda. Inténtalo de nuevo.", "无法加载搜索，请重试。"],
  "Use a verified Wantiss listing QR code or a supported barcode.": ["Utilisez un QR code Wantiss vérifié ou un code-barres compatible.", "Itilize yon kòd QR Wantiss verifye oswa yon kòdba ki sipòte.", "Usa un código QR Wantiss verificado o un código de barras compatible.", "使用已验证的 Wantiss 商品二维码或受支持的条形码。"],
  "This photo could not be read. Try again.": ["Cette photo n’a pas pu être lue. Réessayez.", "Nou pa t ka li foto sa a. Eseye ankò.", "No se pudo leer esta foto. Inténtalo de nuevo.", "无法读取此图片，请重试。"],
  "Choose a photo with one supported listing code.": ["Choisissez une photo contenant un seul code compatible.", "Chwazi yon foto ki gen yon sèl kòd anons ki sipòte.", "Elige una foto con un solo código compatible.", "请选择仅包含一个受支持商品码的图片。"],
  "Exact listing matches": ["Annonces correspondant exactement", "Anons ki matche egzakteman", "Coincidencias exactas de anuncios", "精确匹配的商品"],
  "Could not open your photo library. Try again.": ["Impossible d’ouvrir votre photothèque. Réessayez.", "Nou pa t ka louvri galri foto w la. Eseye ankò.", "No se pudo abrir tu galería. Inténtalo de nuevo.", "无法打开相册，请重试。"],
  "Sign in to search by photo.": ["Connectez-vous pour rechercher par photo.", "Konekte sou kont ou pou chèche ak foto.", "Inicia sesión para buscar por foto.", "登录后使用图片搜索。"],
  "Live": ["En direct", "An dirèk", "En directo", "直播"],
  "Followed shops": ["Boutiques suivies", "Boutik ou swiv", "Tiendas seguidas", "已关注店铺"],
  "Rewards": ["Récompenses", "Rekonpans", "Recompensas", "奖励"],
  "Saved finds": ["Trouvailles enregistrées", "Pwodwi anrejistre", "Hallazgos guardados", "已收藏好物"],
  "Returns": ["Retours", "Retou", "Devoluciones", "退货"],
  "View": ["Voir", "Wè", "Ver", "查看"],
  "Remove": ["Retirer", "Retire", "Quitar", "移除"],
  "Restore": ["Restaurer", "Retabli", "Restaurar", "恢复"],
  "Save alerts": ["Enregistrer les alertes", "Anrejistre alèt yo", "Guardar alertas", "保存提醒"],
  "Saving…": ["Enregistrement…", "N ap anrejistre…", "Guardando…", "正在保存…"],
  "Could not load alerts · Retry": ["Impossible de charger les alertes · Réessayer", "Nou pa t ka chaje alèt yo · Eseye ankò", "No se pudieron cargar las alertas · Reintentar", "无法加载提醒 · 重试"],
  "Could not load sellers · Retry": ["Impossible de charger les vendeurs · Réessayer", "Nou pa t ka chaje vandè yo · Eseye ankò", "No se pudieron cargar los vendedores · Reintentar", "无法加载卖家 · 重试"],
  "Only the same verified supplier item and exact variant in your shopping country. Delivery is checked separately.": ["Uniquement le même article fournisseur vérifié et la variante exacte dans votre pays d’achat. La livraison est vérifiée séparément.", "Sèlman menm atik founisè verifye a ak menm varyant nan peyi w ap achte a. Livrezon verifye apa.", "Solo el mismo artículo de proveedor verificado y la variante exacta en tu país de compra. La entrega se comprueba por separado.", "仅显示购物国家中已验证的同款同规格商品。配送另行核实。"],
  "No verified matching sellers are available for this variant.": ["Aucun vendeur correspondant vérifié pour cette variante.", "Pa gen vandè verifye ki matche ak varyant sa a.", "No hay vendedores verificados que coincidan con esta variante.", "此规格暂无已验证的匹配卖家。"],
  "Observed price history": ["Historique des prix observés", "Istwa pri ki anrejistre", "Historial de precios observados", "已记录价格历史"],
  "Notifications appear in Wantiss. Alerts follow this exact variant and start from the current price and stock.": ["Les notifications apparaissent dans Wantiss. Les alertes suivent cette variante exacte à partir du prix et du stock actuels.", "Notifikasyon yo parèt nan Wantiss. Alèt yo swiv varyant sa a depi pri ak stok aktyèl la.", "Las notificaciones aparecen en Wantiss. Las alertas siguen esta variante exacta desde el precio y stock actuales.", "通知将在 Wantiss 中显示。提醒针对该规格，从当前价格和库存开始。"],
  "No observed price changes yet. Turn on an alert to begin tracking.": ["Aucune variation de prix observée. Activez une alerte pour commencer le suivi.", "Poko gen chanjman pri anrejistre. Aktive yon alèt pou kòmanse swiv.", "Aún no hay cambios de precio observados. Activa una alerta para iniciar el seguimiento.", "暂无价格变动记录。开启提醒即可追踪。"],
  "No available saved products.": ["Aucun produit enregistré disponible.", "Pa gen pwodwi anrejistre ki disponib.", "No hay productos guardados disponibles.", "没有可用的已收藏商品。"],
  "No hidden products.": ["Aucun produit masqué.", "Pa gen pwodwi kache.", "No hay productos ocultos.", "没有已隐藏商品。"],
  "Go back": ["Retour", "Tounen", "Volver", "返回"],
  "You’ve reached your limit of 50 photo searches per hour.": ["Vous avez atteint votre limite de 50 recherches par photo par heure.", "Ou rive nan limit 50 rechèch pa foto pa èdtan.", "Has alcanzado el límite de 50 búsquedas por foto por hora.", "您已达到每小时 50 次图片搜索的上限。"],
  "Search again in {time}": ["Nouvelle recherche dans {time}", "Chèche ankò nan {time}", "Vuelve a buscar en {time}", "{time} 后可再次搜索"],
  "You can search again now.": ["Vous pouvez rechercher à nouveau.", "Ou ka chèche ankò kounye a.", "Ya puedes volver a buscar.", "现在可以再次搜索。"],
  "Too many photo searches. Try again later.": ["Trop de recherches par photo. Réessayez plus tard.", "Twòp rechèch pa foto. Eseye ankò pita.", "Demasiadas búsquedas por foto. Inténtalo más tarde.", "图片搜索过于频繁，请稍后重试。"],
  "Resize results": ["Redimensionner les résultats", "Ajiste gwosè rezilta yo", "Cambiar tamaño de resultados", "调整结果面板"],
  "Similar items": ["Articles similaires", "Atik ki sanble", "Artículos similares", "相似商品"],
  "Other sellers": ["Autres vendeurs", "Lòt vandè", "Otros vendedores", "其他卖家"],
  "Search": ["Rechercher", "Chèche", "Buscar", "搜索"]
};
const index={fr:0,ht:1,es:2,'zh-Hans':3} as const;
export function generalShoppingText(source:string,locale:WantissLocale,values:Record<string,string|number>={}):string{
 const text=locale==='en'?source:copy[source]?.[index[locale]]??source;
 return text.replace(/\{([a-zA-Z]+)\}/g,(match,key)=>Object.prototype.hasOwnProperty.call(values,key)?String(values[key]):match);
}
