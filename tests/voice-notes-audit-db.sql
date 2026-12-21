-- Run as database administrator. Rollback-only metadata fixture; no actual audio upload.
begin;
do $$ declare buyer uuid; vendor uuid; outsider uuid; biz uuid; c uuid; first_id uuid:=gen_random_uuid(); second_id uuid:=gen_random_uuid(); buyer_path text; vendor_path text; v uuid; n integer; begin
 select co.customer_id,co.business_id,bm.user_id into buyer,biz,vendor from public.conversations co join public.business_members bm on bm.business_id=co.business_id where co.feature='goodies' and co.customer_id is not null and co.customer_id<>bm.user_id limit 1;
 if buyer is null then raise exception 'No existing Goodies relationship to test'; end if;
 select id into outsider from auth.users where id not in (buyer,vendor) and not exists(select 1 from public.business_members bm where bm.business_id=biz and bm.user_id=id) limit 1;
 c:=gen_random_uuid();
 insert into public.conversations(id,title,feature,customer_id,business_id,participant_ids,status) values(c,'Voice audit rollback','goodies',buyer,biz,array[buyer],'pending_vendor');
 buyer_path:=c||'/'||buyer||'/'||first_id||'.m4a';vendor_path:=c||'/'||vendor||'/'||second_id||'.webm';
 perform set_config('request.jwt.claim.sub',buyer::text,true);execute 'set local role authenticated';
 begin perform public.wantiss_send_voice_message(c,first_id,'audio/mp4',1000,null);raise exception 'Missing object accepted';exception when invalid_parameter_value then null;end;
 insert into storage.objects(bucket_id,name,metadata) values('wantiss-voice-notes',buyer_path,jsonb_build_object('mimetype','audio/mp4','size',1000));
 execute 'reset role';perform set_config('request.jwt.claim.sub',vendor::text,true);execute 'set local role authenticated'; if exists(select 1 from storage.objects where bucket_id='wantiss-voice-notes' and name=buyer_path) then raise exception 'Unsent recording exposed';end if; execute 'reset role';perform set_config('request.jwt.claim.sub',buyer::text,true);execute 'set local role authenticated'; v:=public.wantiss_send_voice_message(c,first_id,'audio/mp4',1000,null);if v<>first_id then raise exception 'Buyer send failed';end if;
 v:=public.wantiss_send_voice_message(c,first_id,'audio/mp4',1000,null);if v<>first_id then raise exception 'Retry failed';end if;
 select count(*) into n from public.messages where id=first_id;if n<>1 then raise exception 'Duplicate message';end if;
 execute 'reset role';perform set_config('request.jwt.claim.sub',vendor::text,true);execute 'set local role authenticated';
 if not exists(select 1 from storage.objects where bucket_id='wantiss-voice-notes' and name=buyer_path) then raise exception 'Vendor playback authorization failed';end if;
 insert into storage.objects(bucket_id,name,metadata) values('wantiss-voice-notes',vendor_path,jsonb_build_object('mimetype','audio/webm','size',1000));
 v:=public.wantiss_send_voice_message(c,second_id,'audio/webm',1500,first_id);if v<>second_id then raise exception 'Vendor send failed';end if;
 if not exists(select 1 from public.conversations where id=c and status='active' and vendor_replied_at is not null) then raise exception 'No Goodies activation';end if;
 execute 'reset role';perform set_config('request.jwt.claim.sub',buyer::text,true);execute 'set local role authenticated';
 if not exists(select 1 from storage.objects where bucket_id='wantiss-voice-notes' and name=vendor_path) then raise exception 'Buyer playback authorization failed';end if;
 if not exists(select 1 from public.wantiss_secure_messages_v2(c) where id=second_id and reply_to_id=first_id) then raise exception 'Quote unavailable';end if;
 execute 'reset role';perform set_config('request.jwt.claim.sub',outsider::text,true);execute 'set local role authenticated';
 if exists(select 1 from storage.objects where bucket_id='wantiss-voice-notes' and name in (buyer_path,vendor_path)) then raise exception 'Outsider storage access';end if;
 begin perform public.wantiss_send_voice_message(c,gen_random_uuid(),'audio/mp4',1000,null);raise exception 'Outsider message accepted';exception when insufficient_privilege then null;end;
 execute 'reset role';
 end $$; select 'Buyer/vendor voice upload authorization, exact retry, quote, activation, outsider isolation passed' as result;
rollback;
