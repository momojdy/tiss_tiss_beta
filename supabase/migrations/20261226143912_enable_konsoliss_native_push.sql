-- Enable only Konsoliss after deployment of the feature-aware worker; preserve the existing Goodies rollout.
update private.goodies_push_config set konsoliss_enabled=true where id and eas_project_id is not null;
