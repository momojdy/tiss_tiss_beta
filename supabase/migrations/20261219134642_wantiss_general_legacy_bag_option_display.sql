-- Legacy bag listings predate structured SKU metadata. Display-only exact source name translations.
create table wantiss_import_private.general_legacy_bag_sku_localizations(
 source_value text primary key,name_en text not null,name_fr text not null,name_ht text not null,name_es text not null,name_zh_hans text not null
);
alter table wantiss_import_private.general_legacy_bag_sku_localizations enable row level security;
revoke all on wantiss_import_private.general_legacy_bag_sku_localizations from public,anon,authenticated,service_role;
insert into wantiss_import_private.general_legacy_bag_sku_localizations(source_value,name_en,name_fr,name_ht,name_es,name_zh_hans) values
('Black','Black','Noir','Nwa','Negro','黑色'),
('Brown','Brown','Marron','Mawon','Marrón','棕色'),
('White','White','Blanc','Blan','Blanco','白色'),
('Off-White','Off-White','Blanc cassé','Blan kase','Blanco roto','米白色'),
('Pink','Pink','Rose','Woz','Rosa','粉色'),
('Blue','Blue','Bleu','Ble','Azul','蓝色'),
('Khaki','Khaki','Kaki','Kaki','Caqui','卡其色'),
('Green','Green','Vert','Vèt','Verde','绿色'),
('Silver','Silver','Argenté','Ajan','Plateado','银色'),
('Gray','Gray','Gris','Gri','Gris','灰色'),
('Purple','Purple','Violet','Vyolèt','Morado','紫色'),
('Red','Red','Rouge','Wouj','Rojo','红色'),
('Brown;Package Size:Medium','Brown · Package Size: Medium','Marron · Taille du sac: Moyen','Mawon · Gwosè sak la: Mwayen','Marrón · Tamaño del bolso: Mediano','棕色 · 包尺寸: 中号'),
('Light Blue','Light Blue','Bleu clair','Ble klè','Azul claro','浅蓝色'),
('Wine Red','Wine Red','Bordeaux','Wouj diven','Rojo vino','酒红色'),
('Black;Package Size:Medium','Black · Package Size: Medium','Noir · Taille du sac: Moyen','Nwa · Gwosè sak la: Mwayen','Negro · Tamaño del bolso: Mediano','黑色 · 包尺寸: 中号'),
('Dark Blue','Dark Blue','Bleu foncé','Ble fonse','Azul oscuro','深蓝色'),
('Brown;Package Size:Small','Brown · Package Size: Small','Marron · Taille du sac: Petit','Mawon · Gwosè sak la: Piti','Marrón · Tamaño del bolso: Pequeño','棕色 · 包尺寸: 小号'),
('Yellow Brown','Yellow Brown','Marron jaune','Mawon jòn','Marrón amarillento','黄棕色'),
('Ebony Color','Ebony Color','Couleur ébène','Koulè eben','Color ébano','乌木色'),
('Light Pink','Light Pink','Rose clair','Woz klè','Rosa claro','浅粉色'),
('Millet','Millet','Couleur millet','Koulè pitimi','Color mijo','小米色'),
('Dark Brown','Dark Brown','Marron foncé','Mawon fonse','Marrón oscuro','深棕色'),
('White with Black','White with Black','Blanc et Noir','Blan ak Nwa','Blanco con Negro','白色配黑色'),
('White with Brown','White with Brown','Blanc et Marron','Blan ak Mawon','Blanco con Marrón','白色配棕色'),
('Light Purple','Light Purple','Violet clair','Vyolèt klè','Morado claro','浅紫色'),
('Pearl White','Pearl White','Blanc nacré','Blan pèl','Blanco perla','珍珠白'),
('Black;Package Size:Small','Black · Package Size: Small','Noir · Taille du sac: Petit','Nwa · Gwosè sak la: Piti','Negro · Tamaño del bolso: Pequeño','黑色 · 包尺寸: 小号'),
('Off-White with Black','Off-White with Black','Blanc cassé et Noir','Blan kase ak Nwa','Blanco roto con Negro','米白色配黑色'),
('White with Khaki','White with Khaki','Blanc et Kaki','Blan ak Kaki','Blanco con Caqui','白色配卡其色'),
('Black and White','Black and White','Noir et blanc','Nwa ak blan','Negro y blanco','黑白色'),
('Sky Blue','Sky Blue','Bleu ciel','Ble syèl','Azul cielo','天蓝色'),
('Deep Pink','Deep Pink','Rose foncé','Woz fonse','Rosa intenso','深粉色'),
('갈색','Brown','Marron','Mawon','Marrón','棕色'),
('白色','White','Blanc','Blan','Blanco','白色'),
('Milk Tea Color','Milk Tea Color','Couleur thé au lait','Koulè te ak lèt','Color té con leche','奶茶色'),
('Milky White','Milky White','Blanc laiteux','Blan lèt','Blanco lechoso','乳白色'),
('Denim Blue','Denim Blue','Bleu denim','Ble abako','Azul denim','牛仔蓝'),
('Pink with White','Pink with White','Rose et Blanc','Woz ak Blan','Rosa con Blanco','粉色配白色'),
('Pink with Silver','Pink with Silver','Rose et Argenté','Woz ak Ajan','Rosa con Plateado','粉色配银色'),
('Fruit Green','Fruit Green','Vert fruit','Vèt fwi','Verde fruta','果绿色'),
('Azure','Azure','Azur','Ble azir','Azul celeste','蔚蓝色'),
('Mocha Brown','Mocha Brown','Marron moka','Mawon moka','Marrón moca','摩卡棕'),
('Rose Red','Rose Red','Rouge rosé','Wouj woz','Rojo rosado','玫红色'),
('Square','Square','Carré','Kare','Cuadrado','方形'),
('Stars','Stars','Étoiles','Zetwal','Estrellas','星星'),
('Transparent Color','Transparent Color','Transparent','Transparan','Transparente','透明色'),
('White Gray','White Gray','Blanc et gris','Blan ak gri','Blanco y gris','白灰色'),
('White Green','White Green','Blanc et vert','Blan ak vèt','Blanco y verde','白绿色'),
('Wine Red;Package Size:Small','Wine Red · Package Size: Small','Bordeaux · Taille du sac: Petit','Wouj diven · Gwosè sak la: Piti','Rojo vino · Tamaño del bolso: Pequeño','酒红色 · 包尺寸: 小号'),
('米白色','Off-White','Blanc cassé','Blan kase','Blanco roto','米白色'),
('色の分類:Khaki','Khaki','Kaki','Kaki','Caqui','卡其色'),
('色の分類:Light Gray','Light Gray','Gris clair','Gri klè','Gris claro','浅灰色'),
('色の分類:黑色','Black','Noir','Nwa','Negro','黑色'),
('蓝色','Blue','Bleu','Ble','Azul','蓝色'),
('適用範圍:Blue','Applicable scope: Blue','Champ d’application : Bleu','Domèn aplikasyon: Ble','Ámbito de aplicación: Azul','适用范围：蓝色'),
('適用範圍:Green','Applicable scope: Green','Champ d’application : Vert','Domèn aplikasyon: Vèt','Ámbito de aplicación: Verde','适用范围：绿色'),
('適用範圍:Off-White','Applicable scope: Off-White','Champ d’application : Blanc cassé','Domèn aplikasyon: Blan kase','Ámbito de aplicación: Blanco roto','适用范围：米白色'),
('Pearlescent Light Pink','Pearlescent Light Pink','Rose clair nacré','Woz klè pèl','Rosa claro perlado','珠光浅粉'),
('Apricot Gray','Apricot Gray','Gris abricot','Gri abiko','Gris albaricoque','杏灰色'),
('Beige Brown','Beige Brown','Marron beige','Mawon bèj','Marrón beige','米棕色'),
('Black Coffee Color','Black Coffee Color','Noir café','Nwa kafe','Negro café','黑咖色'),
('Black, Comes with a Complimentary Gift Bag Suitable for Presentation at Department Stores.','Black, Comes with a Complimentary Gift Bag Suitable for Presentation at Department Stores.','Noir, avec sac cadeau offert adapté à une présentation en grand magasin.','Nwa, vini ak yon sak kado gratis ki apwopriye pou prezantasyon nan gwo magazen.','Negro, incluye una bolsa de regalo gratuita adecuada para presentación en grandes almacenes.','黑色，附赠适合百货商场礼品展示的礼袋。'),
('Blue Plaid','Blue Plaid','Carreaux bleus','Karo ble','Cuadros azules','蓝色格纹'),
('Blue with Brown','Blue with Brown','Bleu et Marron','Ble ak Mawon','Azul con Marrón','蓝色配棕色'),
('Blue with White','Blue with White','Bleu et Blanc','Ble ak Blan','Azul con Blanco','蓝色配白色'),
('Brown Blue','Brown Blue','Marron et bleu','Mawon ak ble','Marrón y azul','棕蓝色'),
('Brown Gray','Brown Gray','Marron et gris','Mawon ak gri','Marrón y gris','棕灰色'),
('Brown Leopard Print','Brown Leopard Print','Imprimé léopard marron','Desen leyopa mawon','Estampado leopardo marrón','棕色豹纹'),
('Camel','Camel','Camel','Mawon chamo','Camel','驼色'),
('Camouflage Coffee','Camouflage Coffee','Camouflage café','Kamouflaj kafe','Camuflaje café','咖色迷彩'),
('Camouflage Yellow','Camouflage Yellow','Camouflage jaune','Kamouflaj jòn','Camuflaje amarillo','黄色迷彩'),
('Caramel Color','Caramel Color','Caramel','Karamèl','Caramelo','焦糖色'),
('Champagne','Champagne','Champagne','Chanpay','Champán','香槟色'),
('Color Block Denim Blue','Color Block Denim Blue','Bleu denim à blocs de couleurs','Ble abako ak blòk koulè','Azul denim de bloques de color','撞色牛仔蓝'),
('Creamy White with Coffee','Creamy White with Coffee','Blanc crème et café','Blan krèm ak kafe','Blanco crema con café','奶白配咖色'),
('Custard','Custard','Jaune crème pâtissière','Jòn krèm','Amarillo crema','奶黄色'),
('Dark Gray','Dark Gray','Gris foncé','Gri fonse','Gris oscuro','深灰色'),
('Denim Dark Blue','Denim Dark Blue','Bleu denim foncé','Ble abako fonse','Azul denim oscuro','深牛仔蓝'),
('Denim White','Denim White','Denim blanc','Abako blan','Denim blanco','牛仔白'),
('Diamond','Diamond','Losange','Fòm lozanj','Rombo','菱形'),
('Glow-In-The-Dark Black','Glow-In-The-Dark Black','Noir phosphorescent','Nwa ki klere nan fènwa','Negro que brilla en la oscuridad','夜光黑'),
('Gray Plaid;Package Size:Medium','Gray Plaid · Package Size: Medium','Carreaux gris · Taille du sac: Moyen','Karo gri · Gwosè sak la: Mwayen','Cuadros grises · Tamaño del bolso: Mediano','灰色格纹 · 包尺寸: 中号'),
('Green;Package Size:Medium','Green · Package Size: Medium','Vert · Taille du sac: Moyen','Vèt · Gwosè sak la: Mwayen','Verde · Tamaño del bolso: Mediano','绿色 · 包尺寸: 中号'),
('Grid','Grid','Quadrillage','Griy','Cuadrícula','网格'),
('Khaki with White','Khaki with White','Kaki et Blanc','Kaki ak Blan','Caqui con Blanco','卡其色配白色'),
('Light Brown','Light Brown','Marron clair','Mawon klè','Marrón claro','浅棕色'),
('Light Green','Light Green','Vert clair','Vèt klè','Verde claro','浅绿色'),
('Millet;Package Size:Medium','Millet · Package Size: Medium','Couleur millet · Taille du sac: Moyen','Koulè pitimi · Gwosè sak la: Mwayen','Color mijo · Tamaño del bolso: Mediano','小米色 · 包尺寸: 中号'),
('Mint Green','Mint Green','Vert menthe','Vèt mant','Verde menta','薄荷绿'),
('Off-White with Blue','Off-White with Blue','Blanc cassé et Bleu','Blan kase ak Ble','Blanco roto con Azul','米白色配蓝色'),
('Off-White with Pink','Off-White with Pink','Blanc cassé et Rose','Blan kase ak Woz','Blanco roto con Rosa','米白色配粉色'),
('Off-White, Comes with a Gift Bag from the Counter','Off-White, Comes with a Gift Bag from the Counter','Blanc cassé, avec un sac cadeau du comptoir.','Blan kase, vini ak yon sak kado ki soti nan kontwa a.','Blanco roto, incluye una bolsa de regalo del mostrador.','米白色，附柜台礼袋。'),
('Pearlescent Pink','Pearlescent Pink','Rose nacré','Woz pèl','Rosa perlado','珠光粉'),
('Pearlescent Silver','Pearlescent Silver','Argenté nacré','Ajan pèl','Plateado perlado','珠光银'),
('Pink Plaid','Pink Plaid','Carreaux roses','Karo woz','Cuadros rosas','粉色格纹'),
('Pu Black','Pu Black','Noir PU','Nwa PU','Negro PU','黑色 PU'),
('Pu Brown','Pu Brown','Marron PU','Mawon PU','Marrón PU','棕色 PU'),
('Rice Gray','Rice Gray','Gris riz','Gri diri','Gris arroz','米灰色'),
('Rice with Black','Rice with Black','Beige et noir','Bèj ak nwa','Beige y negro','米色配黑'),
('Rice with White','Rice with White','Beige et blanc','Bèj ak blan','Beige y blanco','米色配白'),
('Yellow','Yellow','Jaune','Jòn','Amarillo','黄色'),
('Silver Gray','Silver Gray','Gris argenté','Gri ajan','Gris plateado','银灰色'),
('White and Black','White and Black','Blanc et noir','Blan ak nwa','Blanco y negro','白黑色');
create function wantiss_import_private.general_catalogue_sku_display(p_values jsonb,p_name text,p_locale text,p_category text) returns text
language sql stable set search_path='' as $$
 select case when (p_values is null or p_values='{}'::jsonb) and p_category in ('Backpacks','Crossbody Bags','Handbags','Shoulder Bags','Tote Bags')
 then coalesce((select case p_locale when 'fr' then l.name_fr when 'ht' then l.name_ht when 'es' then l.name_es when 'zh-Hans' then l.name_zh_hans else l.name_en end from wantiss_import_private.general_legacy_bag_sku_localizations l where l.source_value=p_name),p_name)
 else wantiss_import_private.general_sku_display(p_values,p_name,p_locale) end
