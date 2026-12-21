-- Rollback-only multi-recipient and private-delete checks on isolated test conversations.
begin;
do $$
declare buyer uuid; merchant uuid; stranger uuid; shop uuid; reviewer uuid;
 source uuid:=gen_random_uuid();target1 uuid:=gen_random_uuid();target2 uuid:=gen_random_uuid();forbidden uuid:=gen_random_uuid(); merchant_personal uuid:=gen_random_uuid();
 original uuid; received uuid; second uuid; operation uuid:=gen_random_uuid(); caught boolean; num integer; first_sent integer; second_sent integer; target_count integer; friend uuid; friend_chat uuid; report_code text;
begin
 select c.customer_id,c.business_id into buyer,shop from public.conversations c where c.feature='general' and c.business_id is not null and c.customer_id is not null limit 1;
 select bm.user_id into merchant from public.business_members bm where bm.business_id=shop and bm.user_id<>buyer limit 1;
 select id into stranger from auth.users where id<>buyer and id<>merchant and not exists(select 1 from public.business_members where business_id=shop and user_id=auth.users.id) and not exists(select 1 from public.wantiss_admin_staff where user_id=auth.users.id) limit 1;
 select s.user_id into reviewer from public.wantiss_admin_staff s join auth.users u on u.id=s.user_id where s.role='super_admin' and s.status='active' and u.email_confirmed_at is not null and s.user_id not in (buyer,merchant,stranger) limit 1;
 if buyer is null or merchant is null or stranger is null then raise exception 'Test requires buyer, merchant and unrelated account'; end if;
 insert into public.conversations(id,participant_ids,title,feature,business_id,customer_id,status)
 values(source,array[buyer],'Rollback source','general',shop,buyer,'active'),
 (target1,array[buyer],'Rollback target 1','general',shop,buyer,'active'),
 (target2,array[buyer],'Rollback target 2','general',shop,buyer,'active'),
 (forbidden,array[stranger],'Rollback forbidden','friends',null,stranger,'active'),
 (merchant_personal,array[merchant,stranger],'Rollback merchant personal','friends',null,merchant,'active');
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 execute 'set local role authenticated';
 insert into public.messages(conversation_id,sender_id,body) values(source,buyer,'Forward integration source') returning id into original;
 insert into public.messages(conversation_id,sender_id,body) values(source,buyer,'Hide second selected message') returning id into second;
 select count(*) filter(where sent) into first_sent from public.wantiss_forward_message(source,original,array[target1,target2,forbidden],operation);
 if first_sent<>2 then raise exception 'Multi-share did not honor authorization'; end if;
 select count(*) filter(where sent) into second_sent from public.wantiss_forward_message(source,original,array[target1,target2,forbidden],operation);
 if second_sent<>2 then raise exception 'Idempotent retry did not return prior successes'; end if;
 caught:=false;begin perform public.wantiss_hide_messages(source,array[original,gen_random_uuid()]);exception when insufficient_privilege then caught:=true;end;
 if not caught then raise exception 'Mixed invalid batch accepted';end if;
 if not exists(select 1 from public.wantiss_secure_messages_v2(source) where id=original) then raise exception 'Invalid batch partially hid source';end if;
 if public.wantiss_hide_messages(source,array[original,second])<>2 then raise exception 'Bulk hide failed';end if;
 if public.wantiss_hide_messages(source,array[original,second])<>2 then raise exception 'Bulk hide retry failed';end if;
 if exists(select 1 from public.wantiss_secure_messages_v2(source) where id in(original,second)) or exists(select 1 from public.messages where id in(original,second)) then raise exception 'Private deletion not respected by history or previews';end if;
 if exists(select 1 from public.wantiss_visible_conversation_previews(array[source])) then raise exception 'Deleted text leaked in preview';end if;
 caught:=false;begin perform public.wantiss_forward_message(source,original,array[target1],gen_random_uuid());exception when insufficient_privilege then caught:=true;end;
 if not caught then raise exception 'Hidden source allowed to forward';end if;
 execute 'reset role';
 select count(*) into target_count from public.messages where conversation_id in(target1,target2) and body='Forward integration source';
 if target_count<>2 or exists(select 1 from public.messages where conversation_id=forbidden) then raise exception 'Duplicate or unauthorized forwarded messages';end if;
 perform set_config('request.jwt.claim.sub',merchant::text,true);
 execute 'set local role authenticated';
 if (select count(*) from public.wantiss_secure_messages_v2(source) where id in(original,second))<>2 then raise exception 'Buyer hide removed vendor history';end if;
 caught:=false;begin perform public.wantiss_forward_message(source,original,array[target1],gen_random_uuid());exception when insufficient_privilege then caught:=true;end;
 if not caught then raise exception 'Vendor forwarded private buyer message';end if;
 insert into public.messages(conversation_id,sender_id,body) values(source,merchant,'Incoming unread integration message') returning id into received;
 select count(*) filter(where sent) into first_sent from public.wantiss_forward_message(source,received,array[target1,merchant_personal],gen_random_uuid());
 if first_sent<>1 or not exists(select 1 from public.messages where conversation_id=target1 and sender_id=merchant and body='Incoming unread integration message') then raise exception 'Vendor forwarding exceeded or failed source business scope';end if;
 if exists(select 1 from public.messages where conversation_id=merchant_personal) then raise exception 'Vendor chat forwarded to a personal conversation';end if;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 execute 'set local role authenticated';
 if (select unread_count from public.wantiss_unread_message_counts(buyer) where conversation_id=source)<>1 then raise exception 'Unread fixture missing';end if;
 select count(*) filter(where sent) into first_sent from public.wantiss_forward_message(source,received,array[target1],gen_random_uuid());
 if first_sent<>1 then raise exception 'Buyer could not forward visible received text';end if;
 report_code:=public.wantiss_report_chat_message(source,received);
 if report_code is null or report_code<>public.wantiss_report_chat_message(source,received) then raise exception 'Report did not return stable ticket';end if;
 if not exists(select 1 from public.settings_support_requests where user_id=buyer and ticket_code=report_code and subject='Wantiss chat message report') then raise exception 'Report not recorded in support queue';end if;
 caught:=false;begin perform public.wantiss_report_chat_message(source,original);exception when insufficient_privilege then caught:=true;end;
 if not caught then raise exception 'Own/hidden message report allowed';end if;
 perform public.wantiss_hide_messages(source,array[received]);
 if exists(select 1 from public.wantiss_unread_message_counts(buyer) where conversation_id=source) then raise exception 'Deleted unread message still contributes to badge';end if;
 caught:=false;begin perform public.wantiss_start_forward_friend_chat(buyer);exception when insufficient_privilege then caught:=true;end;
 if not caught then raise exception 'Self chat accepted';end if;
 select case when f.requester_id=buyer then f.recipient_id else f.requester_id end into friend from public.user_friendships f where f.status='accepted' and buyer in(f.requester_id,f.recipient_id) limit 1;
 if friend is not null then
  friend_chat:=public.wantiss_start_forward_friend_chat(friend);
  if public.wantiss_start_forward_friend_chat(friend)<>friend_chat then raise exception 'Friend chat duplicated';end if;
 end if;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',stranger::text,true);
 execute 'set local role authenticated';
 if exists(select 1 from public.settings_support_requests where ticket_code=report_code) then raise exception 'Unrelated account saw chat report';end if;
 update public.settings_support_requests set status='resolved' where ticket_code=report_code;
 if found then raise exception 'Unrelated account updated chat report';end if;
 execute 'reset role';
 if reviewer is null then raise exception 'Operations reviewer test requires active staff';end if;
 perform set_config('request.jwt.claim.sub',reviewer::text,true);
 execute 'set local role authenticated';
 if not public.wantiss_has_permission('operations','edit') then raise exception 'Reviewer lacks edit access';end if;
 if not exists(select 1 from public.settings_support_requests where ticket_code=report_code and subject='Wantiss chat message report' and status='open') then raise exception 'Real admin queue cannot see report';end if;
 update public.settings_support_requests set status='in_progress' where ticket_code=report_code and subject='Wantiss chat message report' and status='open';
 if not found then raise exception 'Operations status update failed';end if;
 execute 'reset role';
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 execute 'set local role authenticated';
 if not exists(select 1 from public.settings_support_requests where ticket_code=report_code and status='in_progress') then raise exception 'Buyer could not read confirmed report status';end if;
 execute 'reset role';
 if (select read_at from public.messages where id=received) is not null then raise exception 'Private delete falsely marked a vendor message read';end if;
 if has_function_privilege('anon','public.wantiss_hide_messages(uuid,uuid[])','execute') or has_function_privilege('anon','public.wantiss_forward_message(uuid,uuid,uuid[],uuid)','execute') then raise exception 'Anonymous actions allowed';end if;
end $$;
select 'private bulk delete, unread counts, vendor isolation, authorized multi-forward, retry dedupe, friend-chat and admin report review checks passed' as result;
rollback;
