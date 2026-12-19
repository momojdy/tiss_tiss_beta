create function public.wantiss_general_category_translation_pending(p_limit integer default 20) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'GENERAL_INVALID_TRANSLATION_BATCH' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select c.id,c.name_en,c.revision,c.parent_id,
 array_remove(array[case when nullif(btrim(c.name_fr),'') is null then 'fr' end,
 case when nullif(btrim(c.name_ht),'') is null then 'ht' end,
 case when nullif(btrim(c.name_es),'') is null then 'es' end,
 case when nullif(btrim(c.name_zh_hans),'') is null then 'zh-Hans' end],null) missing_locales
 from wantiss_import_private.general_categories c
 where c.active and (nullif(btrim(c.name_fr),'') is null or nullif(btrim(c.name_ht),'') is null or nullif(btrim(c.name_es),'') is null or nullif(btrim(c.name_zh_hans),'') is null)
 order by c.id limit p_limit) x),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_category_translation_pending(integer) from public,anon,authenticated;
grant execute on function public.wantiss_general_category_translation_pending(integer) to service_role;
create function public.wantiss_general_category_translation_save(p_id text,p_source text,p_revision bigint,p_names jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if p_names is null or jsonb_typeof(p_names)<>'object' or p_names='{}'::jsonb or exists(select 1 from jsonb_each(p_names) v where v.key not in ('fr','ht','es','zh-Hans') or jsonb_typeof(v.value)<>'string' or length(btrim(v.value #>> '{}')) not between 1 and 250) then raise exception 'GENERAL_INVALID_TRANSLATION' using errcode='22023'; end if;
 update wantiss_import_private.general_categories c set
 name_fr=coalesce(nullif(btrim(c.name_fr),''),p_names->>'fr'),
 name_ht=coalesce(nullif(btrim(c.name_ht),''),p_names->>'ht'),
 name_es=coalesce(nullif(btrim(c.name_es),''),p_names->>'es'),
 name_zh_hans=coalesce(nullif(btrim(c.name_zh_hans),''),p_names->>'zh-Hans'),
 revision=revision+1
 where c.id=p_id and c.active and c.name_en=p_source and c.revision=p_revision and (
 (nullif(btrim(c.name_fr),'') is null and p_names ? 'fr') or
 (nullif(btrim(c.name_ht),'') is null and p_names ? 'ht') or
 (nullif(btrim(c.name_es),'') is null and p_names ? 'es') or
 (nullif(btrim(c.name_zh_hans),'') is null and p_names ? 'zh-Hans'));
 return found;
end $$;
revoke all on function public.wantiss_general_category_translation_save(text,text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.wantiss_general_category_translation_save(text,text,bigint,jsonb) to service_role;

-- Context-specific translations of all categories and ancestor routes currently used by published products.
with translations(id,source,fr,ht,es,zh) as (values
('bags-and-luggage/backpacks','Backpacks','Sacs à dos','Sakado','Mochilas','双肩包'),
('bags-and-luggage/handbags','Handbags','Sacs à main','Sak a men','Bolsos de mano','手提包'),
('bags-and-luggage/handbags/everyday-handbags','Everyday handbags','Sacs à main du quotidien','Sak a men pou chak jou','Bolsos de uso diario','日常手提包'),
('bags-and-luggage/handbags/everyday-handbags/shoulder-bags','Shoulder bags','Sacs à porter à l''épaule','Sak pou pote sou zepòl','Bolsos de hombro','单肩包'),
('bags-and-luggage/handbags/everyday-handbags/totes','Totes','Cabas','Sak tote','Bolsos tote','托特包'),
('bags-and-luggage/handbags/small-handbags','Small handbags','Petits sacs à main','Ti sak a men','Bolsos pequeños','小型手提包'),
('bags-and-luggage/handbags/small-handbags/crossbody-bags','Crossbody bags','Sacs en bandoulière','Sak pou pote kwaze sou kò','Bolsos bandolera','斜挎包'),
('shoes-and-footwear/athletic-and-specialized-footwear','Athletic & specialized footwear','Chaussures de sport et spécialisées','Soulye espò ak soulye espesyalize','Calzado deportivo y especializado','运动及专业鞋类'),
('shoes-and-footwear/athletic-and-specialized-footwear/outdoor-shoes','Outdoor shoes','Chaussures de plein air','Soulye pou aktivite deyò','Calzado para actividades al aire libre','户外鞋'),
('shoes-and-footwear/athletic-and-specialized-footwear/outdoor-shoes/hiking-shoes','Hiking shoes','Chaussures de randonnée','Soulye pou randone','Calzado de senderismo','徒步鞋'),
('shoes-and-footwear/men-s-shoes','Men''s shoes','Chaussures pour hommes','Soulye pou gason','Calzado de hombre','男鞋'),
('shoes-and-footwear/men-s-shoes/boots','Boots','Bottes','Bòt','Botas','靴子'),
('shoes-and-footwear/men-s-shoes/boots/winter-boots','Winter boots','Bottes d''hiver','Bòt pou sezon fredi','Botas de invierno','冬靴'),
('shoes-and-footwear/men-s-shoes/casual-shoes','Casual shoes','Chaussures décontractées','Soulye pou chak jou','Calzado informal','休闲鞋'),
('shoes-and-footwear/men-s-shoes/casual-shoes/fashion-sneakers','Fashion sneakers','Baskets tendance','Tenis alamòd','Zapatillas de moda','时尚运动鞋'),
('shoes-and-footwear/men-s-shoes/casual-shoes/slip-ons','Slip-ons','Chaussures à enfiler','Soulye san lasèt pou glise pye','Zapatos sin cordones','一脚蹬休闲鞋'),
('shoes-and-footwear/men-s-shoes/dress-shoes','Dress shoes','Chaussures habillées','Soulye abiye','Zapatos de vestir','正装鞋'),
('shoes-and-footwear/men-s-shoes/dress-shoes/derbies','Derbies','Derbies','Soulye abiye Derby','Zapatos Derby','德比鞋')
) update wantiss_import_private.general_categories c set name_fr=coalesce(nullif(btrim(c.name_fr),''),t.fr),name_ht=coalesce(nullif(btrim(c.name_ht),''),t.ht),name_es=coalesce(nullif(btrim(c.name_es),''),t.es),name_zh_hans=coalesce(nullif(btrim(c.name_zh_hans),''),t.zh),revision=c.revision+1 from translations t where c.id=t.id and c.name_en=t.source and c.active and (nullif(btrim(c.name_fr),'') is null or nullif(btrim(c.name_ht),'') is null or nullif(btrim(c.name_es),'') is null or nullif(btrim(c.name_zh_hans),'') is null);
