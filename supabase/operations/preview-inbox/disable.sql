begin;
drop trigger if exists preview_inbox_messages on public.messages;
drop trigger if exists preview_inbox_notifications on public.notifications;
drop function if exists private.queue_preview_inbox();
drop function if exists public.claim_preview_inbox(uuid);
drop function if exists public.preview_inbox_phone(text,text);
drop table if exists private.preview_inbox_gateway, private.preview_inbox_pending, private.preview_inbox_job, private.preview_inbox_phone;
commit;
