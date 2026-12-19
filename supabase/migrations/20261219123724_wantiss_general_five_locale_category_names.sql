-- First General taxonomy localization batch; preserve any staff-supplied translations.
alter table wantiss_import_private.general_categories
 add column if not exists name_es text check (char_length(name_es) between 1 and 160),
 add column if not exists name_zh_hans text check (char_length(name_zh_hans) between 1 and 160);

with translated(id,fr,ht,es,zh) as (values
 ('women-s-fashion','Mode femme','Mòd fanm','Moda para mujeres','女装'),
 ('men-s-fashion','Mode homme','Mòd gason','Moda para hombres','男装'),
 ('kids-fashion','Mode enfant','Mòd timoun','Moda infantil','童装'),
 ('shoes-and-footwear','Chaussures','Soulye','Calzado','鞋靴'),
 ('bags-and-luggage','Sacs et bagages','Sak ak bagaj','Bolsos y equipaje','箱包'),
 ('jewelry-watches-and-accessories','Bijoux, montres et accessoires','Bijou, mont ak akseswa','Joyería, relojes y accesorios','珠宝、手表及配饰'),
 ('beauty-and-personal-care','Beauté et soins personnels','Bote ak swen pèsonèl','Belleza y cuidado personal','美容与个人护理'),
 ('health-and-wellness','Santé et bien-être','Sante ak byennèt','Salud y bienestar','健康与保健'),
 ('phones-and-accessories','Téléphones et accessoires','Telefòn ak akseswa','Teléfonos y accesorios','手机及配件'),
 ('computers-and-tablets','Ordinateurs et tablettes','Òdinatè ak tablèt','Computadoras y tabletas','电脑和平板'),
 ('consumer-electronics','Électronique grand public','Aparèy elektwonik','Electrónica de consumo','消费电子'),
 ('home-and-living','Maison et quotidien','Kay ak lavi chak jou','Hogar y vida cotidiana','家居生活'),
 ('furniture','Mobilier','Mèb','Muebles','家具'),
 ('kitchen-and-dining','Cuisine et arts de la table','Kizin ak atik pou manje','Cocina y comedor','厨具与餐具'),
 ('home-appliances','Électroménager','Aparèy pou kay','Electrodomésticos','家用电器'),
 ('sports-and-outdoors','Sports et plein air','Espò ak aktivite deyò','Deportes y aire libre','运动与户外'),
 ('automotive-and-motorcycle','Auto et moto','Machin ak motosiklèt','Automóviles y motocicletas','汽车与摩托车'),
 ('toys-and-games','Jouets et jeux','Jwèt ak aktivite amizan','Juguetes y juegos','玩具与游戏'),
 ('baby-and-maternity','Bébé et maternité','Bebe ak matènite','Bebés y maternidad','母婴用品'),
 ('groceries-and-beverages','Épicerie et boissons','Pwovizyon ak bwason','Alimentos y bebidas','食品与饮料'),
 ('pet-supplies','Articles pour animaux de compagnie','Atik pou bèt kay','Artículos para mascotas','宠物用品'),
 ('books-and-stationery','Livres et papeterie','Liv ak founiti papye','Libros y papelería','图书与文具'),
 ('tools-hardware-and-home-improvement','Outils, quincaillerie et rénovation','Zouti, materyèl kenkayri ak renovasyon kay','Herramientas, ferretería y mejoras del hogar','工具、五金与家装'),
 ('arts-crafts-and-collectibles','Arts, loisirs créatifs et objets de collection','Atizay, atizana ak atik koleksyon','Arte, manualidades y coleccionables','艺术、手工与收藏品'),
 ('industrial-agricultural-and-commercial-supplies','Fournitures industrielles, agricoles et commerciales','Founiti pou endistri, agrikilti ak komès','Suministros industriales, agrícolas y comerciales','工业、农业与商业用品')
)
update wantiss_import_private.general_categories c
set name_fr=coalesce(c.name_fr,t.fr),name_ht=coalesce(c.name_ht,t.ht),
 name_es=coalesce(c.name_es,t.es),name_zh_hans=coalesce(c.name_zh_hans,t.zh),
 revision=c.revision+1,updated_at=now()
from translated t where c.id=t.id and c.parent_id is null
 and (c.name_fr is null or c.name_ht is null or c.name_es is null or c.name_zh_hans is null);

