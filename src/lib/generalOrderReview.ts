import type {GeneralCartItem,GeneralCatalogueState,GeneralSku} from './generalCommerce';

/** Cart review is not payment authorization. All selected, available lines stay in the
 * review; never silently drop pilot/market-ineligible lines before a payment quote. */
export const selectedGeneralReviewItems=(rows:readonly GeneralCartItem[])=>rows.filter(row=>row.selected&&row.available);
export function generalReviewPaymentEnabled(state:GeneralCatalogueState|null,rows:readonly GeneralCartItem[],directSku?:GeneralSku){
 return !!state?.checkout_enabled&&(state.wallet_enabled||state.card_enabled)&&rows.length>0
   &&rows.every(row=>row.available&&row.checkout_eligible!==false)&&!directSku?.shared_stock;
}
