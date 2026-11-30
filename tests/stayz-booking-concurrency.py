"""Run only against the disposable Docker database created by the shell test."""
import json,subprocess,sys,time
container=sys.argv[1]
def sql(statement):
 return subprocess.check_output(['docker','exec',container,'psql','-U','postgres','-qAt','-v','ON_ERROR_STOP=1','-c',statement],text=True).strip()
def actor(number):
 return "set role authenticated;select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-%012d',false);"%number
target=sql("select (current_date+180)::text;")
start=target+' 15:00Z'
end=sql("select (current_date+181)::text;")+' 15:00Z'
quotes=[sql(actor(i)+"select public.stayz_prepare_quote('00000000-0000-0000-0000-000000000010','overnight','%s','%s',2,null,false)->>'id';"%(start,end)).splitlines()[-1] for i in [1,2]]
command=['docker','exec',container,'psql','-U','postgres','-qAt','-v','ON_ERROR_STOP=1','-c']
first=subprocess.Popen(command+["begin;"+actor(1)+"select public.stayz_book_quote('%s','');select pg_sleep(0.8);commit;"%quotes[0]],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
time.sleep(.15)
second=subprocess.Popen(command+[actor(2)+"select public.stayz_book_quote('%s','');"%quotes[1]],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
results=[]
for process in [first,second]:
 out,err=process.communicate(timeout=15)
 assert process.returncode==0,err
 results.extend(json.loads(line) for line in out.splitlines() if line.startswith('{'))
assert sum(r['ok'] is True for r in results)==1,results
assert sum(r.get('reason')=='unavailable' for r in results)==1,results
assert sql("select count(*) from public.stayz_reservations where start_at='%s';"%start)=='1'
assert sql("select count(*) from public.wallet_transactions t join public.stayz_reservations r on t.reference_id=r.id::text where r.start_at='%s' and t.direction='debit';"%start)=='1'
print('Concurrent competing bookings: one reservation and one debit; the other request is unavailable.')
