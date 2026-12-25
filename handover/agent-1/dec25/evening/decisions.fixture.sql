create schema synthetic;
create table synthetic.reviews(op uuid primary key,ref uuid not null,approved boolean not null);
create table synthetic.grants(op uuid,actor uuid,member uuid,action text,active boolean,primary key(op,actor,action));
create or replace function wantiss_operator_private.decision(op uuid,actor uuid,member uuid,action text)
returns uuid language sql volatile security invoker set search_path='' as $$
 select r.ref from synthetic.reviews r join synthetic.grants g on r.op=g.op
 where r.op=$1 and g.actor=$2 and g.member is not distinct from $3 and g.action=$4
 and r.approved and g.active for share of r,g
$$;