$$;
revoke all on function wantiss_import_private.general_catalogue_sku_display(jsonb,text,text,text) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.wantiss_general_product_cards(p_market_id uuid, p_product_ids uuid[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,coalesce(localized.title,c.title) as title,coalesce(localized.description,c.description) as description,c.title as source_title,c.description as source_description,localized.locale as display_locale,c.category,wantiss_import_private.general_category_display(c.taxonomy_category_id,c.category,wantiss_import_private.general_display_locale()) as display_category,c.currency,
  c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
  c.first_published_at>=now()-interval '30 days' as is_new,
  (select min((k->>'price_minor')::bigint) from jsonb_array_elements(skus.rows) k) as price_minor,
  skus.rows as skus,
  eng.delivered_units,eng.saved_count,eng.view_count
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description
 join wantiss_import_private.settings s on s.singleton
 cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,
   'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(k.option_values,wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),c.category),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active
 ) skus
 cross join lateral wantiss_import_private.general_card_engagement(p_market_id,c.id) eng
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),p_product_ids,null))
) cards;
$function$;


CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_discover(p_market_id uuid, p_business_id uuid, p_offset integer, p_limit integer, p_query text, p_recent boolean, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 if p_query is not null and length(btrim(p_query)) not between 1 and 200 then raise exception 'GENERAL_INVALID_SEARCH' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z)-'sort_at' order by z.sort_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,coalesce(localized.title,c.title) as title,coalesce(localized.description,c.description) as description,c.title as source_title,c.description as source_description,localized.locale as display_locale,c.category,wantiss_import_private.general_category_display(c.taxonomy_category_id,c.category,wantiss_import_private.general_display_locale()) as display_category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,c.first_published_at,
 (c.first_published_at <= now() and c.first_published_at > now()-interval '336 hours') is_new,
 case when p_recent then c.first_published_at else c.published_at end sort_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(k.option_values,wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),c.category),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description join wantiss_import_private.settings s on s.singleton where (p_business_id is null or c.business_id=p_business_id)
 and (c.market_id=p_market_id or exists (select 1 from wantiss_import_private.general_listing_markets lm
   where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
 and (p_start is null or c.first_published_at>=p_start)
 and (p_end is null or c.first_published_at<p_end)
 and (not p_recent or c.first_published_at>=now()-interval '30 days')
 and (p_query is null or position(lower(btrim(p_query)) in lower(c.title||' '||c.category||' '||b.name))>0 or wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query)>0)
 and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,auth.uid(),null,p_business_id))
 order by sort_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $function$;


