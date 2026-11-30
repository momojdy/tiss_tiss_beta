select cron.schedule('stayz-expire-requests','*/15 * * * *','select public.stayz_maintenance_refresh();');
