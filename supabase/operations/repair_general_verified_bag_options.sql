-- Only exact existing bag color names or explicitly labeled package-size combinations.
-- No stock, price, SKU identity, source facts, media or publication changes.
-- Skip every product with duplicate or ambiguous combinations; never infer a dimension.
with parsed as (
 select k.id,k.product_id,k.option_values,case
 when k.name ~ '^[^;:]+;Package Size:(Small|Medium)$' and exists(select 1 from wantiss_import_private.general_legacy_bag_sku_localizations l where l.source_value=k.name)
 then jsonb_build_object('design',split_part(k.name,';',1),'size',split_part(k.name,':',2))
 when k.name ~* '^(Black|Brown|White|Off-White|Pink|Blue|Khaki|Green|Silver|Yellow|Gray|Purple|Red|Light Blue|Wine Red|Dark Blue|Light Pink|Ebony Color|Dark Brown|Yellow Brown|White with Black|White with Brown|Light Purple|Pearl White|Sky Blue|Off-White with Black|Azure|Pink with White|Silver Gray|Deep Pink|Pink with Silver|Milky White|Mocha Brown|White with Khaki|Denim Blue|Black and White|Fruit Green|Milk Tea Color|Brown Gray|Off-White with Pink|Blue with White|Denim White|Mint Green|Rose Red|Light Brown|Dark Gray|Off-White with Blue|Camel|Pu Black|Pu Brown|Light Green)$'
 then jsonb_build_object('color',k.name) end opts
 from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id
 where c.status='published' and c.category in ('Backpacks','Crossbody Bags','Handbags','Shoulder Bags','Tote Bags') and k.active
), good as (
 select product_id from parsed group by product_id
 having count(*)>1 and count(*)=count(opts) and count(*)=count(distinct opts)
 and count(*) filter(where option_values is null or option_values='{}')=count(*)
 and count(distinct case when opts?'color' then 'color' else 'design_size' end)=1
), updated as (
 update wantiss_import_private.general_catalogue_skus k set option_values=p.opts
 from parsed p join good g on g.product_id=p.product_id
 where k.id=p.id and k.active and (k.option_values is null or k.option_values='{}')
 returning k.id,k.product_id
) select count(distinct product_id) products,count(*) skus from updated;
