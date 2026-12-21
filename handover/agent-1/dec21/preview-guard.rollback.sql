begin;
drop trigger if exists preview_inbox_limit on private.preview_inbox_pending;
drop function if exists private.preview_inbox_limit();
drop table if exists private.preview_inbox_cooldown;
commit;
