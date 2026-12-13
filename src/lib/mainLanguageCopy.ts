import type {WantissLocale} from './locales';
// General UI copy, independent of feature-specific meanings. English is the fallback.
const rows: readonly (readonly [string,string,string,string,string])[] = [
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
  ]
];
const copy = new Map(rows.map(row=>[row[0],row] as const));
const indexes: Record<WantissLocale,0|1|2|3|4>={en:0,fr:1,ht:2,es:3,'zh-Hans':4};
export function translateMain(source:string,locale:WantissLocale):string{return copy.get(source)?.[indexes[locale]]||source;}
