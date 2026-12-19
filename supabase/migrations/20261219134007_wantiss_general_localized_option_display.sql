-- Context-specific General shopping option display labels. Canonical SKU metadata is never changed.
create table wantiss_import_private.general_option_localizations(
 dimension text not null check(dimension in ('color','design','size')),
 source_value text not null,
 name_fr text not null, name_ht text not null, name_es text not null, name_zh_hans text not null,
 primary key(dimension,source_value)
);
alter table wantiss_import_private.general_option_localizations enable row level security;
revoke all on wantiss_import_private.general_option_localizations from public,anon,authenticated,service_role;
insert into wantiss_import_private.general_option_localizations(dimension,source_value,name_fr,name_ht,name_es,name_zh_hans) values
('color','All Black','Tout noir','Tout nwa','Todo negro','全黑'),
('color','Apricot','Abricot','Abiko','Albaricoque','杏色'),
('color','Apricot (Upgraded Version)','Abricot (Version améliorée)','Abiko (Vèsyon amelyore)','Albaricoque (Versión mejorada)','杏色 (升级版)'),
('color','Army Green','Vert armée','Vèt lame','Verde militar','军绿色'),
('color','Army Green (Men''s Fleece-Lined Upgraded Version)','Vert armée (Version homme améliorée, doublée polaire)','Vèt lame (Vèsyon gason amelyore, doublaj polè)','Verde militar (Versión mejorada para hombre con forro polar)','军绿色 (男款加绒升级版)'),
('color','Army Green (Plus Velvet)','Vert armée (Doublure chaude en velours)','Vèt lame (Doublaj velou cho)','Verde militar (Forro de terciopelo)','军绿色 (加绒)'),
('color','Army Green (Upgraded Version for Men)','Vert armée (Version homme améliorée)','Vèt lame (Vèsyon gason amelyore)','Verde militar (Versión mejorada para hombre)','军绿色 (男款升级版)'),
('color','Beige','Beige','Bèj','Beige','米色'),
('color','Beige (Fleece-Lined)','Beige (Doublé polaire)','Bèj (Doublaj polè)','Beige (Forro polar)','米色 (加绒)'),
('color','Beige (Increased Inside) [Upgraded Model]','Beige (Semelle rehaussante intérieure) (Modèle amélioré)','Bèj (Semèl anndan ki bay wotè) (Modèl amelyore)','Beige (Alza interior) (Modelo mejorado)','米色 (内增高) (升级款)'),
('color','Beige (Inner Heightening)','Beige (Semelle rehaussante intérieure)','Bèj (Semèl anndan ki bay wotè)','Beige (Alza interior)','米色 (内增高)'),
('color','Beige (Leather)','Beige (Cuir)','Bèj (Kwi)','Beige (Cuero)','米色 (皮革)'),
('color','Beige (Mesh)','Beige (Maille)','Bèj (Twèl may)','Beige (Malla)','米色 (网面)'),
('color','Beige (Mesh) [Upgraded Model]','Beige (Maille) (Modèle amélioré)','Bèj (Twèl may) (Modèl amelyore)','Beige (Malla) (Modelo mejorado)','米色 (网面) (升级款)'),
('color','Beige (Upgraded Model)','Beige (Modèle amélioré)','Bèj (Modèl amelyore)','Beige (Modelo mejorado)','米色 (升级款)'),
('color','Beige (Upgraded Model) [Too Small, Take One Size Larger]','Beige (Modèle amélioré) (Taille petit, prendre une pointure au-dessus)','Bèj (Modèl amelyore) (Li piti, chwazi yon pointi pi gwo)','Beige (Modelo mejorado) (Talla pequeño, elige una talla más)','米色 (升级款) (偏小，建议大一码)'),
('color','Beige (Upgraded Version)','Beige (Version améliorée)','Bèj (Vèsyon amelyore)','Beige (Versión mejorada)','米色 (升级版)'),
('color','Beige (Women''s Model) [Upgraded Model] One Size Smaller','Beige (Modèle femme) (Modèle amélioré) (Une pointure en dessous)','Bèj (Modèl pou fanm) (Modèl amelyore) (Yon pointi pi piti)','Beige (Modelo para mujer) (Modelo mejorado) (Una talla menos)','米色 (女款) (升级款) (小一码)'),
('color','Beige (Women''s Model) Runs One Size Smaller','Beige (Modèle femme) (Taille une pointure en dessous)','Bèj (Modèl pou fanm) (Li yon pointi pi piti)','Beige (Modelo para mujer) (Calza una talla menos)','米色 (女款) (偏小一码)'),
('color','Beige [Flagship Model]','Beige (Modèle phare)','Bèj (Modèl prensipal)','Beige (Modelo insignia)','米色 (旗舰款)'),
('color','Beige [Too Small, Take One Size Larger]','Beige (Taille petit, prendre une pointure au-dessus)','Bèj (Li piti, chwazi yon pointi pi gwo)','Beige (Talla pequeño, elige una talla más)','米色 (偏小，建议大一码)'),
('color','Beige [Upgraded Model]','Beige (Modèle amélioré)','Bèj (Modèl amelyore)','Beige (Modelo mejorado)','米色 (升级款)'),
('color','Black','Noir','Nwa','Negro','黑色'),
('color','Black — Upgraded','Noir (Amélioré)','Nwa (Amelyore)','Negro (Mejorado)','黑色 (升级)'),
('color','Black (Fleece Lined)','Noir (Doublé polaire)','Nwa (Doublaj polè)','Negro (Forro polar)','黑色 (加绒)'),
('color','Black (Fleece-Lined Hidden Heel)','Noir (Doublure polaire, talon compensé invisible)','Nwa (Doublaj polè, talon kache)','Negro (Forro polar, alza oculta)','黑色 (加绒内增高)'),
('color','Black (Fleece-Lined Hidden Heel) [Upgraded Version]','Noir (Doublure polaire, talon compensé invisible) (Version améliorée)','Nwa (Doublaj polè, talon kache) (Vèsyon amelyore)','Negro (Forro polar, alza oculta) (Versión mejorada)','黑色 (加绒内增高) (升级版)'),
('color','Black (Hidden Heel)','Noir (Talon compensé invisible)','Nwa (Talon kache)','Negro (Alza oculta)','黑色 (内增高)'),
('color','Black (Hidden Heel)[Upgraded Model]','Noir (Talon compensé invisible) (Modèle amélioré)','Nwa (Talon kache) (Modèl amelyore)','Negro (Alza oculta) (Modelo mejorado)','黑色 (内增高) (升级款)'),
('color','Black (Inner Height Increase) [Upgraded Model]','Noir (Semelle rehaussante intérieure) (Modèle amélioré)','Nwa (Semèl anndan ki bay wotè) (Modèl amelyore)','Negro (Alza interior) (Modelo mejorado)','黑色 (内增高) (升级款)'),
('color','Black (Inner Heightening) [Upgraded Model]','Noir (Semelle rehaussante intérieure) (Modèle amélioré)','Nwa (Semèl anndan ki bay wotè) (Modèl amelyore)','Negro (Alza interior) (Modelo mejorado)','黑色 (内增高) (升级款)'),
('color','Black (Leather)','Noir (Cuir)','Nwa (Kwi)','Negro (Cuero)','黑色 (皮革)'),
('color','Black (Leather) [Upgraded Model]','Noir (Cuir) (Modèle amélioré)','Nwa (Kwi) (Modèl amelyore)','Negro (Cuero) (Modelo mejorado)','黑色 (皮革) (升级款)'),
('color','Black (Men''s Fleece-Lined Upgraded Version)','Noir (Version homme améliorée, doublée polaire)','Nwa (Vèsyon gason amelyore, doublaj polè)','Negro (Versión mejorada para hombre con forro polar)','黑色 (男款加绒升级版)'),
('color','Black (Men''s Upgraded Version)','Noir (Version homme améliorée)','Nwa (Vèsyon gason amelyore)','Negro (Versión mejorada para hombre)','黑色 (男款升级版)'),
('color','Black (Mesh)','Noir (Maille)','Nwa (Twèl may)','Negro (Malla)','黑色 (网面)'),
('color','Black (Mesh) [Upgraded Model]','Noir (Maille) (Modèle amélioré)','Nwa (Twèl may) (Modèl amelyore)','Negro (Malla) (Modelo mejorado)','黑色 (网面) (升级款)'),
('color','Black (Upgraded Model)','Noir (Modèle amélioré)','Nwa (Modèl amelyore)','Negro (Modelo mejorado)','黑色 (升级款)'),
('color','Black (Upgraded Version)','Noir (Version améliorée)','Nwa (Vèsyon amelyore)','Negro (Versión mejorada)','黑色 (升级版)'),
('color','Black (Women''s Model)','Noir (Modèle femme)','Nwa (Modèl pou fanm)','Negro (Modelo para mujer)','黑色 (女款)'),
('color','Black (Women''s Upgraded Version)','Noir (Version femme améliorée)','Nwa (Vèsyon fanm amelyore)','Negro (Versión mejorada para mujer)','黑色 (女款升级版)'),
('color','Black & White (Upgraded Version)','Noir et blanc (Version améliorée)','Nwa ak blan (Vèsyon amelyore)','Negro y blanco (Versión mejorada)','黑白色 (升级版)'),
('color','Black and White','Noir et blanc','Nwa ak blan','Negro y blanco','黑白色'),
('color','Black and White (Upgraded Version)','Noir et blanc (Version améliorée)','Nwa ak blan (Vèsyon amelyore)','Negro y blanco (Versión mejorada)','黑白色 (升级版)'),
('color','Black/White','Noir/blanc','Nwa/blan','Negro/blanco','黑/白'),
('color','Black/White — Upgraded','Noir/blanc (Amélioré)','Nwa/blan (Amelyore)','Negro/blanco (Mejorado)','黑/白 (升级)'),
('color','Blue','Bleu','Ble','Azul','蓝色'),
('color','Blue (Fleece Lined)','Bleu (Doublé polaire)','Ble (Doublaj polè)','Azul (Forro polar)','蓝色 (加绒)'),
('color','Blue (Hidden Heel)','Bleu (Talon compensé invisible)','Ble (Talon kache)','Azul (Alza oculta)','蓝色 (内增高)'),
('color','Blue (Hidden Heel)[Upgraded Model]','Bleu (Talon compensé invisible) (Modèle amélioré)','Ble (Talon kache) (Modèl amelyore)','Azul (Alza oculta) (Modelo mejorado)','蓝色 (内增高) (升级款)'),
('color','Blue (Inner Heightening) [Upgraded Model]','Bleu (Semelle rehaussante intérieure) (Modèle amélioré)','Ble (Semèl anndan ki bay wotè) (Modèl amelyore)','Azul (Alza interior) (Modelo mejorado)','蓝色 (内增高) (升级款)'),
('color','Blue (Leather)','Bleu (Cuir)','Ble (Kwi)','Azul (Cuero)','蓝色 (皮革)'),
('color','Blue (Leather) [Upgraded Model]','Bleu (Cuir) (Modèle amélioré)','Ble (Kwi) (Modèl amelyore)','Azul (Cuero) (Modelo mejorado)','蓝色 (皮革) (升级款)'),
('color','Blue (Mesh)','Bleu (Maille)','Ble (Twèl may)','Azul (Malla)','蓝色 (网面)'),
('color','Blue (Mesh) [Upgraded Model]','Bleu (Maille) (Modèle amélioré)','Ble (Twèl may) (Modèl amelyore)','Azul (Malla) (Modelo mejorado)','蓝色 (网面) (升级款)'),
('color','Blue (Plus Velvet) [Upgraded Model]','Bleu (Doublure chaude en velours) (Modèle amélioré)','Ble (Doublaj velou cho) (Modèl amelyore)','Azul (Forro de terciopelo) (Modelo mejorado)','蓝色 (加绒) (升级款)'),
('color','Blue (Upgraded Model)','Bleu (Modèle amélioré)','Ble (Modèl amelyore)','Azul (Modelo mejorado)','蓝色 (升级款)'),
('color','Blue and Yellow','Bleu et jaune','Ble ak jòn','Azul y amarillo','蓝黄色'),
('color','Blue and Yellow (Increased Internally) [Upgraded Model]','Bleu et jaune (Semelle rehaussante intérieure) (Modèle amélioré)','Ble ak jòn (Semèl anndan ki bay wotè) (Modèl amelyore)','Azul y amarillo (Alza interior) (Modelo mejorado)','蓝黄色 (内增高) (升级款)'),
('color','Blue and Yellow (Upgraded Model)','Bleu et jaune (Modèle amélioré)','Ble ak jòn (Modèl amelyore)','Azul y amarillo (Modelo mejorado)','蓝黄色 (升级款)'),
('color','Blue Yellow','Bleu et jaune','Ble ak jòn','Azul y amarillo','蓝黄色'),
('color','Blue-Yellow (Hidden Heel)','Bleu et jaune (Talon compensé invisible)','Ble ak jòn (Talon kache)','Azul y amarillo (Alza oculta)','蓝黄色 (内增高)'),
('color','Brown','Marron','Mawon','Marrón','棕色'),
('color','Brown (Fleece-Lined Hidden Heel)','Marron (Doublure polaire, talon compensé invisible)','Mawon (Doublaj polè, talon kache)','Marrón (Forro polar, alza oculta)','棕色 (加绒内增高)'),
('color','Brown (Inner Heightening)','Marron (Semelle rehaussante intérieure)','Mawon (Semèl anndan ki bay wotè)','Marrón (Alza interior)','棕色 (内增高)'),
('color','Brown (Inner Heightening) [Upgraded Model]','Marron (Semelle rehaussante intérieure) (Modèle amélioré)','Mawon (Semèl anndan ki bay wotè) (Modèl amelyore)','Marrón (Alza interior) (Modelo mejorado)','棕色 (内增高) (升级款)'),
('color','Brown (Leather)','Marron (Cuir)','Mawon (Kwi)','Marrón (Cuero)','棕色 (皮革)'),
('color','Brown (Mesh)','Marron (Maille)','Mawon (Twèl may)','Marrón (Malla)','棕色 (网面)'),
('color','Brown (Upgraded Version)','Marron (Version améliorée)','Mawon (Vèsyon amelyore)','Marrón (Versión mejorada)','棕色 (升级版)'),
('color','Brown (Velvet Interior Increases Height) [Upgraded Model]','Marron (Intérieur en velours, semelle rehaussante) (Modèle amélioré)','Mawon (Anndan velou, semèl ki bay wotè) (Modèl amelyore)','Marrón (Interior de terciopelo con alza) (Modelo mejorado)','棕色 (加绒内增高) (升级款)'),
('color','Camel','Camel','Mawon chamo','Camel','驼色'),
('color','Camel (Increased Height) [Upgraded Model]','Camel (Hauteur accrue) (Modèle amélioré)','Mawon chamo (Wotè ogmante) (Modèl amelyore)','Camel (Altura aumentada) (Modelo mejorado)','驼色 (增高) (升级款)'),
('color','Camel (Inner Heightening)','Camel (Semelle rehaussante intérieure)','Mawon chamo (Semèl anndan ki bay wotè)','Camel (Alza interior)','驼色 (内增高)'),
('color','Camel (Upgraded Model)','Camel (Modèle amélioré)','Mawon chamo (Modèl amelyore)','Camel (Modelo mejorado)','驼色 (升级款)'),
('color','Camel (Upgraded Version)','Camel (Version améliorée)','Mawon chamo (Vèsyon amelyore)','Camel (Versión mejorada)','驼色 (升级版)'),
('color','Camel (Women''s Model) [Upgraded Model] One Size Smaller','Camel (Modèle femme) (Modèle amélioré) (Une pointure en dessous)','Mawon chamo (Modèl pou fanm) (Modèl amelyore) (Yon pointi pi piti)','Camel (Modelo para mujer) (Modelo mejorado) (Una talla menos)','驼色 (女款) (升级款) (小一码)'),
('color','Camel (Women''s Model) Runs One Size Smaller','Camel (Modèle femme) (Taille une pointure en dessous)','Mawon chamo (Modèl pou fanm) (Li yon pointi pi piti)','Camel (Modelo para mujer) (Calza una talla menos)','驼色 (女款) (偏小一码)'),
('color','Camel Color','Couleur camel','Koulè mawon chamo','Color camel','驼色'),
('color','Dark Blue','Bleu foncé','Ble fonse','Azul oscuro','深蓝色'),
('color','Dark Blue (Upgraded Model)','Bleu foncé (Modèle amélioré)','Ble fonse (Modèl amelyore)','Azul oscuro (Modelo mejorado)','深蓝色 (升级款)'),
('color','Dark Gray','Gris foncé','Gri fonse','Gris oscuro','深灰色'),
('color','Dark Gray (Mesh)','Gris foncé (Maille)','Gri fonse (Twèl may)','Gris oscuro (Malla)','深灰色 (网面)'),
('color','Dark Gray (Upgraded Version)','Gris foncé (Version améliorée)','Gri fonse (Vèsyon amelyore)','Gris oscuro (Versión mejorada)','深灰色 (升级版)'),
('color','Explore Black (Fleece Lined)','Noir Explore (Doublé polaire)','Nwa Explore (Doublaj polè)','Negro Explore (Forro polar)','探索黑 (加绒)'),
('color','Explore Black (Increased Inside)','Noir Explore (Semelle rehaussante intérieure)','Nwa Explore (Semèl anndan ki bay wotè)','Negro Explore (Alza interior)','探索黑 (内增高)'),
('color','Explore Black (Inner Heightening) [Upgraded Model]','Noir Explore (Semelle rehaussante intérieure) (Modèle amélioré)','Nwa Explore (Semèl anndan ki bay wotè) (Modèl amelyore)','Negro Explore (Alza interior) (Modelo mejorado)','探索黑 (内增高) (升级款)'),
('color','Explore Black (Plus Velvet) [Upgraded Model]','Noir Explore (Doublure chaude en velours) (Modèle amélioré)','Nwa Explore (Doublaj velou cho) (Modèl amelyore)','Negro Explore (Forro de terciopelo) (Modelo mejorado)','探索黑 (加绒) (升级款)'),
('color','Goose Yellow (Increased Internally)','Jaune oison (Semelle rehaussante intérieure)','Jòn pal (Semèl anndan ki bay wotè)','Amarillo ganso (Alza interior)','鹅黄色 (内增高)'),
('color','Goose Yellow (Increased Internally) [Upgraded Model]','Jaune oison (Semelle rehaussante intérieure) (Modèle amélioré)','Jòn pal (Semèl anndan ki bay wotè) (Modèl amelyore)','Amarillo ganso (Alza interior) (Modelo mejorado)','鹅黄色 (内增高) (升级款)'),
('color','Goose Yellow (Plus Velvet Inner Heightening)','Jaune oison (Doublure chaude et semelle rehaussante intérieure)','Jòn pal (Doublaj cho ak semèl anndan ki bay wotè)','Amarillo ganso (Forro cálido y alza interior)','鹅黄色 (加绒内增高)'),
('color','Goose Yellow (Plus Velvet Inner Heightening) [Upgraded Model]','Jaune oison (Doublure chaude et semelle rehaussante intérieure) (Modèle amélioré)','Jòn pal (Doublaj cho ak semèl anndan ki bay wotè) (Modèl amelyore)','Amarillo ganso (Forro cálido y alza interior) (Modelo mejorado)','鹅黄色 (加绒内增高) (升级款)'),
('color','Gray','Gris','Gri','Gris','灰色'),
('color','Gray (Fleece-Lined Hidden Heel)','Gris (Doublure polaire, talon compensé invisible)','Gri (Doublaj polè, talon kache)','Gris (Forro polar, alza oculta)','灰色 (加绒内增高)'),
('color','Gray (Fleece-Lined Hidden Heel) [Upgraded Version]','Gris (Doublure polaire, talon compensé invisible) (Version améliorée)','Gri (Doublaj polè, talon kache) (Vèsyon amelyore)','Gris (Forro polar, alza oculta) (Versión mejorada)','灰色 (加绒内增高) (升级版)'),
('color','Gray (Hidden Heel)','Gris (Talon compensé invisible)','Gri (Talon kache)','Gris (Alza oculta)','灰色 (内增高)'),
('color','Gray (Increased Inside) [Upgraded Model]','Gris (Semelle rehaussante intérieure) (Modèle amélioré)','Gri (Semèl anndan ki bay wotè) (Modèl amelyore)','Gris (Alza interior) (Modelo mejorado)','灰色 (内增高) (升级款)'),
('color','Gray (Inner Height Increase) [Upgraded Model]','Gris (Semelle rehaussante intérieure) (Modèle amélioré)','Gri (Semèl anndan ki bay wotè) (Modèl amelyore)','Gris (Alza interior) (Modelo mejorado)','灰色 (内增高) (升级款)'),
('color','Gray (Inner Heightening)','Gris (Semelle rehaussante intérieure)','Gri (Semèl anndan ki bay wotè)','Gris (Alza interior)','灰色 (内增高)'),
('color','Gray (Leather)','Gris (Cuir)','Gri (Kwi)','Gris (Cuero)','灰色 (皮革)'),
('color','Gray (Mesh)','Gris (Maille)','Gri (Twèl may)','Gris (Malla)','灰色 (网面)'),
('color','Gray (Mesh) [Upgraded Model]','Gris (Maille) (Modèle amélioré)','Gri (Twèl may) (Modèl amelyore)','Gris (Malla) (Modelo mejorado)','灰色 (网面) (升级款)'),
('color','Gray (Upgraded Model)','Gris (Modèle amélioré)','Gri (Modèl amelyore)','Gris (Modelo mejorado)','灰色 (升级款)'),
('color','Gray Blue (Increased Inside) [Upgraded Model]','Gris bleuté (Semelle rehaussante intérieure) (Modèle amélioré)','Gri ble (Semèl anndan ki bay wotè) (Modèl amelyore)','Gris azulado (Alza interior) (Modelo mejorado)','灰蓝色 (内增高) (升级款)'),
('color','Gray Blue (Increased Internally)','Gris bleuté (Semelle rehaussante intérieure)','Gri ble (Semèl anndan ki bay wotè)','Gris azulado (Alza interior)','灰蓝色 (内增高)'),
('color','Gray Silver (Increased Inside) [Upgraded Model]','Gris argenté (Semelle rehaussante intérieure) (Modèle amélioré)','Gri ajan (Semèl anndan ki bay wotè) (Modèl amelyore)','Gris plateado (Alza interior) (Modelo mejorado)','银灰色 (内增高) (升级款)'),
('color','Gray Silver (Increased Internally)','Gris argenté (Semelle rehaussante intérieure)','Gri ajan (Semèl anndan ki bay wotè)','Gris plateado (Alza interior)','银灰色 (内增高)'),
('color','Khaki','Kaki','Kaki','Caqui','卡其色'),
('color','Khaki (Upgraded Model) [Too Small, Take One Size Larger]','Kaki (Modèle amélioré) (Taille petit, prendre une pointure au-dessus)','Kaki (Modèl amelyore) (Li piti, chwazi yon pointi pi gwo)','Caqui (Modelo mejorado) (Talla pequeño, elige una talla más)','卡其色 (升级款) (偏小，建议大一码)'),
('color','Khaki (Upgraded Version)','Kaki (Version améliorée)','Kaki (Vèsyon amelyore)','Caqui (Versión mejorada)','卡其色 (升级版)'),
('color','Khaki [Runs Small, Order One Size up]','Kaki (Taille petit, prendre une pointure au-dessus)','Kaki (Li piti, chwazi yon pointi pi gwo)','Caqui (Talla pequeño, pide una talla más)','卡其色 (偏小，建议大一码)'),
('color','Khaki Brown (Hidden Heel)','Marron kaki (Talon compensé invisible)','Mawon kaki (Talon kache)','Marrón caqui (Alza oculta)','卡其棕 (内增高)'),
('color','Khaki Brown (Hidden Heel) [Upgraded Version]','Marron kaki (Talon compensé invisible) (Version améliorée)','Mawon kaki (Talon kache) (Vèsyon amelyore)','Marrón caqui (Alza oculta) (Versión mejorada)','卡其棕 (内增高) (升级版)'),
('color','Mi Hong (Hidden Heel) [Upgraded Version]','Mi Hong (Talon compensé invisible) (Version améliorée)','Mi Hong (Talon kache) (Vèsyon amelyore)','Mi Hong (Alza oculta) (Versión mejorada)','Mi Hong (内增高) (升级版)'),
('color','Mi Hong (Increased Internally)','Mi Hong (Semelle rehaussante intérieure)','Mi Hong (Semèl anndan ki bay wotè)','Mi Hong (Alza interior)','Mi Hong (内增高)'),
('color','Mi Qing','Mi Qing','Mi Qing','Mi Qing','Mi Qing'),
('color','Mi Red [Flagship Model]','Rouge Mi (Modèle phare)','Wouj Mi (Modèl prensipal)','Rojo Mi (Modelo insignia)','Mi 红 (旗舰款)'),
('color','Mi Red [Upgraded Model]','Rouge Mi (Modèle amélioré)','Wouj Mi (Modèl amelyore)','Rojo Mi (Modelo mejorado)','Mi 红 (升级款)'),
('color','Mian Blue (Plus Velvet)','Bleu Mian (Doublure chaude en velours)','Ble Mian (Doublaj velou cho)','Azul Mian (Forro de terciopelo)','Mian 蓝 (加绒)'),
('color','Mianlan','Mianlan','Mianlan','Mianlan','Mianlan'),
('color','Mianlan[Fleece-Lined]','Mianlan (Doublé polaire)','Mianlan (Doublaj polè)','Mianlan (Forro polar)','Mianlan (加绒)'),
('color','Mihei','Mihei','Mihei','Mihei','Mihei'),
('color','Mihei (Upgraded Model)','Mihei (Modèle amélioré)','Mihei (Modèl amelyore)','Mihei (Modelo mejorado)','Mihei (升级款)'),
('color','Mihei [Flagship Model]','Mihei (Modèle phare)','Mihei (Modèl prensipal)','Mihei (Modelo insignia)','Mihei (旗舰款)'),
('color','Mihei [Upgraded Model]','Mihei (Modèle amélioré)','Mihei (Modèl amelyore)','Mihei (Modelo mejorado)','Mihei (升级款)'),
('color','Milan (Increased Internally)','Milan (Semelle rehaussante intérieure)','Milan (Semèl anndan ki bay wotè)','Milan (Alza interior)','Milan (内增高)'),
('color','Milan (Increased Internally) [Upgraded Model]','Milan (Semelle rehaussante intérieure) (Modèle amélioré)','Milan (Semèl anndan ki bay wotè) (Modèl amelyore)','Milan (Alza interior) (Modelo mejorado)','Milan (内增高) (升级款)'),
('color','Military Green (Women''s Style)','Vert militaire (Modèle femme)','Vèt militè (Modèl pou fanm)','Verde militar (Modelo para mujer)','军绿色 (女款)'),
('color','Military Green (Women''s Upgraded Version)','Vert militaire (Version femme améliorée)','Vèt militè (Vèsyon fanm amelyore)','Verde militar (Versión mejorada para mujer)','军绿色 (女款升级版)'),
('color','Off-White','Blanc cassé','Blan kase','Blanco roto','米白色'),
('color','Off-White (Increased Height) [Upgraded Model]','Blanc cassé (Hauteur accrue) (Modèle amélioré)','Blan kase (Wotè ogmante) (Modèl amelyore)','Blanco roto (Altura aumentada) (Modelo mejorado)','米白色 (增高) (升级款)'),
('color','Off-White (Increased Internally)','Blanc cassé (Semelle rehaussante intérieure)','Blan kase (Semèl anndan ki bay wotè)','Blanco roto (Alza interior)','米白色 (内增高)'),
('color','Off-White (Upgraded Version)','Blanc cassé (Version améliorée)','Blan kase (Vèsyon amelyore)','Blanco roto (Versión mejorada)','米白色 (升级版)'),
('color','Red','Rouge','Wouj','Rojo','红色'),
('color','Red (Hidden Heel)','Rouge (Talon compensé invisible)','Wouj (Talon kache)','Rojo (Alza oculta)','红色 (内增高)'),
('color','Red (Hidden Heel)[Upgraded Model]','Rouge (Talon compensé invisible) (Modèle amélioré)','Wouj (Talon kache) (Modèl amelyore)','Rojo (Alza oculta) (Modelo mejorado)','红色 (内增高) (升级款)'),
('color','Red (Inner Height Increase) [Upgraded Model]','Rouge (Semelle rehaussante intérieure) (Modèle amélioré)','Wouj (Semèl anndan ki bay wotè) (Modèl amelyore)','Rojo (Alza interior) (Modelo mejorado)','红色 (内增高) (升级款)'),
('color','Red (Inner Heightening) [Upgraded Model]','Rouge (Semelle rehaussante intérieure) (Modèle amélioré)','Wouj (Semèl anndan ki bay wotè) (Modèl amelyore)','Rojo (Alza interior) (Modelo mejorado)','红色 (内增高) (升级款)'),
('color','Red (Upgraded Model)','Rouge (Modèle amélioré)','Wouj (Modèl amelyore)','Rojo (Modelo mejorado)','红色 (升级款)'),
('color','Rice Gray','Gris riz','Gri diri','Gris arroz','米灰色'),
('color','Rice Gray (Upgraded Model)','Gris riz (Modèle amélioré)','Gri diri (Modèl amelyore)','Gris arroz (Modelo mejorado)','米灰色 (升级款)'),
('color','Rice Wine Red','Rouge vin de riz','Wouj diven diri','Rojo vino de arroz','米酒红'),
('color','Rice Wine Red (Plus Velvet)','Rouge vin de riz (Doublure chaude en velours)','Wouj diven diri (Doublaj velou cho)','Rojo vino de arroz (Forro de terciopelo)','米酒红 (加绒)'),
('color','Rice Wine Red[Fleece-Lined]','Rouge vin de riz (Doublé polaire)','Wouj diven diri (Doublaj polè)','Rojo vino de arroz (Forro polar)','米酒红 (加绒)'),
('color','Silver','Argenté','Ajan','Plateado','银色'),
('color','Silver (Hidden Heel)','Argenté (Talon compensé invisible)','Ajan (Talon kache)','Plateado (Alza oculta)','银色 (内增高)'),
('color','Silver (Inner Heightening) [Upgraded Model]','Argenté (Semelle rehaussante intérieure) (Modèle amélioré)','Ajan (Semèl anndan ki bay wotè) (Modèl amelyore)','Plateado (Alza interior) (Modelo mejorado)','银色 (内增高) (升级款)'),
('color','Silver (Upgraded Model)','Argenté (Modèle amélioré)','Ajan (Modèl amelyore)','Plateado (Modelo mejorado)','银色 (升级款)'),
('color','Silver and Black (Increased Height) [Upgraded Model]','Argenté et noir (Hauteur accrue) (Modèle amélioré)','Ajan ak nwa (Wotè ogmante) (Modèl amelyore)','Plateado y negro (Altura aumentada) (Modelo mejorado)','银黑色 (增高) (升级款)'),
('color','Silver Black (Increased Height)','Argenté et noir (Hauteur accrue)','Ajan ak nwa (Wotè ogmante)','Plateado y negro (Altura aumentada)','银黑色 (增高)'),
('color','Silver Gray (Leather Surface)','Gris argenté (Surface en cuir)','Gri ajan (Sifas an kwi)','Gris plateado (Superficie de cuero)','银灰色 (皮面)'),
('color','Silver Gray (Leather Surface) [Upgraded Model]','Gris argenté (Surface en cuir) (Modèle amélioré)','Gri ajan (Sifas an kwi) (Modèl amelyore)','Gris plateado (Superficie de cuero) (Modelo mejorado)','银灰色 (皮面) (升级款)'),
('color','Silver Gray (Mesh)','Gris argenté (Maille)','Gri ajan (Twèl may)','Gris plateado (Malla)','银灰色 (网面)'),
('color','Silver Gray (Mesh) [Upgraded Model]','Gris argenté (Maille) (Modèle amélioré)','Gri ajan (Twèl may) (Modèl amelyore)','Gris plateado (Malla) (Modelo mejorado)','银灰色 (网面) (升级款)'),
('color','Turmeric (Mesh)','Curcuma (Maille)','Jòn timerik (Twèl may)','Cúrcuma (Malla)','姜黄色 (网面)'),
('color','White','Blanc','Blan','Blanco','白色'),
('color','White (Fleece Lined)','Blanc (Doublé polaire)','Blan (Doublaj polè)','Blanco (Forro polar)','白色 (加绒)'),
('color','White (Hidden Heel)','Blanc (Talon compensé invisible)','Blan (Talon kache)','Blanco (Alza oculta)','白色 (内增高)'),
('color','White (Hidden Heel)[Upgraded Model]','Blanc (Talon compensé invisible) (Modèle amélioré)','Blan (Talon kache) (Modèl amelyore)','Blanco (Alza oculta) (Modelo mejorado)','白色 (内增高) (升级款)'),
('color','White (Leather)','Blanc (Cuir)','Blan (Kwi)','Blanco (Cuero)','白色 (皮革)'),
('color','White (Men''s Fleece-Lined Upgraded Version)','Blanc (Version homme améliorée, doublée polaire)','Blan (Vèsyon gason amelyore, doublaj polè)','Blanco (Versión mejorada para hombre con forro polar)','白色 (男款加绒升级版)'),
('color','White (Men''s Upgraded Version)','Blanc (Version homme améliorée)','Blan (Vèsyon gason amelyore)','Blanco (Versión mejorada para hombre)','白色 (男款升级版)'),
('color','White (Plus Velvet) [Upgraded Model]','Blanc (Doublure chaude en velours) (Modèle amélioré)','Blan (Doublaj velou cho) (Modèl amelyore)','Blanco (Forro de terciopelo) (Modelo mejorado)','白色 (加绒) (升级款)'),
('color','White (Upgraded Model)','Blanc (Modèle amélioré)','Blan (Modèl amelyore)','Blanco (Modelo mejorado)','白色 (升级款)'),
('color','White (Women''s Model)','Blanc (Modèle femme)','Blan (Modèl pou fanm)','Blanco (Modelo para mujer)','白色 (女款)'),
('color','White (Women''s Upgraded Version)','Blanc (Version femme améliorée)','Blan (Vèsyon fanm amelyore)','Blanco (Versión mejorada para mujer)','白色 (女款升级版)'),
('color','White and Black (Increased Height) [Upgraded Model]','Blanc et noir (Hauteur accrue) (Modèle amélioré)','Blan ak nwa (Wotè ogmante) (Modèl amelyore)','Blanco y negro (Altura aumentada) (Modelo mejorado)','白黑色 (增高) (升级款)'),
('color','White and Black (Increased Internally)','Blanc et noir (Semelle rehaussante intérieure)','Blan ak nwa (Semèl anndan ki bay wotè)','Blanco y negro (Alza interior)','白黑色 (内增高)'),
('color','White and Black (Mesh)','Blanc et noir (Maille)','Blan ak nwa (Twèl may)','Blanco y negro (Malla)','白黑色 (网面)'),
('color','White and Black (Mesh) [Upgraded Model]','Blanc et noir (Maille) (Modèle amélioré)','Blan ak nwa (Twèl may) (Modèl amelyore)','Blanco y negro (Malla) (Modelo mejorado)','白黑色 (网面) (升级款)'),
('color','White and Blue (Mesh)','Blanc et bleu (Maille)','Blan ak ble (Twèl may)','Blanco y azul (Malla)','白蓝色 (网面)'),
('color','White and Blue (Mesh) [Upgraded Model]','Blanc et bleu (Maille) (Modèle amélioré)','Blan ak ble (Twèl may) (Modèl amelyore)','Blanco y azul (Malla) (Modelo mejorado)','白蓝色 (网面) (升级款)'),
('color','White and Blue (Upgraded Model)','Blanc et bleu (Modèle amélioré)','Blan ak ble (Modèl amelyore)','Blanco y azul (Modelo mejorado)','白蓝色 (升级款)'),
('color','White and Blue (Upgraded Version for Men)','Blanc et bleu (Version homme améliorée)','Blan ak ble (Vèsyon gason amelyore)','Blanco y azul (Versión mejorada para hombre)','白蓝色 (男款升级版)'),
('color','White and Blue (Women''s Model)','Blanc et bleu (Modèle femme)','Blan ak ble (Modèl pou fanm)','Blanco y azul (Modelo para mujer)','白蓝色 (女款)'),
('color','White and Blue (Women''s Upgraded Version)','Blanc et bleu (Version femme améliorée)','Blan ak ble (Vèsyon fanm amelyore)','Blanco y azul (Versión mejorada para mujer)','白蓝色 (女款升级版)'),
('color','White Blue','Blanc et bleu','Blan ak ble','Blanco y azul','白蓝色'),
('color','White Brown (Increased Inside)','Blanc et marron (Semelle rehaussante intérieure)','Blan ak mawon (Semèl anndan ki bay wotè)','Blanco y marrón (Alza interior)','白棕色 (内增高)'),
('color','White Brown (Increased Inside) [Upgraded Model]','Blanc et marron (Semelle rehaussante intérieure) (Modèle amélioré)','Blan ak mawon (Semèl anndan ki bay wotè) (Modèl amelyore)','Blanco y marrón (Alza interior) (Modelo mejorado)','白棕色 (内增高) (升级款)'),
('color','White Brown (Plus Velvet)','Blanc et marron (Doublure chaude en velours)','Blan ak mawon (Doublaj velou cho)','Blanco y marrón (Forro de terciopelo)','白棕色 (加绒)'),
('color','White Brown (Plus Velvet) [Upgraded Model]','Blanc et marron (Doublure chaude en velours) (Modèle amélioré)','Blan ak mawon (Doublaj velou cho) (Modèl amelyore)','Blanco y marrón (Forro de terciopelo) (Modelo mejorado)','白棕色 (加绒) (升级款)'),
('color','White Gray','Blanc et gris','Blan ak gri','Blanco y gris','白灰色'),
('color','White Gray (Upgraded Version)','Blanc et gris (Version améliorée)','Blan ak gri (Vèsyon amelyore)','Blanco y gris (Versión mejorada)','白灰色 (升级版)'),
('color','White/Black','Blanc/noir','Blan/nwa','Blanco/negro','白/黑'),
('color','White/Black — Upgraded','Blanc/noir (Amélioré)','Blan/nwa (Amelyore)','Blanco/negro (Mejorado)','白/黑 (升级)'),
('color','Yellow (Increased Inside) [Upgraded Model]','Jaune (Semelle rehaussante intérieure) (Modèle amélioré)','Jòn (Semèl anndan ki bay wotè) (Modèl amelyore)','Amarillo (Alza interior) (Modelo mejorado)','黄色 (内增高) (升级款)'),
('color','Yellow (Inner Heightening)','Jaune (Semelle rehaussante intérieure)','Jòn (Semèl anndan ki bay wotè)','Amarillo (Alza interior)','黄色 (内增高)'),
('color','米清（升级款）','Mi Qing (Modèle amélioré)','Mi Qing (Modèl amelyore)','Mi Qing (Modelo mejorado)','米清 (升级款)'),
('color','米黑','Beige et noir','Bèj ak nwa','Beige y negro','米黑'),
('design','Cross','Croix','Kwa','Cruz','十字架'),
('design','Headphones','Casque audio','Kas ekoutè','Auriculares','耳机'),
('design','Motorcycle','Moto','Motosiklèt','Motocicleta','摩托车'),
('design','Scooter','Scooter','Skoutè','Escúter','踏板车'),
('design','Swing','Balançoire','Balanswa','Columpio','秋千'),
('size','2XL','2XL','2XL','2XL','2XL'),
('size','35','35','35','35','35'),
('size','36','36','36','36','36'),
('size','37','37','37','37','37'),
('size','38','38','38','38','38'),
('size','39','39','39','39','39'),
('size','3XL','3XL','3XL','3XL','3XL'),
('size','40','40','40','40','40'),
('size','41','41','41','41','41'),
('size','42','42','42','42','42'),
('size','43','43','43','43','43'),
('size','44','44','44','44','44'),
('size','45','45','45','45','45'),
('size','4XL','4XL','4XL','4XL','4XL'),
('size','5XL','5XL','5XL','5XL','5XL'),
('size','L','L','L','L','L'),
('size','M','M','M','M','M'),
('size','S','S','S','S','S'),
('size','XL','XL','XL','XL','XL');
create function wantiss_import_private.general_option_display(p_values jsonb,p_locale text) returns jsonb
language sql stable set search_path='' as $$
 select case when p_values is null then null else coalesce((
  select jsonb_object_agg(e.key,coalesce(case p_locale when 'fr' then l.name_fr when 'ht' then l.name_ht when 'es' then l.name_es when 'zh-Hans' then l.name_zh_hans else e.value end,e.value))
  from jsonb_each_text(case when jsonb_typeof(p_values)='object' then p_values else '{}'::jsonb end) e
  left join wantiss_import_private.general_option_localizations l on l.dimension=e.key and l.source_value=e.value
 ),'{}'::jsonb) end
