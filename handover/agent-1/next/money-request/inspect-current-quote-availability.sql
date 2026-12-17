begin read only;
with pairs(currency) as (values ('HTG'),('DOP'),('CAD'),('PHP'))
select p.currency, coalesce(rate.wantiss_rate=round(rate.market_rate*1.0077,10),false) as current_published_quote
from pairs p
left join lateral (
 select e.market_rate,e.wantiss_rate from public.exchange_rates e
 where e.from_currency='USD' and e.to_currency=p.currency and e.is_active
   and e.expires_at>clock_timestamp() and e.created_at<=clock_timestamp()
   and e.wantiss_rate>0 and e.wantiss_rate::text not in ('NaN','Infinity','-Infinity')
 order by e.created_at desc,e.id desc limit 1
) rate on true
order by p.currency;
commit;
