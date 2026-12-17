alter table wantiss_import_private.lifetime_grants drop constraint lifetime_grants_mode_check, add constraint lifetime_grants_mode_check check(mode='monthly');