CREATE OR REPLACE FUNCTION public.wantiss_general_shop_discover(p_market_id uuid, p_business_id uuid, p_query text DEFAULT NULL::text, p_sort text DEFAULT 'recommended'::text, p_filter text DEFAULT 'all'::text, p_day date DEFAULT NULL::date, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 actor uuid:=auth.uid();
 market_zone text;
 today date;
 result jsonb;
 calendar jsonb;
 listing_count bigint;
begin
 if actor is null or not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 if p_business_id is null or p_offset is null or p_offset not between 0 and 100000
  or p_sort is null or p_sort not in ('recommended','newest','priceLow','priceHigh')
  or p_filter is null or p_filter not in ('all','deals','new') or length(p_query)>120 then
  raise exception 'GENERAL_INVALID_SHOP_REQUEST' using errcode='22023';
 end if;
 select case m.country_code when 'HT' then 'America/Port-au-Prince' when 'DO' then 'America/Santo_Domingo'
   when 'US' then 'America/New_York' when 'CA' then 'America/Toronto' when 'PH' then 'Asia/Manila' else 'UTC' end
 into market_zone from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed;
 if not found then raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='22023'; end if;
 today:=(now() at time zone market_zone)::date;
 if p_day is not null and p_day not between today-30 and today then
  raise exception 'GENERAL_INVALID_DAY' using errcode='22023';
 end if;

 with visible as materialized (
  select c.*,b.name as merchant_name,s.general_commission_bps
  from wantiss_import_private.general_catalogue c
  join public.businesses b on b.id=c.business_id
  cross join wantiss_import_private.settings s
  where s.singleton and c.business_id=p_business_id and c.status='published'
  and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets lm
    where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
  and c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,actor,null,p_business_id))
 ), day_counts as (
  select (v.first_published_at at time zone market_zone)::date as arrival_date,count(*) as total
  from visible v where p_offset=0 and v.first_published_at>=now()-interval '30 days'
  group by 1
 ), candidates as (
  select v.*,case when p_sort in ('priceLow','priceHigh') or p_filter='deals' then
   (select min(d.price_minor-coalesce((wantiss_import_private.general_price(v.id,d.price_minor,v.general_commission_bps)->>'discount')::bigint,0))
    from (select distinct k.price_minor from wantiss_import_private.general_buyer_skus k where k.product_id=v.id and k.active) d) end as ranked_price
  from visible v
  where (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',v.title,v.category,v.merchant_name)))>0 or wantiss_import_private.general_localized_search_rank(v.id,v.title,v.description,p_query)>0)
   and (p_filter<>'new' or v.first_published_at>=now()-interval '30 days')
   and (p_day is null or (v.first_published_at at time zone market_zone)::date=p_day
     and v.first_published_at>=now()-interval '30 days')
 ), ranked as (
  select v.* from candidates v where p_filter<>'deals' or v.compare_at_minor>v.ranked_price
  order by case when p_sort in ('priceLow','priceHigh') then v.currency end,
   case when p_sort='priceLow' then v.ranked_price end,
   case when p_sort='priceHigh' then v.ranked_price end desc,
   case when p_sort='newest' or p_day is not null then v.first_published_at else v.published_at end desc,v.id
  offset p_offset limit 30
 ), paginated as (
  select v.id,v.business_id,v.merchant_name,coalesce(localized.title,v.title) as title,coalesce(localized.description,v.description) as description,v.title as source_title,v.description as source_description,localized.locale as display_locale,v.category,wantiss_import_private.general_category_display(v.taxonomy_category_id,v.category,wantiss_import_private.general_display_locale()) as display_category,v.currency,p.price_minor,v.compare_at_minor,v.published_at,v.first_published_at,v.weight_grams,
   v.first_published_at>=now()-interval '30 days' is_new,p.skus
  from ranked v left join wantiss_import_private.general_product_localizations localized on localized.product_id=v.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=v.title and localized.source_description is not distinct from v.description cross join lateral (
   select min(k.price_minor-d.discount) price_minor,
    jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-d.discount,
      'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(k.option_values,wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),v.category),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) skus
   from wantiss_import_private.general_buyer_skus k cross join lateral (
    select coalesce((wantiss_import_private.general_price(v.id,k.price_minor,v.general_commission_bps)->>'discount')::bigint,0) discount
   ) d where k.product_id=v.id and k.active
  ) p
 )
 select coalesce((select jsonb_agg(to_jsonb(p) order by case when p_sort in ('priceLow','priceHigh') then p.currency end,
     case when p_sort='priceLow' then p.price_minor end, case when p_sort='priceHigh' then p.price_minor end desc,
     case when p_sort='newest' or p_day is not null then p.first_published_at else p.published_at end desc,p.id) from paginated p),'[]'::jsonb),
  (select jsonb_agg(jsonb_build_object('day',today-d.n,'count',coalesce(dc.total,0)) order by d.n)
   from generate_series(0,30) d(n) left join day_counts dc on dc.arrival_date=today-d.n where p_offset=0),
  (select count(*) from visible)
 into result,calendar,listing_count;
 return jsonb_build_object('products',result,'days',calendar,'shop_count',listing_count);
end $function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_cart(p_market_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',coalesce(localized.title,c.title),'source_title',c.title,'sku_name',wantiss_import_private.general_catalogue_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale(),c.category),'source_sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'checkout_eligible',not c.pilot_only and c.market_id=p_market_id,'available',k.active and k.stock>=i.quantity and wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,k.id,i.quantity) and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_buyer_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description join wantiss_import_private.settings s on s.singleton where i.user_id=auth.uid() and i.market_id=p_market_id
  and ((not c.pilot_only and c.market_id=p_market_id) or wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()))),'[]');
