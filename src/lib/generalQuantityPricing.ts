/** Retail-only quantity schedules. Source prices stay private. */
export type GeneralQuantityScope='product'|'sku';
type QuantitySelection={options:Record<string,string|undefined>;quantity:number};
export type GeneralQuantityTier={minimum_quantity:number;unit_price_minor:number};
export function generalQuantityMinimum(tiers?:readonly GeneralQuantityTier[],minimum?:number){return typeof minimum==='number'&&Number.isInteger(minimum)&&minimum>0&&minimum<=10000?minimum:tiers?.[0]?.minimum_quantity??1;}
export function generalQuantityScopeCount(rows:readonly QuantitySelection[],scope:GeneralQuantityScope='product',sku?:string){return rows.reduce((sum,row)=>sum+(scope==='product'||row.options.sku===sku?row.quantity:0),0);}
export function generalQuantityShortfalls(rows:readonly QuantitySelection[],minimum:number,scope:GeneralQuantityScope='product'){
 if(!rows.length)return [];
 if(scope==='product'){const quantity=generalQuantityScopeCount(rows,scope);return quantity<minimum?[{sku:undefined,quantity}]:[];}
 const ids=[...new Set(rows.map(row=>row.options.sku))];return ids.map(sku=>({sku,quantity:generalQuantityScopeCount(rows,scope,sku)})).filter(row=>row.quantity<minimum);
}
export function generalQuantityUnitPrice(tiers:readonly GeneralQuantityTier[]|undefined,quantity:number,base:number):number|null{
 if(!tiers?.length)return base;
 if(!Number.isSafeInteger(quantity)||quantity<generalQuantityMinimum(tiers))return null;
 return tiers.reduce<number|null>((value,tier)=>quantity>=tier.minimum_quantity?tier.unit_price_minor:value,null);
}
export function generalQuantityCopy(locale?:string|null,scope:GeneralQuantityScope='product'){
 const language=(locale??'en').toLowerCase().split('-')[0];
 const labels={
 en:{perVariant:'Minimum per variant',same:'Each exact color, design and size must meet its own threshold.',title:'Quantity pricing',minimum:'Minimum order',unit:'per piece',pieces:'pieces',mix:'Mix any available designs and sizes of this product.'},
 fr:{perVariant:'Minimum par variante',same:'Chaque combinaison exacte de modèle, couleur et taille doit atteindre son propre seuil.',title:'Tarifs par quantité',minimum:'Commande minimale',unit:'par pièce',pieces:'pièces',mix:'Combinez les modèles et tailles disponibles de ce produit.'},
 ht:{perVariant:'Minimòm pa varyant',same:'Chak konbinezon egzak desen, koulè ak gwosè dwe rive nan kantite pa li.',title:'Pri selon kantite',minimum:'Kantite minimòm',unit:'pa pyès',pieces:'pyès',mix:'Melanje nenpòt modèl ak tay ki disponib pou pwodui sa a.'},
 es:{perVariant:'Mínimo por variante',same:'Cada combinación exacta de diseño, color y talla debe alcanzar su propio umbral.',title:'Precios por cantidad',minimum:'Pedido mínimo',unit:'por unidad',pieces:'unidades',mix:'Combina los diseños y tallas disponibles de este producto.'},
 zh:{perVariant:'每个规格的最小起订量',same:'每个款式、颜色和尺码组合需单独达到数量门槛。',title:'阶梯价格',minimum:'最小起订量',unit:'每件',pieces:'件',mix:'可混合选择该商品的不同款式和尺码。'},
 };
 const copy=labels[language as keyof typeof labels]??labels.en;
 return scope==='sku'?{...copy,minimum:copy.perVariant,mix:copy.same}:copy;
}
export function generalQuantityRange(tiers:readonly GeneralQuantityTier[],index:number){
 return tiers[index+1]?tiers[index].minimum_quantity+'–'+(tiers[index+1].minimum_quantity-1):tiers[index].minimum_quantity+'+';
}