$$;
revoke all on function wantiss_import_private.general_option_display(jsonb,text) from public,anon,authenticated,service_role;
create function wantiss_import_private.general_sku_display(p_values jsonb,p_name text,p_locale text) returns text
language sql stable set search_path='' as $$
 select case when p_locale='en' or p_values is null or p_values='{}'::jsonb then p_name
 else coalesce((select string_agg(e.value,' / ' order by case e.key when 'design' then 0 when 'color' then 1 when 'size' then 3 else 2 end,e.key) from jsonb_each_text(wantiss_import_private.general_option_display(p_values,p_locale)) e),p_name) end
$$;
revoke all on function wantiss_import_private.general_sku_display(jsonb,text,text) from public,anon,authenticated,service_role;
create function wantiss_import_private.general_category_display(p_id text,p_source text,p_locale text) returns text
language sql stable set search_path='' as $$
 select coalesce((select nullif(btrim(case p_locale when 'fr' then c.name_fr when 'ht' then c.name_ht when 'es' then c.name_es when 'zh-Hans' then c.name_zh_hans else c.name_en end),'') from wantiss_import_private.general_categories c where c.id=p_id and c.active),p_source)
$$;
revoke all on function wantiss_import_private.general_category_display(text,text,text) from public,anon,authenticated,service_role;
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
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(k.option_values,wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale()),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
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
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(k.option_values,wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale()),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) skus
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
      'regular_price_minor',k.price_minor,'option_values',k.option_values,'display_option_values',wantiss_import_private.general_option_display(k.option_values,wantiss_import_private.general_display_locale()),'display_name',wantiss_import_private.general_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale()),'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) skus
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
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',coalesce(localized.title,c.title),'source_title',c.title,'sku_name',wantiss_import_private.general_sku_display(k.option_values,k.name,wantiss_import_private.general_display_locale()),'source_sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'checkout_eligible',not c.pilot_only and c.market_id=p_market_id,'available',k.active and k.stock>=i.quantity and wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,k.id,i.quantity) and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_buyer_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id left join wantiss_import_private.general_product_localizations localized on localized.product_id=c.id and localized.locale=wantiss_import_private.general_display_locale() and localized.source_title=c.title and localized.source_description is not distinct from c.description join wantiss_import_private.settings s on s.singleton where i.user_id=auth.uid() and i.market_id=p_market_id
  and ((not c.pilot_only and c.market_id=p_market_id) or wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()))),'[]');
end $function$;
