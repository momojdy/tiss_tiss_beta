-- The published gallery must accept the same 48 positions as a private draft.
alter table wantiss_import_private.general_catalogue_media drop constraint general_catalogue_media_position_check, add constraint general_catalogue_media_position_check check (position between 1 and 48);
