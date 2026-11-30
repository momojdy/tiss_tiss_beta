-- Cover foreign-key lookups for account/property deletion checks and operational queries.
-- Newly deployed tables are small; keep this migration transactional.
create index if not exists stayz_quotes_listing_idx on public.stayz_checkout_quotes(listing_id);
create index if not exists stayz_quotes_reservation_idx on public.stayz_checkout_quotes(reservation_id);
create index if not exists stayz_quotes_user_idx on public.stayz_checkout_quotes(user_id);
create index if not exists stayz_notices_booking_idx on public.stayz_notices(booking_id);
create index if not exists stayz_notices_thread_idx on public.stayz_notices(thread_id);
create index if not exists stayz_operations_actor_idx on public.stayz_operations_audit(actor);
create index if not exists stayz_redemptions_user_idx on public.stayz_promo_redemptions(user_id);
create index if not exists stayz_promotions_listing_idx on public.stayz_promotions(listing_id);
create index if not exists stayz_support_booking_idx on public.stayz_support_tickets(booking_id);
create index if not exists stayz_messages_user_idx on public.stayz_thread_messages(user_id);
