import type {WantissLocale} from './locales';
// General UI copy, independent of feature-specific meanings. English is the fallback.
const rows: readonly (readonly [string,string,string,string,string])[] = [
  [
    "After you save, you’ll need to wait 120 days before you can change your nationality again.",
    "Après l’enregistrement, vous devrez attendre 120 jours avant de pouvoir modifier à nouveau votre nationalité.",
    "Apre ou fin anrejistre chwa a, w ap bezwen tann 120 jou anvan ou ka chanje nasyonalite w ankò.",
    "Después de guardar, tendrás que esperar 120 días para volver a cambiar tu nacionalidad.",
    "保存后，您需要等待 120 天才能再次更改国籍。"
  ],
  [
    "Settings",
    "Paramètres",
    "Paramèt",
    "Configuración",
    "设置"
  ],
  [
    "ACCOUNT",
    "COMPTE",
    "KONT",
    "CUENTA",
    "账户"
  ],
  [
    "PREFERENCES",
    "PRÉFÉRENCES",
    "PREFERANS",
    "PREFERENCIAS",
    "偏好设置"
  ],
  [
    "PRIVACY & SUPPORT",
    "CONFIDENTIALITÉ ET ASSISTANCE",
    "VI PRIVE AK SIPÒ",
    "PRIVACIDAD Y AYUDA",
    "隐私与支持"
  ],
  [
    "Account & Security",
    "Compte et sécurité",
    "Kont ak sekirite",
    "Cuenta y seguridad",
    "账户与安全"
  ],
  [
    "Personal Information",
    "Informations personnelles",
    "Enfòmasyon pèsonèl",
    "Información personal",
    "个人信息"
  ],
  [
    "Addresses",
    "Adresses",
    "Adrès",
    "Direcciones",
    "地址"
  ],
  [
    "Language",
    "Langue",
    "Lang",
    "Idioma",
    "语言"
  ],
  [
    "Region & Currency",
    "Région et devise",
    "Rejyon ak lajan",
    "Región y moneda",
    "地区与货币"
  ],
  [
    "Notifications",
    "Notifications",
    "Notifikasyon",
    "Notificaciones",
    "通知"
  ],
  [
    "Privacy & Permissions",
    "Confidentialité et autorisations",
    "Vi prive ak otorizasyon",
    "Privacidad y permisos",
    "隐私与权限"
  ],
  [
    "Help Center",
    "Centre d'aide",
    "Sant èd",
    "Centro de ayuda",
    "帮助中心"
  ],
  [
    "About Wantiss",
    "À propos de Wantiss",
    "Sou Wantiss",
    "Acerca de Wantiss",
    "关于 Wantiss"
  ],
  [
    "Appearance",
    "Apparence",
    "Aparans",
    "Apariencia",
    "外观"
  ],
  [
    "Dark",
    "Sombre",
    "Fonse",
    "Oscuro",
    "深色"
  ],
  [
    "Light",
    "Clair",
    "Klè",
    "Claro",
    "浅色"
  ],
  [
    "Switch Account",
    "Changer de compte",
    "Chanje kont",
    "Cambiar de cuenta",
    "切换账户"
  ],
  [
    "Log Out",
    "Se déconnecter",
    "Dekonekte",
    "Cerrar sesión",
    "退出登录"
  ],
  [
    "Log out",
    "Se déconnecter",
    "Dekonekte",
    "Cerrar sesión",
    "退出登录"
  ],
  [
    "Are you sure you want to log out of Wantiss?",
    "Voulez-vous vraiment vous déconnecter de Wantiss ?",
    "Èske ou sèten ou vle dekonekte ak Wantiss?",
    "¿Seguro que deseas cerrar sesión en Wantiss?",
    "确定要退出 Wantiss 吗？"
  ],
  [
    "Cancel",
    "Annuler",
    "Anile",
    "Cancelar",
    "取消"
  ],
  [
    "Back",
    "Retour",
    "Retounen",
    "Volver",
    "返回"
  ],
  [
    "App language",
    "Langue de l'application",
    "Lang aplikasyon an",
    "Idioma de la aplicación",
    "应用语言"
  ],
  [
    "Choose your preferred language. This preference is saved to your Wantiss account.",
    "Choisissez votre langue préférée. Ce choix est enregistré dans votre compte Wantiss.",
    "Chwazi lang ou prefere a. Chwa sa a anrejistre nan kont Wantiss ou.",
    "Elige tu idioma preferido. Esta preferencia se guarda en tu cuenta Wantiss.",
    "选择您的首选语言。此偏好将保存在您的 Wantiss 账户中。"
  ],
  [
    "Loading your settings…",
    "Chargement de vos paramètres…",
    "N ap chaje paramèt ou yo…",
    "Cargando tu configuración…",
    "正在加载设置…"
  ],
  [
    "Saving your changes…",
    "Enregistrement des modifications…",
    "N ap anrejistre chanjman ou yo…",
    "Guardando tus cambios…",
    "正在保存更改…"
  ],
  [
    "Changes saved",
    "Modifications enregistrées",
    "Chanjman yo anrejistre",
    "Cambios guardados",
    "更改已保存"
  ],
  [
    "Could not save settings",
    "Impossible d'enregistrer les paramètres",
    "Nou pa t ka anrejistre paramèt yo",
    "No se pudo guardar la configuración",
    "无法保存设置"
  ],
  [
    "Could not load settings",
    "Impossible de charger les paramètres",
    "Nou pa t ka chaje paramèt yo",
    "No se pudo cargar la configuración",
    "无法加载设置"
  ],
  [
    "Please try again.",
    "Veuillez réessayer.",
    "Tanpri eseye ankò.",
    "Inténtalo de nuevo.",
    "请重试。"
  ],
  [
    "Please sign in again.",
    "Veuillez vous reconnecter.",
    "Tanpri konekte ankò.",
    "Vuelve a iniciar sesión.",
    "请重新登录。"
  ],
  [
    "Home",
    "Accueil",
    "Akèy",
    "Inicio",
    "首页"
  ],
  [
    "Showcase",
    "Vitrine",
    "Vitrin",
    "Vitrina",
    "展示"
  ],
  [
    "Messages",
    "Messages",
    "Mesaj",
    "Mensajes",
    "消息"
  ],
  [
    "Cart",
    "Panier",
    "Panyen",
    "Carrito",
    "购物车"
  ],
  [
    "Me",
    "Moi",
    "Mwen",
    "Yo",
    "我的"
  ],
  [
    "Favs",
    "Favoris",
    "Favori",
    "Favoritos",
    "收藏"
  ],
  [
    "For you",
    "Pour vous",
    "Pou ou",
    "Para ti",
    "为你推荐"
  ],
  [
    "For You",
    "Pour vous",
    "Pou ou",
    "Para ti",
    "为你推荐"
  ],
  [
    "Flash",
    "Flash",
    "Flash",
    "Flash",
    "闪购"
  ],
  [
    "Locals",
    "Local",
    "Lokal",
    "Locales",
    "本地"
  ],
  [
    "New Arrivals",
    "Nouveautés",
    "Nouvo atik",
    "Novedades",
    "新品"
  ],
  [
    "Live",
    "Direct",
    "An dirèk",
    "En vivo",
    "直播"
  ],
  [
    "Categories...",
    "Catégories…",
    "Kategori…",
    "Categorías…",
    "分类…"
  ],
  [
    "search",
    "chercher",
    "chèche",
    "buscar",
    "搜索"
  ],
  [
    "Search Wantiss",
    "Rechercher sur Wantiss",
    "Chèche sou Wantiss",
    "Buscar en Wantiss",
    "搜索 Wantiss"
  ],
  [
    "Shopping country",
    "Pays d'achat",
    "Peyi pou achte",
    "País de compra",
    "购物国家"
  ],
  [
    "Confirm",
    "Confirmer",
    "Konfime",
    "Confirmar",
    "确认"
  ],
  [
    "Close",
    "Fermer",
    "Fèmen",
    "Cerrar",
    "关闭"
  ],
  [
    "Retry",
    "Réessayer",
    "Eseye ankò",
    "Reintentar",
    "重试"
  ],
  [
    "Try again",
    "Réessayer",
    "Eseye ankò",
    "Inténtalo de nuevo",
    "重试"
  ],
  [
    "My Favorites",
    "Mes favoris",
    "Favori mwen yo",
    "Mis favoritos",
    "我的收藏"
  ],
  [
    "My Reviews",
    "Mes avis",
    "Opinyon mwen yo",
    "Mis reseñas",
    "我的评价"
  ],
  [
    "Member",
    "Membre",
    "Manm",
    "Miembro",
    "会员"
  ],
  [
    "Business Space",
    "Espace professionnel",
    "Espas biznis",
    "Espacio empresarial",
    "商家中心"
  ],
  [
    "Apply",
    "Appliquer",
    "Aplike",
    "Aplicar",
    "应用"
  ],
  [
    "Saving…",
    "Enregistrement…",
    "N ap anrejistre…",
    "Guardando…",
    "正在保存…"
  ],
  [
    "Apply to all features",
    "Appliquer à toutes les fonctionnalités",
    "Aplike pou tout fonksyon yo",
    "Aplicar a todas las funciones",
    "应用于所有功能"
  ],
  [
    "You can still change each feature separately.",
    "Vous pouvez toujours modifier chaque fonctionnalité séparément.",
    "Ou ka toujou chanje chak fonksyon apa.",
    "Puedes cambiar cada función por separado.",
    "您仍可单独更改每项功能。"
  ],
  [
    "Choose how Main Wantiss looks. Features keep their own appearance unless you apply this choice to all of them.",
    "Choisissez l'apparence de Wantiss. Les fonctionnalités conservent leur apparence sauf si vous appliquez ce choix à toutes.",
    "Chwazi aparans Wantiss. Chak fonksyon kenbe aparans pa li sof si ou aplike chwa a pou tout.",
    "Elige la apariencia de Wantiss. Las funciones conservan su apariencia salvo que apliques esta elección a todas.",
    "选择 Wantiss 的外观。除非应用于所有功能，否则各功能保留自身外观。"
  ],
  [
    "Other buyer account",
    "Autre compte acheteur",
    "Lòt kont achtè",
    "Otra cuenta de comprador",
    "其他买家账户"
  ],
  [
    "Sign in with another buyer account",
    "Connectez-vous avec un autre compte acheteur",
    "Konekte ak yon lòt kont achtè",
    "Inicia sesión con otra cuenta de comprador",
    "使用其他买家账户登录"
  ],
  [
    "Vendor dashboard for this email",
    "Tableau de bord vendeur pour cette adresse e-mail",
    "Tablo vandè pou imel sa a",
    "Panel de vendedor para este correo",
    "此邮箱的商家控制台"
  ],
  [
    "Regional settings",
    "Paramètres régionaux",
    "Paramèt rejyonal",
    "Configuración regional",
    "地区设置"
  ],
  [
    "Region",
    "Région",
    "Rejyon",
    "Región",
    "地区"
  ],
  [
    "Preferred currency",
    "Devise préférée",
    "Lajan prefere",
    "Moneda preferida",
    "首选货币"
  ],
  [
    "Notification preferences",
    "Préférences de notification",
    "Preferans notifikasyon",
    "Preferencias de notificaciones",
    "通知偏好"
  ],
  [
    "Privacy & permissions",
    "Confidentialité et autorisations",
    "Vi prive ak otorizasyon",
    "Privacidad y permisos",
    "隐私与权限"
  ],
  [
    "How can we help?",
    "Comment pouvons-nous vous aider ?",
    "Kijan nou ka ede w?",
    "¿Cómo podemos ayudarte?",
    "我们如何帮助您？"
  ],
  [
    "Your email",
    "Votre e-mail",
    "Imel ou",
    "Tu correo electrónico",
    "您的邮箱"
  ],
  [
    "Subject",
    "Objet",
    "Sijè",
    "Asunto",
    "主题"
  ],
  [
    "Message",
    "Message",
    "Mesaj",
    "Mensaje",
    "消息"
  ],
  [
    "Send support request",
    "Envoyer la demande",
    "Voye demann sipò",
    "Enviar solicitud de ayuda",
    "发送支持请求"
  ],
  [
    "Sending…",
    "Envoi…",
    "N ap voye…",
    "Enviando…",
    "正在发送…"
  ],
  [
    "Application",
    "Application",
    "Aplikasyon",
    "Aplicación",
    "应用"
  ],
  [
    "Version",
    "Version",
    "Vèsyon",
    "Versión",
    "版本"
  ],
  [
    "Support",
    "Assistance",
    "Sipò",
    "Soporte",
    "支持"
  ],
  [
    "Available in Help Center",
    "Disponible dans le centre d'aide",
    "Disponib nan sant èd la",
    "Disponible en el centro de ayuda",
    "可在帮助中心获取"
  ],
  [
    "Recent searches",
    "Recherches récentes",
    "Rechèch resan",
    "Búsquedas recientes",
    "最近搜索"
  ],
  [
    "Clear history",
    "Effacer l'historique",
    "Efase istorik",
    "Borrar historial",
    "清除历史"
  ],
  [
    "Trending searches",
    "Recherches populaires",
    "Rechèch popilè",
    "Búsquedas populares",
    "热门搜索"
  ],
  ["Load more", "Charger la suite", "Chaje plis rezilta", "Cargar más resultados", "加载更多"],
  ["Accept", "Accepter", "Aksepte", "Aceptar", "接受"],
  ["Accept friend request", "Accepter la demande d’ami", "Aksepte demann zanmi an", "Aceptar solicitud de amistad", "接受好友申请"],
  ["Friend request received", "Demande d’ami reçue", "Ou resevwa yon demann zanmi", "Solicitud de amistad recibida", "收到好友申请"],
  ["Opens this person’s profile", "Ouvre le profil de cette personne", "Ouvri pwofil moun sa a", "Abre el perfil de esta persona", "打开此人的个人主页"],
  ["Add friend", "Ajouter un ami", "Ajoute yon zanmi", "Agregar amigo", "添加好友"],
  ["Decline", "Refuser", "Refize", "Rechazar", "拒绝"],
  ["Follow", "S’abonner", "Swiv", "Seguir", "关注"],
  ["Following", "Abonnements", "Moun w ap swiv", "Cuentas seguidas", "关注"],
  ["Friends", "Amis", "Zanmi", "Amigos", "好友"],
  ["Request sent", "Demande envoyée", "Demann lan voye", "Solicitud enviada", "请求已发送"],
  ["Wantiss member", "Membre de Wantiss", "Manm Wantiss", "Miembro de Wantiss", "Wantiss 会员"],
  ["Wantiss profile", "Profil Wantiss", "Pwofil Wantiss", "Perfil de Wantiss", "Wantiss 个人主页"],
  ["{name} accepted your friend request.", "{name} a accepté votre demande d'ami.", "{name} aksepte demann zanmi ou an.", "{name} aceptó su solicitud de amigo.", "{name} 接受了你的好友申请。"],
  ["Unfollow", "Se désabonner", "Sispann swiv", "Dejar de seguir", "取消关注"],
  ["Followers", "Abonnés", "Moun k ap swiv ou", "Seguidores", "粉丝"],
  ["Moments", "Moments", "Moman", "Momentos", "动态"],
  ["View all Moments", "Voir tous les Moments", "Gade tout Moman yo", "Ver todos los Momentos", "查看全部动态"],
  ["No visible moments yet", "Aucun Moment visible pour le moment", "Poko gen Moman ki vizib", "Aún no hay Momentos visibles", "暂无可见动态"],
  ["Wish counts on your profile", "Comptes de vœux sur votre profil", "Kantite swè sou pwofil ou", "Recuentos de deseos en tu perfil", "个人主页上的心愿统计"],
  ["Let members see how many delivered gifts you gave.", "Permettre aux membres de voir combien de vos cadeaux ont été livrés.", "Pèmèt manm yo wè konbyen kado ou te bay yo te delivre.", "Permite que los miembros vean cuántos regalos que diste se entregaron.", "允许会员查看你送出且已送达的礼物数量。"],
  ["Let members see how many delivered gifts you received.", "Permettre aux membres de voir combien de cadeaux vous avez reçus.", "Pèmèt manm yo wè konbyen kado ou resevwa.", "Permite que los miembros vean cuántos regalos te entregaron.", "允许会员查看你收到的已送达礼物数量。"],
  ["Gifts this member gave that were delivered.", "Cadeaux offerts par ce membre et livrés.", "Kado manm sa a te bay yo te delivre.", "Regalos que este miembro dio y que fueron entregados.", "该会员送出且已送达的礼物。"],
  ["Gifts delivered to this member.", "Cadeaux livrés à ce membre.", "Kado yo delivre bay manm sa a.", "Regalos entregados a este miembro.", "已送达给该会员的礼物。"],
  ["Wishes granted", "Vœux exaucés pour d’autres", "Swè reyalize pou lòt moun", "Deseos concedidos", "为他人实现的心愿"],
  ["Wishes came true", "Vœux réalisés", "Swè ki reyalize", "Deseos cumplidos", "实现的心愿"],
  ["Connections", "Relations", "Koneksyon", "Conexiones", "社交关系"],
  ["Connection notifications", "Notifications de relations", "Notifikasyon sou koneksyon", "Notificaciones de conexiones", "社交通知"],
  ["Connection notifications, {count} unread", "Notifications de relations, {count} non lues", "Notifikasyon sou koneksyon, {count} ou poko li", "Notificaciones de conexiones, {count} sin leer", "社交通知，{count} 条未读"],
  ["Could not update connections.", "Impossible d’actualiser les relations.", "Nou pa t ka mete koneksyon yo ajou.", "No se pudieron actualizar las conexiones.", "无法更新社交关系。"],
  ["{name} started following you.", "{name} s’est abonné à votre profil.", "{name} kòmanse swiv ou.", "{name} empezó a seguirte.", "{name} 开始关注你了。"],
  ["{name} sent you a friend request.", "{name} vous a envoyé une demande d’ajout.", "{name} voye yon demann zanmi ba ou.", "{name} te envió una solicitud de amistad.", "{name} 向你发送了好友申请。"],
  ["No connection notifications yet.", "Aucune notification de relations pour le moment.", "Poko gen notifikasyon sou koneksyon.", "Aún no hay notificaciones de conexiones.", "暂无社交通知。"],
  ["No people in this list yet.", "Personne dans cette liste pour le moment.", "Poko gen pèsonn nan lis sa a.", "Aún no hay nadie en esta lista.", "此列表中暂无用户。"],
  ["This profile is unavailable.", "Ce profil est indisponible.", "Pwofil sa a pa disponib.", "Este perfil no está disponible.", "此个人主页暂不可用。"],
  ["This action needs a server update.","Cette action nécessite une mise à jour du serveur.","Aksyon sa a bezwen yon mizajou sou sèvè a.","Esta acción requiere una actualización del servidor.","此操作需要更新服务器。"],
  ["Wishlist", "Liste de souhaits", "Lis swè", "Lista de deseos", "心愿单"],
  ["Could not load this Wishlist.", "Impossible de charger cette liste de souhaits.", "Nou pa t ka chaje lis swè sa a.", "No se pudo cargar esta lista de deseos.", "无法加载此心愿单。"],
  ["Could not update this gift. Try again.", "Impossible d’actualiser ce cadeau. Réessayez.", "Nou pa t ka mete kado sa a ajou. Eseye ankò.", "No se pudo actualizar este regalo. Inténtalo de nuevo.", "无法更新此礼物。请重试。"],
  ["Gift purchased.", "Cadeau acheté.", "Ou achte kado a.", "Regalo comprado.", "礼物已购买。"],
  ["Receipt confirmed.", "Réception confirmée.", "Ou konfime ou resevwa kado a.", "Recepción confirmada.", "已确认收货。"],
  ["Subtotal", "Sous-total", "Soutotal", "Subtotal", "小计"],
  ["Delivery fee", "Frais de livraison", "Frè livrezon", "Costo de envío", "配送费"],
  ["Service fee", "Frais de service", "Frè sèvis", "Cargo por servicio", "服务费"],
  ["Total", "Total", "Total", "Total", "合计"],
  ["Buy with Wantiss Wallet", "Acheter avec le portefeuille Wantiss", "Achte ak bous Wantiss", "Comprar con la billetera Wantiss", "使用 Wantiss 钱包购买"],
  ["No visible wishlist items yet.", "Aucun article visible dans cette liste de souhaits.", "Poko gen atik ki vizib nan lis swè sa a.", "Aún no hay artículos visibles en esta lista de deseos.", "此心愿单暂无可见商品。"],
  ["Keep private", "Rendre privé", "Kenbe l prive", "Hacer privado", "设为私密"],
  ["Share wish", "Partager ce souhait", "Pataje swè sa a", "Compartir este deseo", "分享此心愿"],
  ["Get gift price", "Voir le prix du cadeau", "Gade pri kado a", "Consultar el precio del regalo", "查看礼物价格"],
  ["Add a wish", "Ajouter un souhait", "Ajoute yon swè", "Añadir un deseo", "添加心愿"],
  ["Choose a saved delivery address. Gift buyers only see the price and order status.", "Choisissez une adresse de livraison enregistrée. Les personnes qui offrent un cadeau voient uniquement le prix et le statut de la commande.", "Chwazi yon adrès livrezon ou te anrejistre. Moun k ap achte kado a ap wè pri a ak estati kòmand lan sèlman.", "Elige una dirección de entrega guardada. Quien compre el regalo solo verá el precio y el estado del pedido.", "请选择已保存的收货地址。购买礼物的人只能看到价格和订单状态。"],
  ["Add a delivery address in Settings before sharing a wish.", "Ajoutez une adresse de livraison dans les paramètres avant de partager un souhait.", "Ajoute yon adrès livrezon nan Paramèt anvan ou pataje yon swè.", "Agrega una dirección de entrega en Configuración antes de compartir un deseo.", "分享心愿前，请先在设置中添加收货地址。"],
  ["Search Goodies products", "Rechercher des produits Goodies", "Chèche pwodwi Goodies", "Buscar productos de Goodies", "搜索 Goodies 商品"],
  ["Add to wishlist", "Ajouter à la liste de souhaits", "Ajoute nan lis swè", "Añadir a la lista de deseos", "添加到心愿单"],
  ["No gift-eligible products are available.", "Aucun produit pouvant être offert n’est disponible.", "Pa gen okenn pwodwi disponib ou ka bay kòm kado.", "No hay productos disponibles que se puedan regalar.", "暂无可作为礼物购买的商品。"],
  ["Could not load Goodies products.", "Impossible de charger les produits Goodies.", "Nou pa t ka chaje pwodwi Goodies yo.", "No se pudieron cargar los productos de Goodies.", "无法加载 Goodies 商品。"],
  ["Gift activity", "Activité des cadeaux", "Aktivite kado", "Actividad de regalos", "礼物记录"],
  ["Unlike publication", "Retirer la mention J’aime", "Retire like sou piblikasyon an", "Quitar Me gusta de la publicación", "取消点赞"],
  ["Remove from collection", "Retirer de la collection", "Retire nan koleksyon an", "Quitar de la colección", "从收藏中移除"],
  ["Could not load profile activity.", "Impossible de charger l’activité du profil.", "Nou pa t ka chaje aktivite sou pwofil la.", "No se pudo cargar la actividad del perfil.", "无法加载个人主页动态。"],
  ["Could not update profile activity.", "Impossible de mettre à jour l’activité du profil.", "Nou pa t ka mete aktivite sou pwofil la ajou.", "No se pudo actualizar la actividad del perfil.", "无法更新个人主页动态。"],
  ["Could not save this like.", "Impossible d’enregistrer la mention J’aime.", "Nou pa t ka anrejistre like la.", "No se pudo guardar el Me gusta.", "无法保存点赞。"],
  ["Could not update your collection.", "Impossible de mettre à jour votre collection.", "Nou pa t ka mete koleksyon ou an ajou.", "No se pudo actualizar tu colección.", "无法更新你的收藏。"],
  ["Goodies wishes", "Souhaits Goodies", "Swè Goodies", "Deseos de Goodies", "Goodies 心愿"],
  ["My wishlist", "Ma liste de souhaits", "Lis swè mwen", "Mi lista de deseos", "我的心愿单"],
  ["{name}’s wishlist", "Liste de souhaits de {name}", "Lis swè {name}", "Lista de deseos de {name}", "{name} 的心愿单"],
  ["Shared gifts", "Cadeaux partagés", "Kado ki pataje", "Regalos compartidos", "已分享的礼物"],
  ["Received", "Reçus", "Resevwa", "Recibidos", "收到的礼物"],
  ["Granted", "Offerts", "Bay", "Entregados", "送出的礼物"],
  ["No gifts yet.", "Aucun cadeau pour le moment.", "Poko gen kado.", "Aún no hay regalos.", "暂无礼物。"],
  ["Completed", "Terminée", "Fini", "Completado", "已完成"],
  ["Cancelled", "Annulée", "Anile", "Cancelado", "已取消"],
  ["Declined", "Refusée", "Refize", "Rechazado", "已拒绝"],
  ["In progress", "En cours", "Ankou", "En curso", "处理中"],
  ["Refunded", "Remboursée", "Ranbouse", "Reembolsado", "已退款"],
  ["Disputed", "Contestée", "Gen yon kontestasyon", "En disputa", "有争议"],
  ["Confirm receipt", "Confirmer la réception", "Konfime ou resevwa kado a", "Confirmar recepción", "确认收货"],
  ["Dismiss sheet", "Fermer le panneau", "Fèmen panèl la", "Cerrar el panel", "关闭面板"],
  ["Delete selected works?", "Supprimer les publications sélectionnées ?", "Efase piblikasyon ou chwazi yo?", "¿Eliminar las publicaciones seleccionadas?", "要删除所选作品吗？"],
  ["This action cannot be undone.", "Cette action est irréversible.", "Ou p ap ka defèt aksyon sa a.", "Esta acción no se puede deshacer.", "此操作无法撤销。"],
  ["Deleting…", "Suppression…", "Ap efase…", "Eliminando…", "正在删除…"],
  ["Delete ({count})", "Supprimer ({count})", "Efase ({count})", "Eliminar ({count})", "删除（{count} 项）"],
  ["Delete selected ({count})", "Supprimer la sélection ({count})", "Efase sa ou chwazi yo ({count})", "Eliminar la selección ({count})", "删除所选作品（{count} 项）"],
  ["Show all works", "Afficher toutes les publications", "Montre tout piblikasyon yo", "Mostrar todas las publicaciones", "显示所有作品"],
  ["View private works only", "Afficher uniquement les publications privées", "Montre piblikasyon prive yo sèlman", "Mostrar solo las publicaciones privadas", "仅显示私密作品"],
  ["Batch management", "Gérer plusieurs publications", "Jere plizyè piblikasyon ansanm", "Gestionar varias publicaciones", "批量管理作品"],
  ["Share profile", "Partager le profil", "Pataje pwofil la", "Compartir perfil", "分享个人主页"],
  ["Connect with me on Wantiss: {link}", "Retrouvez-moi sur Wantiss : {link}", "Konekte avè m sou Wantiss: {link}", "Conecta conmigo en Wantiss: {link}", "在 Wantiss 上与我联系：{link}"],
  ["My Wantiss ID", "Mon identifiant Wantiss", "ID Wantiss mwen", "Mi ID de Wantiss", "我的 Wantiss ID"],
  ["Could not share the link. Try copying it instead.", "Impossible de partager le lien. Essayez de le copier.", "Nou pa t ka pataje lyen an. Eseye kopye l.", "No se pudo compartir el enlace. Intenta copiarlo.", "无法分享链接。请尝试复制链接。"],
  ["Profile link copied.", "Lien du profil copié.", "Lyen pwofil la kopye.", "Enlace del perfil copiado.", "个人主页链接已复制。"],
  ["Could not copy the link.", "Impossible de copier le lien.", "Nou pa t ka kopye lyen an.", "No se pudo copiar el enlace.", "无法复制链接。"],
  ["Preparing your profile link…", "Préparation du lien de votre profil…", "N ap prepare lyen pwofil ou a…", "Preparando el enlace de tu perfil…", "正在准备个人主页链接…"],
  ["Could not load your profile link.", "Impossible de charger le lien de votre profil.", "Nou pa t ka chaje lyen pwofil ou a.", "No se pudo cargar el enlace de tu perfil.", "无法加载个人主页链接。"],
  ["Turn on Personal QR code in Privacy & Permissions to share your profile.", "Activez le code QR personnel dans Confidentialité et autorisations pour partager votre profil.", "Aktive Kòd QR pèsonèl nan Vi prive ak otorizasyon pou w pataje pwofil ou.", "Activa el código QR personal en Privacidad y permisos para compartir tu perfil.", "请在“隐私与权限”中启用个人二维码，以便分享个人主页。"],
  ["Sign in to share your profile.", "Connectez-vous pour partager votre profil.", "Konekte sou kont ou pou w pataje pwofil ou.", "Inicia sesión para compartir tu perfil.", "登录后即可分享个人主页。"],
  ["This link opens your profile in the Wantiss app.", "Ce lien ouvre votre profil dans l’application Wantiss.", "Lyen sa a ouvri pwofil ou nan aplikasyon Wantiss la.", "Este enlace abre tu perfil en la aplicación Wantiss.", "此链接将在 Wantiss 应用中打开你的个人主页。"],
  ["Copy profile link", "Copier le lien du profil", "Kopye lyen pwofil la", "Copiar enlace del perfil", "复制个人主页链接"],
  ["Share profile link", "Partager le lien du profil", "Pataje lyen pwofil la", "Compartir enlace del perfil", "分享个人主页链接"],
  ["Done", "Terminé", "Fini", "Listo", "完成"],
  ["Edit work","Modifier la publication","Modifye piblikasyon an","Editar publicación","编辑作品"],
  ["Edit photo","Modifier la photo","Modifye foto a","Editar foto","编辑照片"],
  ["Replace photo","Remplacer la photo","Ranplase foto a","Reemplazar foto","更换照片"],
  ["Blank canvas","Page blanche","Kanvas vid","Lienzo en blanco","空白画布"],
  ["Draw","Dessiner","Desine","Dibujar","绘画"],
  ["Crop","Recadrer","Koupe foto a","Recortar","裁剪"],
  ["Reset crop","Réinitialiser le recadrage","Anile dekoupaj la","Restablecer recorte","重置裁剪"],
  ["Drag to frame the part of the photo you want to keep.","Faites glisser pour encadrer la partie de la photo à conserver.","Glise pou trase ankadreman pati foto ou vle kenbe a.","Arrastra para encuadrar la parte de la foto que quieres conservar.","拖动以框选要保留的照片部分。"],
  ["White","Blanc","Blan","Blanco","白色"],
  ["Pink","Rose","Woz","Rosa","粉色"],
  ["Blue","Bleu","Ble","Azul","蓝色"],
  ["Undo","Annuler le dernier tracé","Efase dènye kou kreyon an","Deshacer","撤销"],
  ["Thin pen","Trait fin","Kreyon mens","Trazo fino","细笔"],
  ["Thick pen","Trait épais","Kreyon epè","Trazo grueso","粗笔"],
  ["Use artwork","Utiliser cette image","Sèvi ak imaj sa a","Usar esta imagen","使用此图片"],
  ["Could not open the photo.","Impossible d’ouvrir la photo.","Nou pa t ka ouvri foto a.","No se pudo abrir la foto.","无法打开照片。"],
  ["Could not save the artwork.","Impossible d’enregistrer l’image.","Nou pa t ka anrejistre imaj la.","No se pudo guardar la imagen.","无法保存图片。"],
  ["Caption (optional with artwork)","Légende (facultative avec une image)","Lejann (li pa obligatwa si gen yon imaj)","Pie de foto (opcional si hay una imagen)","说明文字（有图片时可选）"],
  ["Signature color","Couleur de la signature","Koulè siyati a","Color de la firma","签名颜色"],
  ["Automatic","Automatique","Otomatik","Automático","自动"],
  ["Saving works is unavailable right now.","L’enregistrement des publications est momentanément indisponible.","Ou pa ka anrejistre piblikasyon pou kounye a.","Por el momento no se pueden guardar publicaciones.","暂时无法保存作品。"],
  ["This work changed. Reopen it before editing again.","Cette publication a été modifiée. Rouvrez-la avant de continuer.","Piblikasyon sa a chanje. Louvri l ankò anvan ou modifye l.","Esta publicación ha cambiado. Vuelve a abrirla antes de editarla.","此作品已更改。请重新打开后再编辑。"],
  ["Work","Publication","Kreyasyon","Publicación","作品"],
  ["Photo","Photo","Foto","Foto","照片"],
  ["Text post","Publication texte","Piblikasyon tèks","Publicación de texto","文字作品"],
  ["Pencil","Crayon","Kreyon","Lápiz","铅笔"],
  ["Ink pen","Stylo à encre","Plim lank","Bolígrafo","墨水笔"],
  ["Brush","Pinceau","Penso","Pincel","画笔"],
  ["Marker","Feutre","Makè","Marcador","记号笔"],
  ["Highlighter","Surligneur","Makè klè","Resaltador","荧光笔"],
  ["Eraser","Gomme","Gòm","Borrador","橡皮擦"],
  ["Pan canvas","Déplacer la toile","Deplase kanvas la","Mover el lienzo","移动画布"],
  ["Neutral","Neutre","Net","Neutro","中性色"],
  ["Yellow","Jaune","Jòn","Amarillo","黄色"],
  ["Green","Vert","Vèt","Verde","绿色"],
  ["Shade","Nuance","Nuans","Tono","色调"],
  ["Stroke width","Épaisseur du trait","Lajè liy lan","Grosor del trazo","笔触粗细"],
  ["Ink opacity","Opacité de l’encre","Opasite lank la","Opacidad de la tinta","画笔不透明度"],
  ["Drag the edges to resize the crop. Drag inside to move it.","Faites glisser les bords pour ajuster le cadre. Faites glisser l’intérieur pour le déplacer.","Glise bò yo pou ajiste ankadreman an. Glise anndan l pou deplase l.","Arrastra los bordes para ajustar el recorte. Arrastra dentro para moverlo.","拖动边缘调整裁剪框，拖动框内移动。"],
  ["Flip photo","Retourner la photo","Vire foto a agòch oswa adwat","Voltear foto","翻转照片"],
  ["Rotate photo","Faire pivoter la photo","Wote foto a","Girar foto","旋转照片"],
  ["Zoom in","Zoom avant","Zoom devan","Acercar","放大"],
  ["Zoom out","Zoom arrière","Zoom dèyè","Alejar","缩小"],
  ["Canvas zoom","Zoom de la toile","Zoom kanvas la","Zoom del lienzo","画布缩放"],
  ["Undo stroke","Annuler le dernier trait","Anile dènye liy lan","Deshacer trazo","撤销笔触"],
  ["Work saving hasn't been enabled yet.","L’enregistrement des publications est encore désactivé.","Nou poko aktive anrejistreman piblikasyon yo.","Aún no se ha habilitado el guardado de publicaciones.","作品保存功能尚未启用。"],
  ["Unleash creativity","Libérez votre créativité","Kite kreyativite w pale","Da rienda suelta a tu creatividad","释放创意"],
  ["Eraser size","Taille de la gomme","Gwosè gòm nan","Tamaño del borrador","橡皮擦大小"],
  ["Pan","Déplacer","Deplase","Mover","平移"],
  ["See more","Voir plus","Gade plis","Ver más","查看更多"],
  ["Open work","Ouvrir la publication","Louvri kreyasyon an","Abrir publicación","打开作品"],
  ["Works", "Publications", "Kreyasyon", "Publicaciones", "作品"],
  ["Like", "J’aime", "Renmen", "Me gusta", "点赞"],
  ["Collect", "Ajouter à la collection", "Ajoute nan koleksyon", "Añadir a la colección", "收藏"],
  ["React", "Réagir", "Reyaji", "Reaccionar", "添加回应"],
  ["Link my profile on Goodies reviews","Associer mon profil à mes avis Goodies","Mete lyen pwofil mwen sou evalyasyon Goodies mwen yo","Vincular mi perfil en las reseñas de Goodies","在 Goodies 评价中链接我的个人主页"],
  ["People can tap your name on approved store reviews.","Les personnes peuvent toucher votre nom sur vos avis de boutique approuvés.","Moun yo ka peze non w sou evalyasyon boutik yo apwouve yo.","Las personas pueden tocar tu nombre en las reseñas de tiendas aprobadas.","其他人可以在已获批准的店铺评价中点按你的名字。"],
  ["Comments","Commentaires","Kòmantè","Comentarios","评论"],
  ["No comments yet","Aucun commentaire pour le moment","Pa gen kòmantè pou kounye a","Aún no hay comentarios","暂无评论"],
  ["Write a comment","Écrire un commentaire","Ekri yon kòmantè","Escribe un comentario","写评论"],
  ["Post comment","Publier le commentaire","Pibliye kòmantè a","Publicar comentario","发表评论"],
  ["Delete comment","Supprimer le commentaire","Efase kòmantè a","Eliminar comentario","删除评论"],
  ["Delete this comment?","Supprimer ce commentaire ?","Efase kòmantè sa a?","¿Eliminar este comentario?","删除这条评论？"],
  ["Could not load comments.","Impossible de charger les commentaires.","Nou pa t ka chaje kòmantè yo.","No se pudieron cargar los comentarios.","无法加载评论。"],
  ["Could not post your comment.","Impossible de publier votre commentaire.","Nou pa t ka pibliye kòmantè w la.","No se pudo publicar tu comentario.","无法发表你的评论。"],
  ["Could not delete this comment.","Impossible de supprimer ce commentaire.","Nou pa t ka efase kòmantè sa a.","No se pudo eliminar este comentario.","无法删除这条评论。"],
  ["Likes received: {count}","J’aime reçus : {count}","Kantite moun ki renmen kreyasyon yo: {count}","Me gusta recibidos: {count}","获赞：{count}"],
  ["{nickname}’s work","Créations de {nickname}","Kreyasyon {nickname}","Creaciones de {nickname}","{nickname}的作品"],
  ["Load more works","Charger plus de créations","Chaje plis kreyasyon","Cargar más creaciones","加载更多作品"],
  ["Could not load works.","Impossible de charger les créations.","Nou pa t ka chaje kreyasyon yo.","No se pudieron cargar las creaciones.","无法加载作品。"],
  ["Play Moment video","Lire la vidéo du Moment","Jwe videyo Moman an","Reproducir el video del Momento","播放动态视频"],
  ["Choose an MP4 or QuickTime video.","Choisissez une vidéo MP4 ou QuickTime.","Chwazi yon videyo MP4 oswa QuickTime.","Elige un video MP4 o QuickTime.","请选择 MP4 或 QuickTime 视频。"],
  ["Choose a video smaller than 50 MB.","Choisissez une vidéo de moins de 50 Mo.","Chwazi yon videyo ki pi piti pase 50 MB.","Elige un video de menos de 50 MB.","请选择小于 50 MB 的视频。"],
  ["Add photo or video","Ajouter une photo ou une vidéo","Ajoute yon foto oswa yon videyo","Añadir foto o video","添加照片或视频"],
  ["Replace media","Remplacer le média","Ranplase foto a oswa videyo a","Reemplazar archivo","替换照片或视频"],
  ["Remove video","Retirer la vidéo","Retire videyo a","Quitar video","移除视频"],
  ["Canvas color","Couleur de la toile","Koulè twal la","Color del lienzo","画布颜色"],
  ["Apply settings to future works","Appliquer ce réglage aux prochaines créations","Aplike reglaj sa a pou pwochen kreyasyon yo","Aplicar este ajuste a futuras creaciones","将此设置用于以后发布的作品"],
  ["Saving a default needs a server update.","Une mise à jour du serveur est nécessaire pour enregistrer ce réglage par défaut.","Sèvè a bezwen yon mizajou pou anrejistre reglaj pa defo sa a.","El servidor necesita una actualización para guardar este ajuste predeterminado.","服务器需要更新后才能保存默认设置。"],
  ["Analytics","Statistiques","Estatistik","Estadísticas","数据分析"],
  ["Last 30 days","30 derniers jours","30 dènye jou yo","Últimos 30 días","过去 30 天"],
  ["interactions","interactions","entèraksyon","interacciones","次互动"],
  ["7 days","7 jours","7 jou","7 días","7 天"],
  ["21 days","21 jours","21 jou","21 días","21 天"],
  ["Month","Mois","Mwa","Mes","月"],
  ["Year","Année","Ane","Año","年"],
  ["Custom","Personnalisée","Sou mezi","Personalizado","自定义"],
  ["Custom date range","Période personnalisée","Peryòd sou mezi","Intervalo personalizado","自定义日期范围"],
  ["Start date","Date de début","Dat kòmansman","Fecha de inicio","开始日期"],
  ["End date","Date de fin","Dat fen","Fecha de fin","结束日期"],
  ["Apply dates","Appliquer les dates","Aplike dat yo","Aplicar fechas","应用日期"],
  ["Choose a start date on or before the end date, through today.","Choisissez une date de début antérieure ou égale à la date de fin, sans dépasser aujourd’hui.","Chwazi yon dat kòmansman ki menm jou oswa anvan dat fen an. Dat fen an pa dwe apre jodi a.","Elige una fecha de inicio igual o anterior a la de fin, sin pasar de hoy.","请选择不晚于结束日期的开始日期，且结束日期不能晚于今天。"],
  ["Activity over time","Évolution de l’activité","Aktivite sou peryòd la","Evolución de la actividad","互动趋势"],
  ["{count} interactions","{count} interactions","{count} entèraksyon","{count} interacciones","{count} 次互动"],
  ["Background shade","Nuance du fond","Ton koulè fon an","Tono del fondo","背景色调"],
  ["Previous work","Création précédente","Kreyasyon anvan an","Creación anterior","上一件作品"],
  ["Next work","Création suivante","Pwochen kreyasyon an","Siguiente creación","下一件作品"],
  ["Save draft","Enregistrer le brouillon","Anrejistre bouyon an","Guardar borrador","保存草稿"],
  ["Publish work","Publier la création","Pibliye kreyasyon an","Publicar creación","发布作品"],
  ["Drafts","Brouillons","Bouyon","Borradores","草稿"],
  ["{count} of 5 drafts","{count} brouillons sur 5","{count} sou 5 bouyon","{count} de 5 borradores","{count}/5 个草稿"],
  ["Delete a draft to save another Work.","Supprimez un brouillon pour enregistrer une autre création.","Efase yon bouyon pou anrejistre yon lòt kreyasyon.","Elimina un borrador para guardar otra creación.","请删除一个草稿后再保存新作品。"],
  ["Could not load Work drafts.","Impossible de charger les brouillons.","Nou pa t ka chaje bouyon yo.","No se pudieron cargar los borradores.","无法加载作品草稿。"],
  ["No saved drafts","Aucun brouillon enregistré","Pa gen bouyon ki anrejistre","No hay borradores guardados","暂无保存的草稿"],
  ["Untitled work","Création sans titre","Kreyasyon san tit","Creación sin título","无标题作品"],
  ["Delete draft","Supprimer le brouillon","Efase bouyon an","Eliminar borrador","删除草稿"],
  ["Delete this draft?","Supprimer ce brouillon ?","Efase bouyon sa a?","¿Eliminar este borrador?","要删除此草稿吗？"],
  ["Could not delete this draft.","Impossible de supprimer ce brouillon.","Nou pa t ka efase bouyon sa a.","No se pudo eliminar este borrador.","无法删除此草稿。"],
  ["Work privacy","Confidentialité de la création","Konfidansyalite kreyasyon an","Privacidad de la creación","作品隐私"],
  ["Make public","Rendre public","Fè l piblik","Hacer público","设为公开"],
  ["Make private","Rendre privé","Fè l prive","Hacer privado","设为私密"],
  ["Could not change Work privacy.","Impossible de modifier la confidentialité de la création.","Nou pa t ka chanje konfidansyalite kreyasyon an.","No se pudo cambiar la privacidad de la creación.","无法更改作品隐私。"],
  ["Moment privacy","Confidentialité du Moment","Konfidansyalite Moman an","Privacidad del Momento","动态隐私"],
  ["Could not change Moment privacy.","Impossible de modifier la confidentialité du Moment.","Nou pa t ka chanje konfidansyalite Moman an.","No se pudo cambiar la privacidad del Momento.","无法更改动态隐私。"],
  ["Activity by work","Activité par création","Aktivite pou chak kreyasyon","Actividad por creación","各作品的互动"],
  ["Likes","J’aime","Renmen","Me gusta","点赞"],
  ["Collections","Collections","Koleksyon","Colecciones","收藏"],
  ["Reactions","Réactions","Reyaksyon","Reacciones","回应"],
  ["Choose metrics to compare","Choisissez les indicateurs à comparer","Chwazi done ou vle konpare yo","Elige las métricas que quieres comparar","选择要比较的指标"],
  ["Chart metrics","Indicateurs du graphique","Done nan grafik la","Métricas del gráfico","图表指标"],
  ["Interactions","Interactions","Entèraksyon","Interacciones","互动"],
  ["Audience","Audience","Moun ki gade","Audiencia","受众"],
  ["Publishing","Publications","Piblikasyon","Publicaciones","发布"],
  ["Works published","Créations publiées","Kreyasyon ki pibliye","Creaciones publicadas","已发布作品"],
  ["No saved wishes yet.","Aucun souhait enregistré pour le moment.","Ou poko anrejistre okenn swè.","Aún no hay deseos guardados.","暂无已保存的心愿。"],
  ["No public wishes yet.","Aucun souhait public pour le moment.","Poko gen okenn swè piblik.","Aún no hay deseos públicos.","暂无公开心愿。"],
  ["No delivered gifts in this activity yet.","Aucun cadeau livré dans cette activité.","Poko gen okenn kado ki delivre nan aktivite sa a.","Aún no hay regalos entregados en esta actividad.","此活动暂无已送达的礼物。"],
  ["No gifts shared in this activity.","Aucun cadeau partagé dans cette activité.","Pa gen kado ki pataje nan aktivite sa a.","No hay regalos compartidos en esta actividad.","此活动暂无公开分享的礼物。"],
  ["Could not load this page.","Impossible de charger cette page.","Nou pa t ka chaje paj sa a.","No se pudo cargar esta página.","无法加载此页面。"],
  ["Could not save the visibility change.","Impossible d’enregistrer la modification de visibilité.","Nou pa t ka anrejistre chanjman vizibilite a.","No se pudo guardar el cambio de visibilidad.","无法保存可见性设置。"],
  ["This work is unavailable.","Cette création est indisponible.","Kreyasyon sa a pa disponib.","Esta creación no está disponible.","这件作品无法查看。"],
  ["Profile options","Options du profil","Opsyon pwofil","Opciones del perfil","个人资料选项"],
  ["Views","Vues","Vizyalizasyon","Visualizaciones","浏览次数"],
  ["Unique viewers","Personnes uniques","Kantite moun diferan ki gade","Espectadores únicos","独立浏览人数"],
  ["Engagement rate","Taux d’engagement","Pousantaj moun ki te entèraji","Tasa de interacción","互动率"],
  ["View tracking began {date}.","Les vues sont comptabilisées depuis le {date}.","Nou kòmanse konte vizyalizasyon yo depi {date}.","Las visualizaciones se registran desde el {date}.","浏览量自 {date} 起开始统计。"],
  ["Could not load this activity.","Impossible de charger cette activité.","Nou pa t ka chaje aktivite sa a.","No se pudo cargar esta actividad.","无法加载这项动态。"],
  ["Someone liked your work.","Une personne a aimé votre création.","Yon moun renmen kreyasyon w lan.","A alguien le gustó tu creación.","有人赞了你的作品。"],
  ["Someone commented on your work.","Une personne a commenté votre création.","Yon moun fè kòmantè sou kreyasyon w lan.","Alguien comentó tu creación.","有人评论了你的作品。"],
  ["Someone liked your comment.","Une personne a aimé votre commentaire.","Yon moun renmen kòmantè w la.","A alguien le gustó tu comentario.","有人赞了你的评论。"],
  ["Times your work was collected: {count}","Ajouts de votre création à une collection : {count}","Kantite fwa yo mete kreyasyon w lan nan koleksyon: {count}","Veces que añadieron tu creación a una colección: {count}","你的作品被收藏了 {count} 次"],
  ["Someone collected your work.","Une personne a ajouté votre création à une collection.","Yon moun mete kreyasyon w lan nan koleksyon li.","Alguien añadió tu creación a su colección.","有人收藏了你的作品。"],
  ["Could not update this comment.","Impossible de mettre à jour ce commentaire.","Nou pa t ka mete kòmantè sa a ajou.","No se pudo actualizar este comentario.","无法更新这条评论。"],
  ["Like comment","Aimer le commentaire","Renmen kòmantè a","Me gusta el comentario","点赞评论"],
  ["Unlike comment","Retirer la mention J’aime du commentaire","Retire reyaksyon renmen an sou kòmantè a","Quitar Me gusta del comentario","取消评论点赞"],
  ["Choose a video that is 45 seconds or shorter.","Choisissez une vidéo de 45 secondes maximum.","Chwazi yon videyo ki dire 45 segonn oswa mwens.","Elige un video de 45 segundos o menos.","请选择不超过 45 秒的视频。"],
  ["Choose a reaction","Choisir une réaction","Chwazi yon reyaksyon","Elegir una reacción","选择回应"],
  ["Change reaction","Modifier la réaction","Chanje reyaksyon an","Cambiar reacción","更换回应"],
  ["Thumbs up","Pouce levé","Pous anlè","Pulgar arriba","点赞"],
  ["Love","J’adore","Mwen renmen sa anpil","Me encanta","喜爱"],
  ["Laugh","Rire","Ri","Risa","大笑"],
  ["Surprised","Surpris","Sezi","Sorpresa","惊讶"],
  ["Sad","Triste","Tris","Tristeza","难过"],
  ["Thanks","Merci","Mèsi","Gracias","感谢"],
  ["Remove reaction", "Retirer la réaction", "Retire reyaksyon an", "Quitar reacción", "取消回应"],
  ["Create a work", "Créer une publication", "Kreye yon piblikasyon", "Crear una publicación", "创建作品"],
  ["Choose a photo", "Choisir une photo", "Chwazi yon foto", "Elegir una foto", "选择照片"],
  ["Write without a photo", "Écrire sans photo", "Ekri san foto", "Escribir sin foto", "仅发布文字"],
  ["Choose a photo smaller than 6 MB.", "Choisissez une photo de moins de 6 Mo.", "Chwazi yon foto ki pi piti pase 6 MB.", "Elige una foto de menos de 6 MB.", "请选择小于 6 MB 的照片。"],
  ["Choose a JPEG, PNG or WebP photo.", "Choisissez une photo au format JPEG, PNG ou WebP.", "Chwazi yon foto JPEG, PNG oswa WebP.", "Elige una foto JPEG, PNG o WebP.", "请选择 JPEG、PNG 或 WebP 照片。"],
  ["Unable to choose a photo.", "Impossible de choisir une photo.", "Nou pa t ka chwazi yon foto.", "No se pudo elegir una foto.", "无法选择照片。"],
  ["Write a caption", "Écrire une légende", "Ekri yon lejann", "Escribir un pie de foto", "填写说明文字"],
  ["Private work", "Publication privée", "Piblikasyon prive", "Publicación privada", "私密作品"],
  ["Add creator signature", "Ajouter la signature du créateur", "Ajoute siyati kreyatè a", "Añadir la firma del autor", "添加创作者签名"],
  ["Save work", "Enregistrer la publication", "Anrejistre piblikasyon an", "Guardar publicación", "保存作品"],
  ["Could not save this Work. Try again.", "Impossible d’enregistrer cette publication. Réessayez.", "Nou pa t ka anrejistre piblikasyon sa a. Eseye ankò.", "No se pudo guardar esta publicación. Inténtalo de nuevo.", "无法保存此作品。请重试。"],
  ["Could not delete selected works.", "Impossible de supprimer les publications sélectionnées.", "Nou pa t ka efase piblikasyon ou te chwazi yo.", "No se pudieron eliminar las publicaciones seleccionadas.", "无法删除所选作品。"],
  ["Works were removed. Photo cleanup will retry.", "Les publications ont été supprimées. La suppression des photos sera retentée.", "Nou efase piblikasyon yo. N ap eseye efase foto yo ankò.", "Se eliminaron las publicaciones. Se volverá a intentar borrar las fotos.", "作品已删除。系统会重试清理照片。"],
];
const copy = new Map(rows.map(row=>[row[0],row] as const));
const indexes: Record<WantissLocale,0|1|2|3|4>={en:0,fr:1,ht:2,es:3,'zh-Hans':4};
export function translateMain(source:string,locale:WantissLocale):string{return copy.get(source)?.[indexes[locale]]||source;}
