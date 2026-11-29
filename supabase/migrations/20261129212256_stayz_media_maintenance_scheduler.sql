-- Invoke the JWT-protected worker on this same project. Credentials stay in Vault.
select cron.schedule('stayz-media-cleanup','*/15 * * * *',$job$
 select net.http_post(
  url:='https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/stayz-maintenance',
  headers:=jsonb_build_object('Content-Type','application/json',
   'Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='stayz_maintenance_gateway_anon_key'),
   'apikey',(select decrypted_secret from vault.decrypted_secrets where name='stayz_maintenance_gateway_anon_key'),
   'X-Stayz-Maintenance-Token',(select decrypted_secret from vault.decrypted_secrets where name='stayz_maintenance_worker_token')),
  body:='{}'::jsonb,timeout_milliseconds:=60000);
$job$);
