begin;

alter table public.wantiss_moments
  add column media_type text not null default 'image' check (media_type in ('image','video')),
  add column duration_ms integer,
  drop constraint if exists wantiss_moments_check,
  add constraint wantiss_moments_content_or_attachment check (char_length(btrim(body))>0 or media_path is not null or image_url is not null),
  add constraint wantiss_moments_attachment_duration check (
    (media_type='image' and duration_ms is null)
    or (media_type='video' and media_path is not null and split_part(media_path,'/',1)=user_id::text
      and media_path ~* '\.(mp4|mov)$' and duration_ms is not null and duration_ms between 1 and 45000)
  );

update storage.buckets
set allowed_mime_types=array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime'],
    file_size_limit=52428800
where id='wantiss-moments' and not public;

commit;
