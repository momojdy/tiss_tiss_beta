-- READ ONLY. Run with an authorized database connection on the existing schema before rollout.
-- No test fixtures, mutations, credentials, names or contact information are returned.
select status,count(*)as reservations from public.stayz_reservations group by status order by status;
select b.verification,l.published,count(*)as listings from public.stayz_listings l left join public.businesses b on b.id=l.business_id group by b.verification,l.published order by b.verification,l.published;
select count(*)filter(where business_id is null)as missing_business,
 count(*)filter(where published and (case when jsonb_typeof(photos)='array'then jsonb_array_length(photos)<5 else true end))as published_with_insufficient_photos
 from public.stayz_listings;
select count(*)filter(where metadata#>>'{change,status}'='pending')as pending_changes,
 count(*)filter(where metadata#>>'{extension,status}'='pending')as pending_extensions,
 count(*)filter(where status='completed'and metadata->>'completedAt'is null)as completions_without_lifecycle_stamp
 from public.stayz_reservations;
select count(*)as reservations_requiring_receipt_review from public.stayz_reservations r
 where r.status in ('pending','confirmed','completed','change_requested','extension_requested')and(
 not exists(select 1 from public.wallet_transactions t where t.user_id=r.user_id and t.reference_id=r.id::text and t.feature_name='stayz'and t.activity_type='stayz_booking'and t.direction='debit'and t.status='completed')
 or(select coalesce(sum(case t.direction when 'debit'then t.amount else -t.amount end),0)from public.wallet_transactions t where t.user_id=r.user_id and t.reference_id=r.id::text and t.feature_name='stayz'and t.status='completed')is distinct from r.total);
select count(*)as duplicate_reviews from(select reservation_id,user_id from public.stayz_reviews group by reservation_id,user_id having count(*)>1)duplicates;
select id,public,file_size_limit,allowed_mime_types from storage.buckets where id in ('listing-photos','stayz-review-photos')order by id;
