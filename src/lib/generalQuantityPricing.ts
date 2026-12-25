/** Retail-only product-wide quantity schedules. Source prices stay private. */
export type GeneralQuantityTier={minimum_quantity:number;unit_price_minor:number};
export function generalQuantityMinimum(tiers?:readonly GeneralQuantityTier[]){return tiers?.[0]?.minimum_quantity??1;}
export function generalQuantityUnitPrice(tiers:readonly GeneralQuantityTier[]|undefined,quantity:number,base:number):number|null{
 if(!tiers?.length)return base;
 if(!Number.isSafeInteger(quantity)||quantity<generalQuantityMinimum(tiers))return null;
 return tiers.reduce<number|null>((value,tier)=>quantity>=tier.minimum_quantity?tier.unit_price_minor:value,null);
}
export function generalQuantityCopy(locale?:string|null){
 const language=(locale??'en').toLowerCase().split('-')[0];
 const labels={
 en:{title:'Quantity pricing',minimum:'Minimum order',unit:'per piece',pieces:'pieces',mix:'Mix any available designs and sizes of this product.'},
 fr:{title:'Tarifs par quantité',minimum:'Commande minimale',unit:'par pièce',pieces:'pièces',mix:'Combinez les modèles et tailles disponibles de ce produit.'},
 ht:{title:'Pri selon kantite',minimum:'Kantite minimòm',unit:'pa pyès',pieces:'pyès',mix:'Melanje nenpòt modèl ak tay ki disponib pou pwodui sa a.'},
 es:{title:'Precios por cantidad',minimum:'Pedido mínimo',unit:'por unidad',pieces:'unidades',mix:'Combina los diseños y tallas disponibles de este producto.'},
 zh:{title:'阶梯价格',minimum:'最小起订量',unit:'每件',pieces:'件',mix:'可混合选择该商品的不同款式和尺码。'},
 };
 return labels[language as keyof typeof labels]??labels.en;
}
export function generalQuantityRange(tiers:readonly GeneralQuantityTier[],index:number){
 return tiers[index+1]?tiers[index].minimum_quantity+'–'+(tiers[index+1].minimum_quantity-1):tiers[index].minimum_quantity+'+';
}
