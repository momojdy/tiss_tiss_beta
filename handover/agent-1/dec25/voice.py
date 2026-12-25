from pathlib import Path
import subprocess
a=Path(__file__).resolve().parent
base=a.parent/'dec24/evening'
s=(base/'storage.cjs').read_text().replace('__dirname+', 'process.argv[1]+')
s=s[:s.index(' denied(upload(other')] + """
 const remove=()=>assert.equal(call('DELETE','/object/wantiss-voice-notes','service',{prefixes:[key.split('/').slice(1).join('/')] }).status,200);
 const count=()=>sql('select count(*) from storage.objects');
 sql(read(process.argv[2]+'/voice-size.unversioned.sql'));
 denied(upload(other,20));denied(upload(sender,20,'text/plain'));
 for(const size of [6291457,6291458]){
   const r=upload(sender,size);
   console.log('over-limit',size,'HTTP',r.status,'objects',count());
   assert.ok([400,403,413,422].includes(r.status));assert.equal(count(),'0');
 }
 const exact=upload(sender,6291456);
 console.log('exact limit HTTP',exact.status);
 assert.equal(exact.status,200);
 assert.equal(sql("select metadata->>'size' from storage.objects"),'6291456');
 denied(sign(peer));remove();assert.equal(count(),'0');
 console.log('PASS abandoned stage cleanup and exact limit');
""" +s[s.index(' const sent=upload'):]
s=s.replace('duplicate upload, MIME and oversize send rejection','duplicate upload and MIME rejection')
s=s.replace(" denied(sign(peer));await wait(9300);"," denied(sign(peer));assert.equal(playback(),200);await wait(9300);")
s=s.replace(" console.log('PASS pinned", """ sql(read(process.argv[2]+'/voice-size.rollback.sql'));
 assert.equal(sql("select count(*) from pg_trigger where tgname='wantiss_voice_size'"),'0');
 console.log('PASS size guard rollback');
 console.log('PASS pinned""")
raise SystemExit(subprocess.run(['node','-e',s,base,a]).returncode)
