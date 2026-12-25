-- Applied on Wantiss production 2026-12-26 (Manila): 15 published products and 544 existing SKUs.
-- Re-runnable data repair: no products, IDs, price, stock, publication, or media changes.
-- Only complete unique matrices with explicitly named dimensions are eligible.
with parsed as (
select s.id,s.product_id,s.option_values,
case when s.name ~* '^Color: .+; Size: .+$' then jsonb_build_object('color',btrim((regexp_match(s.name,'^Color: (.+); Size: (.+)$','i'))[1]),'size',btrim((regexp_match(s.name,'^Color: (.+); Size: (.+)$','i'))[2]))
when s.name ~* '^.+ / Size .+$' then jsonb_build_object('design',btrim((regexp_match(s.name,'^(.+) / Size (.+)$','i'))[1]),'size',btrim((regexp_match(s.name,'^(.+) / Size (.+)$','i'))[2])) end opts
from wantiss_import_private.general_catalogue_skus s join wantiss_import_private.general_catalogue c on c.id=s.product_id where s.active and c.status='published'
), eligible as (select product_id,count(*) n from parsed group by product_id having count(*)>1 and count(*)=count(opts) and count(*)=count(distinct opts) and count(*) filter(where option_values is null or option_values='{}')=count(*) and count(distinct case when opts ? 'color' then 'color' else 'design' end)=1),
updated as (update wantiss_import_private.general_catalogue_skus s set option_values=p.opts from parsed p join eligible e on e.product_id=p.product_id where s.id=p.id and s.active and (s.option_values is null or s.option_values='{}') returning s.product_id,s.id) select count(distinct product_id) products,count(*) skus from updated;
