"""Room quantity race on the disposable database only; never targets a remote project."""
import json,subprocess,sys,time
container=sys.argv[1]
cmd=['docker','exec',container,'psql','-U','postgres','-qAt','-v','ON_ERROR_STOP=1','-c']
def sql(q):return subprocess.check_output(cmd+[q],text=True).strip()
def actor(n):return "set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-%012d',false);"%n
pid=sql("select id from public.stayz_listings where name='Real test property';")
rooms=json.loads(sql(actor(3)+"select public.stayz_save_room_type('%s','{\"name\":\"Race room\",\"qty\":2,\"sleeps\":2,\"price\":80,\"active\":true}');"%pid).splitlines()[-1]);room=rooms[-1]['id']
sql("update public.stayz_listings set published=true,moderation_status='published'where id='%s';update public.wallets set balance=10000;"%pid)
start=sql("select ((current_date+350)::text||' 15:00')::timestamp at time zone 'America/Port-au-Prince';")
end=sql("select ((current_date+351)::text||' 11:00')::timestamp at time zone 'America/Port-au-Prince';")
quotes=[sql(actor(n)+"select public.stayz_prepare_room_quote('%s','overnight','%s','%s',2,'%s',1,null)->>'id';"%(pid,start,end,room)).splitlines()[-1]for n in [1,2,1]]
first=subprocess.Popen(cmd+["begin;"+actor(1)+"select public.stayz_book_quote('%s','');select pg_sleep(0.8);commit;"%quotes[0]],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
time.sleep(.15)
others=[subprocess.Popen(cmd+[actor(n)+"select public.stayz_book_quote('%s','');"%q],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)for n,q in zip([2,1],quotes[1:])]
results=[]
for p in [first]+others:
 out,err=p.communicate(timeout=15);assert p.returncode==0,err
 results.extend(json.loads(line)for line in out.splitlines()if line.startswith('{'))
assert sum(r['ok']is True for r in results)==2,results
assert sum(r.get('reason')=='unavailable'for r in results)==1,results
assert sql("select count(*)from public.wallet_transactions t join public.stayz_reservations r on t.reference_id=r.id::text where r.start_at='%s'and t.direction='debit';"%start)=='2'
print('Room inventory race: three requests for two rooms create exactly two bookings and two debits.')
