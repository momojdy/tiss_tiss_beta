import type { WantissLocale } from '../../lib/locales';

// These labels belong to the buyer's Me page. Never pass names or merchant content here.
const rows: readonly (readonly [string, string, string, string, string])[] = [
  ["Wallet","Portefeuille","Bous","Billetera","钱包"],
  ["Address","Adresse","Adrès","Dirección","地址"],
  ["Basic","De base","Debaz","Básico","基础"],
  ["Total Savings","Économies","Ekonomi total","Ahorro total","累计节省"],
  ["Member Center","Espace membre","Espas manm","Área de socios","会员中心"],
  ["Exclusive Benefits & Rewards","Avantages et bonus exclusifs","Avantaj ak rekonpans espesyal","Ventajas y premios exclusivos","专属权益与奖励"],
  ["Redeem Card","Utiliser la carte","Itilize kat la","Canjear tarjeta","兑换卡券"],
  ["Get Your Rewards","Vos récompenses","Pran rekonpans ou","Recibe tus premios","领取奖励"],
  ["Tap to claim today's deals, limited time!","Profitez vite des offres du jour !","Prese pran òf jodi a !","¡Aprovecha las ofertas de hoy!","限时领取今日优惠！"],
  ["Ends in","Fin dans","Tan ki rete","Termina en","剩余时间"],
  ["Claim Now","Obtenir","Pran l","Obtener","立即领取"],
  ["Express","Livraison express","Livrezon rapid","Envío exprés","快递"],
  ["Favorites","Favoris","Favori","Favoritos","收藏"],
  ["Followed Shops","Boutiques suivies","Boutik m ap suiv","Tiendas que sigo","关注的店铺"],
  ["Footprints","Historique","Sa m te gade","Historial","浏览足迹"],
  ["My Orders","Mes commandes","Kòmand mwen yo","Mis pedidos","我的订单"],
  ["View All","Tout voir","Wè tout","Ver todo","查看全部"],
  ["To Pay","À payer","Pou peye","Por pagar","待付款"],
  ["To Ship","À expédier","Pou voye","Por enviar","待发货"],
  ["To Receive","À recevoir","Pou resevwa","Por recibir","待收货"],
  ["To Review","À évaluer","Pou evalye","Por valorar","待评价"],
  ["Refund / Support","Remboursement / Aide","Ranbousman / Èd","Reembolso / Ayuda","退款与售后"],
  ["Wantiss Farm","Ferme Wantiss","Fèm Wantiss","Granja Wantiss","Wantiss 农场"],
  ["Earn Points","Gagner des points","Touche pwen","Ganar puntos","赚积分"],
  ["Check-in Rewards","Bonus du jour","Bonis chak jou","Premio diario","签到奖励"],
  ["Play & Win","Jouer et gagner","Jwe epi genyen","Juega y gana","玩游戏赢奖"],
  ["Subscriptions","Abonnements","Abònman","Suscripciones","订阅"],
  ["Coupon Center","Coupons","Koupon","Cupones","领券中心"],
  ["Extra Coupon","Coupon bonus","Koupon anplis","Cupón extra","额外优惠券"],
  ["For Digital Products","Produits numériques","Pwodui dijital","Productos digitales","适用于数字商品"],
];
const bySource = new Map(rows.map(row => [row[0], row] as const));
const column: Record<WantissLocale, number> = { en: 0, fr: 1, ht: 2, es: 3, 'zh-Hans': 4 };

export function translateMe(source: string, locale: WantissLocale) {
  return bySource.get(source)?.[column[locale]] ?? source;
}
