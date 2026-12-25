-- Display-only values. Exact supplier identities and SKU commerce facts remain unchanged.
alter table wantiss_import_private.general_option_localizations add column if not exists name_en text;
alter table wantiss_import_private.general_option_localizations enable row level security;
insert into wantiss_import_private.general_option_localizations(dimension,source_value,name_fr,name_ht,name_es,name_zh_hans,name_en) values
('color','200 克特价白','Blanc offre spéciale 200g','Blan òf espesyal 200g','Blanco oferta especial 200g','200克特惠白','200g Special Offer White'),
('color','200g Special Offer White','Blanc offre spéciale 200g','Blan òf espesyal 200g','Blanco oferta especial 200g','200克特惠白',null),
('color','200g Special White','Blanc offre spéciale 200g','Blan òf espesyal 200g','Blanco oferta especial 200g','200克特惠白',null),
('color','200g Value White Tea','T-shirt blanc offre 200g','Mayo blan òf 200g','Camiseta blanca oferta 200g','200克特惠白T恤','200g Value White T-Shirt'),
('color','200克特惠白','Blanc offre spéciale 200g','Blan òf espesyal 200g','Blanco oferta especial 200g','200克特惠白','200g Special White'),
('color','23426 Black','Short de sport 23426 · Noir','Chòt espò 23426 · Nwa','Pantalón deportivo 23426 · Negro','运动短裤 23426 · 黑色','23426 · Black Sports Shorts'),
('color','23426 Pink','Short de sport 23426 · Rose','Chòt espò 23426 · Woz','Pantalón deportivo 23426 · Rosa','运动短裤 23426 · 粉色','23426 · Pink Sports Shorts'),
('color','23426 Pink, Limited to One Purchase','Short de sport 23426 rose · limité à un achat','Chòt espò 23426 woz · yon sèl acha','Pantalón deportivo 23426 rosa · limitado a una compra','23426粉色运动短裤 · 限购一件','23426 · Pink Sports Shorts (one purchase only)'),
('color','23426 Purple','Short de sport 23426 · Violet','Chòt espò 23426 · Vyolèt','Pantalón deportivo 23426 · Morado','运动短裤 23426 · 紫色','23426 · Purple Sports Shorts'),
('color','240g Special White','Blanc offre spéciale 240g','Blan òf espesyal 240g','Blanco oferta especial 240g','240克特惠白',null),
('color','8811 Apricot','8811 Abricot','8811 Abriko','8811 Albaricoque','8811 杏色',null),
('color','8811 Black','8811 Noir','8811 Nwa','8811 Negro','8811 黑色',null),
('color','8811 White','8811 Blanc','8811 Blan','8811 Blanco','8811 白色',null),
('color','8815 Apricot','8815 Abricot','8815 Abriko','8815 Albaricoque','8815 杏色',null),
('color','8815 Black','8815 Noir','8815 Nwa','8815 Negro','8815 黑色',null),
('color','8815 White','8815 Blanc','8815 Blan','8815 Blanco','8815 白色',null),
('color','8816 Apricot','8816 Abricot','8816 Abriko','8816 Albaricoque','8816 杏色',null),
('color','8816 Black','8816 Noir','8816 Nwa','8816 Negro','8816 黑色',null),
('color','8816 White','8816 Blanc','8816 Blan','8816 Blanco','8816 白色',null),
('color','Apricot Gray','Gris abricot','Gri abriko','Gris albaricoque','杏灰色',null),
('color','Black + Black [Short Sleeves + Shorts]','Noir + Noir · Haut à manches courtes + short','Nwa + Nwa · Mayo manch kout + chòt','Negro + Negro · Camiseta de manga corta + pantalón corto','黑色 + 黑色 · 短袖上衣+短裤',null),
('color','Black + White [Short Sleeves + Shorts]','Noir + Blanc · Haut à manches courtes + short','Nwa + Blan · Mayo manch kout + chòt','Negro + Blanco · Camiseta de manga corta + pantalón corto','黑色 + 白色 · 短袖上衣+短裤',null),
('color','Black + Yellow [Short Sleeves + Shorts]','Noir + Jaune · Haut à manches courtes + short','Nwa + Jòn · Mayo manch kout + chòt','Negro + Amarillo · Camiseta de manga corta + pantalón corto','黑色 + 黄色 · 短袖上衣+短裤',null),
('color','Black Set','Ensemble Noir','Ansanm Nwa','Conjunto Negro','套装 黑色',null),
('color','Blue Gray','Gris bleuté','Gri ble','Gris azulado','蓝灰色',null),
('color','Blue Grid','Carreaux bleus','Kare ble','Cuadros azules','蓝格',null),
('color','Cloud Gray','Gris nuage','Gri nyaj','Gris nube','云灰',null),
('color','Coffee','Café','Kafe','Café','咖啡色',null),
('color','Dark Brown','Marron foncé','Mawon fonse','Marrón oscuro','深棕',null),
('color','Deep Purple','Violet foncé','Vyolèt fonse','Morado oscuro','深紫',null),
('color','Deeply Nostalgic','Délavé vintage foncé','Djin lave vintage fonse','Lavado vintage oscuro','深怀旧色','Dark Vintage Wash'),
('color','Distant Blue','Bleu lointain','Ble lwen','Azul lejano','远山蓝',null),
('color','Dk771 Apricot Color','DK771 · Short · Abricot','DK771 · Chòt · Abriko','DK771 · Pantalón corto · Albaricoque','DK771 · 短裤 · 杏色','DK771 · Apricot Shorts'),
('color','Dk771 Black','DK771 · Short · Noir','DK771 · Chòt · Nwa','DK771 · Pantalón corto · Negro','DK771 · 短裤 · 黑色','DK771 · Black Shorts'),
('color','Fog Blue','Bleu brume','Ble bwouya','Azul niebla','雾蓝',null),
('color','Fruit Green','Vert fruit','Vèt fwi','Verde fruta','果绿',null),
('color','Gemstone Powder','Rose gemme','Woz pyè presye','Rosa gema','宝石粉','Gemstone Pink'),
('color','Gradient Black','Dégradé noir','Degraden nwa','Degradado negro','黑色渐变',null),
('color','Gradient Blue','Dégradé bleu','Degraden ble','Degradado azul','蓝色渐变',null),
('color','Gradient Gray','Dégradé gris','Degraden gri','Degradado gris','灰色渐变',null),
('color','Gray Set','Ensemble Gris','Ansanm Gri','Conjunto Gris','套装 灰色',null),
('color','Green','Vert','Vèt','Verde','绿色',null),
('color','Hemp Gray','Gris chiné','Gri melanje','Gris jaspeado','麻灰',null),
('color','Iron Gray','Gris fer','Gri fè','Gris hierro','铁灰',null),
('color','Light Apricot','Abricot clair','Abriko klè','Albaricoque claro','浅杏色',null),
('color','Light Blue','Bleu clair','Ble klè','Azul claro','浅蓝',null),
('color','Light Gray','Gris clair','Gri klè','Gris claro','浅灰',null),
('color','Light Military Green','Vert militaire clair','Vèt militè klè','Verde militar claro','浅军绿',null),
('color','Light Purple','Violet clair','Vyolèt klè','Morado claro','浅紫',null),
('color','Lime Yellow','Jaune citron vert','Jòn sitwon vèt','Amarillo lima','青柠黄',null),
('color','Lotus Root Pink','Rose lotus','Woz rasin lotis','Rosa loto','藕粉',null),
('color','Moonlight Blue','Bleu clair de lune','Ble limyè lalin','Azul luz de luna','月光蓝',null),
('color','Navy Blue','Bleu marine','Ble marin','Azul marino','藏青',null),
('color','Orange','Orange','Oranj','Naranja','橙色',null),
('color','Pink','Rose','Woz','Rosa','粉色',null),
('color','Pl701 Apricot','PL701 · Polo · Abricot','PL701 · Polo · Abriko','PL701 · Polo · Albaricoque','PL701 · Polo衫 · 杏色','PL701 · Apricot Polo'),
('color','Pl701 Black','PL701 · Polo · Noir','PL701 · Polo · Nwa','PL701 · Polo · Negro','PL701 · Polo衫 · 黑色','PL701 · Black Polo'),
('color','Polar Black','Noir polaire','Nwa polè','Negro polar','极地黑',null),
('color','Purple','Violet','Vyolèt','Morado','紫色',null),
('color','Red Grid','Carreaux rouges','Kare wouj','Cuadros rojos','红格',null),
('color','Rose Red','Rouge rosé','Wouj woz','Rojo rosado','玫红',null),
('color','Sky Blue','Bleu ciel','Ble syèl','Azul cielo','天蓝',null),
('color','Space Gray','Gris espace','Gri espas','Gris espacial','太空灰',null),
('color','Starfall Purple','Violet étoile','Vyolèt zetwal','Morado estrella','星落紫',null),
('color','Tie Dye Cloud Gray','Tie-dye gris nuage','Tie-dye gri nyaj','Tie-dye gris nube','扎染云灰',null),
('color','Tie Dye Dune Brown','Tie-dye marron dune','Tie-dye mawon sab','Tie-dye marrón duna','扎染沙丘棕',null),
('color','Tie Dye Matte Black','Tie-dye noir mat','Tie-dye nwa mat','Tie-dye negro mate','扎染哑光黑',null),
('color','Titanium Gray','Gris titane','Gri titàn','Gris titanio','钛灰',null),
('color','Twilight Black','Noir crépuscule','Nwa lè solèy kouche','Negro crepúsculo','暮光黑',null),
('color','Tz7771 Apricot Color','TZ7771 · Ensemble · Abricot','TZ7771 · Ansanm · Abriko','TZ7771 · Conjunto · Albaricoque','TZ7771 · 套装 · 杏色','TZ7771 · Apricot Matching Set'),
('color','Tz7771 Black','TZ7771 · Ensemble · Noir','TZ7771 · Ansanm · Nwa','TZ7771 · Conjunto · Negro','TZ7771 · 套装 · 黑色','TZ7771 · Black Matching Set'),
('color','Vintage Blue','Bleu vintage','Ble vintage','Azul vintage','复古蓝',null),
('color','White + Black [Short Sleeves + Shorts]','Blanc + Noir · Haut à manches courtes + short','Blan + Nwa · Mayo manch kout + chòt','Blanco + Negro · Camiseta de manga corta + pantalón corto','白色 + 黑色 · 短袖上衣+短裤',null),
('color','White + White [Short Sleeves + Shorts]','Blanc + Blanc · Haut à manches courtes + short','Blan + Blan · Mayo manch kout + chòt','Blanco + Blanco · Camiseta de manga corta + pantalón corto','白色 + 白色 · 短袖上衣+短裤',null),
('color','White + Yellow [Short Sleeves + Shorts]','Blanc + Jaune · Haut à manches courtes + short','Blan + Jòn · Mayo manch kout + chòt','Blanco + Amarillo · Camiseta de manga corta + pantalón corto','白色 + 黄色 · 短袖上衣+短裤',null),
('color','White Flower Ash','Gris chiné blanc','Gri melanje blan','Gris jaspeado blanco','白花灰',null),
('color','White Red','Blanc et rouge','Blan ak wouj','Blanco y rojo','白红',null),
('color','White Suit Set','Ensemble Blanc','Ansanm Blan','Conjunto Blanco','套装 白色',null),
('color','Wilderness Purple','Violet sauvage','Vyolèt sovaj','Morado silvestre','旷野紫',null),
('color','Yellow','Jaune','Jòn','Amarillo','黄色',null),
('color','Yellow + Black [Short Sleeves + Shorts]','Jaune + Noir · Haut à manches courtes + short','Jòn + Nwa · Mayo manch kout + chòt','Amarillo + Negro · Camiseta de manga corta + pantalón corto','黄色 + 黑色 · 短袖上衣+短裤',null),
('color','Yellow + White [Short Sleeves + Shorts]','Jaune + Blanc · Haut à manches courtes + short','Jòn + Blan · Mayo manch kout + chòt','Amarillo + Blanco · Camiseta de manga corta + pantalón corto','黄色 + 白色 · 短袖上衣+短裤',null),
('color','Yellow + Yellow [Short Sleeves + Shorts]','Jaune + Jaune · Haut à manches courtes + short','Jòn + Jòn · Mayo manch kout + chòt','Amarillo + Amarillo · Camiseta de manga corta + pantalón corto','黄色 + 黄色 · 短袖上衣+短裤',null),
('color','Yellow Grid','Carreaux jaunes','Kare jòn','Cuadros amarillos','黄格',null),
('color','冰蓝','Bleu glacier','Ble glas','Azul hielo','冰蓝','Ice Blue'),
('color','白色','Blanc','Blan','Blanco','白色','White'),
('color','藕粉','Rose lotus','Woz rasin lotis','Rosa loto','藕粉','Lotus Root Pink')
on conflict(dimension,source_value) do nothing;
create or replace function wantiss_import_private.general_option_display(p_values jsonb,p_locale text) returns jsonb
language sql stable set search_path='' as $f$
 select case when p_values is null then null else coalesce((
  select jsonb_object_agg(e.key,coalesce(case p_locale when 'fr' then l.name_fr when 'ht' then l.name_ht when 'es' then l.name_es when 'zh-Hans' then l.name_zh_hans else l.name_en end,e.value))
  from jsonb_each_text(case when jsonb_typeof(p_values)='object' then p_values else '{}'::jsonb end) e
  left join wantiss_import_private.general_option_localizations l on l.dimension=e.key and l.source_value=e.value
 ),'{}'::jsonb) end
$f$;
revoke all on function wantiss_import_private.general_option_display(jsonb,text) from public,anon,authenticated,service_role;
do $check$
begin
 if wantiss_import_private.general_option_display('{"color":"冰蓝","size":"XXL"}','en') is distinct from '{"color":"Ice Blue","size":"XXL"}'::jsonb then raise exception 'GENERAL_OPTION_EN_DISPLAY_REGRESSION'; end if;
 if wantiss_import_private.general_option_display('{"color":"冰蓝","size":"XXL"}','ht') is distinct from '{"color":"Ble glas","size":"XXL"}'::jsonb then raise exception 'GENERAL_OPTION_HT_DISPLAY_REGRESSION'; end if;
 if wantiss_import_private.general_option_display('{"color":"Unmapped example","size":"XXL"}','fr') is distinct from '{"color":"Unmapped example","size":"XXL"}'::jsonb then raise exception 'GENERAL_OPTION_FALLBACK_REGRESSION'; end if;
end $check$;