CREATE OR REPLACE FUNCTION public.wantiss_general_categories(p_market_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_market_id is not null and not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed) then
  raise exception 'GENERAL_INVALID_MARKET' using errcode='22023';
 end if;
 return (
  with recursive tree as materialized (select * from wantiss_import_private.general_active_categories()),
  visible as materialized (
    select c.id product_id,c.taxonomy_category_id category_id,c.published_at
    from wantiss_import_private.general_catalogue c join tree t on t.id=c.taxonomy_category_id
    where p_market_id is not null and c.status='published'
      and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
  ), ancestors as (
    select * from visible
    union all
    select a.product_id,t.parent_id,a.published_at from ancestors a join tree t on t.id=a.category_id where t.parent_id is not null
  ), totals as (
    select category_id,count(*) product_count,(array_agg(product_id order by published_at desc,product_id))[1] cover_product_id
    from ancestors group by category_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'parent_id',t.parent_id,'name_en',t.name_en,'name_fr',t.name_fr,'name_ht',t.name_ht,'name_es',t.name_es,'name_zh_hans',t.name_zh_hans,
   'sort_order',t.sort_order,'is_leaf',not exists(select 1 from wantiss_import_private.general_categories c where c.parent_id=t.id),
   'product_count',coalesce(s.product_count,0),'cover_product_id',s.cover_product_id,
   'thumbnail_revision',case when coalesce(m.custom_jpeg,m.default_jpeg) is not null then t.revision end,
   'thumbnail_custom',m.custom_jpeg is not null)
   order by t.sort_order,t.id),'[]'::jsonb) from tree t left join totals s on s.category_id=t.id left join wantiss_import_private.general_category_thumbnails m on m.category_id=t.id
 );
end $function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_admin_save_category_v2(p_id text, p_parent_id text, p_expected_revision bigint, p_name_en text, p_name_fr text, p_name_ht text, p_name_es text, p_name_zh_hans text, p_sort_order integer, p_active boolean, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare old_row wantiss_import_private.general_categories%rowtype; saved wantiss_import_private.general_categories%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');
 perform wantiss_import_private.require_reason(p_reason);
 if p_name_en is null or length(btrim(p_name_en)) not between 1 and 160 or length(btrim(coalesce(p_name_fr,'')))>160 or length(btrim(coalesce(p_name_ht,'')))>160
 or length(btrim(coalesce(p_name_es,'')))>160 or length(btrim(coalesce(p_name_zh_hans,'')))>160
 or p_sort_order is null or p_sort_order not between 0 and 100000 or p_active is null then
  raise exception 'GENERAL_INVALID_CATEGORY' using errcode='22023';
 end if;
 perform pg_advisory_xact_lock(97214061);
 if p_id is null then
  if p_parent_id is not null and not exists(select 1 from wantiss_import_private.general_active_categories() where id=p_parent_id) then
   raise exception 'GENERAL_INVALID_CATEGORY_PARENT' using errcode='22023';
  end if;
  if p_parent_id is not null and not exists(select 1 from wantiss_import_private.general_categories where parent_id=p_parent_id)
   and (exists(select 1 from wantiss_import_private.general_catalogue where taxonomy_category_id=p_parent_id)
   or exists(select 1 from wantiss_import_private.general_drafts where taxonomy_category_id=p_parent_id)) then
   raise exception 'GENERAL_CATEGORY_IN_USE' using errcode='22023';
  end if;
  insert into wantiss_import_private.general_categories(id,parent_id,name_en,name_fr,name_ht,name_es,name_zh_hans,sort_order,active)
   values('custom-'||gen_random_uuid()::text,p_parent_id,btrim(p_name_en),nullif(btrim(p_name_fr),''),nullif(btrim(p_name_ht),''),nullif(btrim(p_name_es),''),nullif(btrim(p_name_zh_hans),''),p_sort_order,p_active)
   returning * into saved;
 else
  select * into old_row from wantiss_import_private.general_categories where id=p_id for update;
  if not found or old_row.revision is distinct from p_expected_revision then raise exception 'GENERAL_CATEGORY_CONFLICT' using errcode='40001'; end if;
  if old_row.parent_id is distinct from p_parent_id then raise exception 'GENERAL_CATEGORY_PARENT_IMMUTABLE' using errcode='22023'; end if;
  if old_row.active and not p_active and exists(
   with recursive branch as (
    select id from wantiss_import_private.general_categories where id=p_id
    union all select c.id from wantiss_import_private.general_categories c join branch b on c.parent_id=b.id
   )
   select 1 from branch b where exists(select 1 from wantiss_import_private.general_category_aliases a where a.category_id=b.id)
    or exists(select 1 from wantiss_import_private.general_drafts d where d.taxonomy_category_id=b.id)
    or exists(select 1 from wantiss_import_private.general_catalogue c where c.taxonomy_category_id=b.id)
  ) then raise exception 'GENERAL_CATEGORY_IN_USE' using errcode='22023'; end if;
  update wantiss_import_private.general_categories set name_en=btrim(p_name_en),name_fr=nullif(btrim(p_name_fr),''),name_ht=nullif(btrim(p_name_ht),''),name_es=nullif(btrim(p_name_es),''),name_zh_hans=nullif(btrim(p_name_zh_hans),''),
   sort_order=p_sort_order,active=p_active,revision=revision+1,updated_at=now() where id=p_id returning * into saved;
 end if;
 insert into wantiss_import_private.general_category_events(actor,category_id,reason,previous,current)
 values(auth.uid(),saved.id,btrim(p_reason),case when p_id is null then null else to_jsonb(old_row) end,to_jsonb(saved));
 return to_jsonb(saved);
end $function$;

revoke all on function public.wantiss_general_admin_save_category_v2(text,text,bigint,text,text,text,text,text,integer,boolean,text) from public,anon,authenticated;
grant execute on function public.wantiss_general_admin_save_category_v2(text,text,bigint,text,text,text,text,text,integer,boolean,text) to authenticated;
