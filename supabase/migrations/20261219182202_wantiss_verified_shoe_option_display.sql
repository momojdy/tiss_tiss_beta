-- Correct display only when the independent full SKU label AND size confirm the option.
-- Do not re-key stock, change prices, or translate malformed supplier tokens globally.
insert into wantiss_import_private.general_option_localizations
(dimension,source_value,name_fr,name_ht,name_es,name_zh_hans) values
('color','Gray (Leather-Look)','Gris (aspect cuir)','Gri (aparans kwi)','Gris (efecto cuero)','灰色（仿皮外观）'),
('color','Black (Leather-Look)','Noir (aspect cuir)','Nwa (aparans kwi)','Negro (efecto cuero)','黑色（仿皮外观）'),
('color','Beige (Leather-Look)','Beige (aspect cuir)','Bèj (aparans kwi)','Beige (efecto cuero)','米色（仿皮外观）'),
('color','White (Leather-Look)','Blanc (aspect cuir)','Blan (aparans kwi)','Blanco (efecto cuero)','白色（仿皮外观）'),
('color','Brown (Leather-Look)','Marron (aspect cuir)','Mawon (aparans kwi)','Marrón (efecto cuero)','棕色（仿皮外观）'),
('color','Mustard Yellow (Mesh)','Jaune moutarde (maille)','Jòn moutad (twal may)','Amarillo mostaza (malla)','芥末黄（网面）')
on conflict (dimension,source_value) do nothing;

update wantiss_import_private.general_option_localizations
set name_ht=replace(name_ht,'Twèl may','Twal may')
where dimension='color' and name_ht like '%Twèl may%';

create function wantiss_import_private.general_verified_display_options(p_values jsonb,p_name text)
returns jsonb language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p_values)='object' then
  case when p_values - 'color' - 'size'='{}'::jsonb
       and (p_values->>'size') in ('39','40','41','42','43','44')
       and p_name='Color: '||mapped||'; Size: '||(p_values->>'size')
  then jsonb_set(p_values,'{color}',to_jsonb(mapped))
  else p_values end
 else p_values end
 from (select case p_values->>'color'
  when '**Translation:**' then 'Gray (Mesh)'
  when '将' then 'Gray (Leather-Look)'
  when 'Gray (Leather)' then 'Gray (Leather-Look)'
  when 'Brown (Leather)' then 'Brown (Leather-Look)'
  when 'White (Leather)' then 'White (Leather-Look)'
  when 'Black (Leather)' then 'Black (Leather-Look)'
  when 'Beige (Leather)' then 'Beige (Leather-Look)'
  when 'Turmeric (Mesh)' then 'Mustard Yellow (Mesh)'
 end mapped) v
$$;
revoke all on function wantiss_import_private.general_verified_display_options(jsonb,text) from public,anon,authenticated;
grant execute on function wantiss_import_private.general_verified_display_options(jsonb,text) to service_role;

-- Preserve each installed RPC's complete access checks, market filters and grants.
-- Stop on drift rather than replacing another clause or rewriting an unrelated overload.
do $patch$
declare target regprocedure; original text; needle text; replacement text;
begin
 for target,needle,replacement in
 select * from (values
 ('public.wantiss_general_product_cards(uuid,uuid[])'::regprocedure,
 'wantiss_import_private.general_option_display(k.option_values,',
 'wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(k.option_values,k.name),'),
 ('public.wantiss_general_shop_discover(uuid,uuid,text,text,text,date,integer)'::regprocedure,
 'wantiss_import_private.general_option_display(k.option_values,',
 'wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(k.option_values,k.name),'),
 ('wantiss_import_private.catalogue_discover(uuid,uuid,integer,integer,text,boolean,timestamptz,timestamptz)'::regprocedure,
 'wantiss_import_private.general_option_display(k.option_values,',
 'wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(k.option_values,k.name),'),
 ('wantiss_import_private.general_sku_display(jsonb,text,text)'::regprocedure,
 'wantiss_import_private.general_option_display(p_values,p_locale)',
 'wantiss_import_private.general_option_display(wantiss_import_private.general_verified_display_options(p_values,p_name),p_locale)'),
 ('public.wantiss_general_admin_translation_health()'::regprocedure,
 $from$jsonb_each_text(case when jsonb_typeof(k.option_values)='object' then k.option_values else '{}'::jsonb end)$from$,
 $to$jsonb_each_text(case when jsonb_typeof(k.option_values)='object' then wantiss_import_private.general_verified_display_options(k.option_values,k.name) else '{}'::jsonb end)$to$)
 ) edits
 loop
  original:=pg_get_functiondef(target);
  if cardinality(string_to_array(original,needle))<>2 then raise exception 'Unexpected display expression in %',target; end if;
  execute replace(original,needle,replacement);
 end loop;
end $patch$;

do $verify$
declare sample jsonb:='{"color":"将","size":"40"}'; n text:='Color: Gray (Leather-Look); Size: 40';
begin
 if wantiss_import_private.general_verified_display_options(sample,'Color: Gray (Mesh); Size: 40') is distinct from sample
 or wantiss_import_private.general_verified_display_options(sample,'Color: Gray (Leather-Look); Size: 39') is distinct from sample
 or wantiss_import_private.general_verified_display_options(sample,n)->>'color' is distinct from 'Gray (Leather-Look)'
 or wantiss_import_private.general_sku_display(sample,n,'ht') is distinct from 'Gri (aparans kwi) / 40'
 or wantiss_import_private.general_sku_display(sample,n,'en') is distinct from n
 then raise exception 'Contextual shoe display test failed'; end if;
end $verify$;