end $function$;

-- Monitor actual active catalogue variant display coverage using the existing moderation permission.
create or replace function public.wantiss_general_admin_translation_health() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 return (with counts as (
 select c.id,count(l.product_id) as translated from wantiss_import_private.general_catalogue c
 left join wantiss_import_private.general_product_localizations l on l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description
 where c.status='published' group by c.id
 ), options as (
 select e.key dimension,e.value source_value,count(*) sku_count
 from wantiss_import_private.general_buyer_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id
 cross join lateral jsonb_each_text(case when jsonb_typeof(k.option_values)='object' then k.option_values else '{}'::jsonb end) e
 where c.status='published' and k.active group by e.key,e.value
 union all
 select 'legacy_bag_sku',k.name,count(*) from wantiss_import_private.general_buyer_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.status='published' and k.active and (k.option_values is null or k.option_values='{}'::jsonb) and c.category in ('Backpacks','Crossbody Bags','Handbags','Shoulder Bags','Tote Bags') group by k.name
 ), coverage as (
 select o.*,(l.source_value is not null or legacy.source_value is not null) complete from options o
 left join wantiss_import_private.general_option_localizations l on l.dimension=o.dimension and l.source_value=o.source_value
 left join wantiss_import_private.general_legacy_bag_sku_localizations legacy on o.dimension='legacy_bag_sku' and legacy.source_value=o.source_value
 )
 select jsonb_build_object('products',count(*),'complete_products',count(*) filter(where translated=5),
 'translation_rows',coalesce(sum(translated),0),'required_rows',count(*)*5,
 'categories',(select count(*) from wantiss_import_private.general_categories where active),
 'complete_categories',(select count(*) from wantiss_import_private.general_categories where active and nullif(btrim(name_fr),'') is not null and nullif(btrim(name_ht),'') is not null and nullif(btrim(name_es),'') is not null and nullif(btrim(name_zh_hans),'') is not null),
 'option_values',(select count(*) from coverage),'complete_option_values',(select count(*) from coverage where complete),
 'untranslated_options',coalesce((select jsonb_agg(to_jsonb(z)) from (select dimension,source_value,sku_count from coverage where not complete order by sku_count desc,dimension,source_value limit 50) z),'[]'::jsonb)) from counts);
end $$;
revoke all on function public.wantiss_general_admin_translation_health() from public,anon,authenticated;
grant execute on function public.wantiss_general_admin_translation_health() to authenticated;
