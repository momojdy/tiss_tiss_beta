update wantiss_import_private.general_legacy_bag_sku_localizations
set name_fr=replace(name_fr,'Taille du sac','Taille du colis'),
name_ht=replace(name_ht,'Gwosè sak la','Gwosè pakè a'),
name_es=replace(name_es,'Tamaño del bolso','Tamaño del paquete'),
name_zh_hans=replace(name_zh_hans,'包尺寸','包装尺寸')
where source_value like '%;Package Size:%';