const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');

const checkout = path.resolve(process.env.WANTISS_QA_CONSUMER ?? process.cwd());
const { id, isolatedPostgres } = require('../../agent-1/delivery3/tests/native-postgres.cjs');
const bucket = 'wantiss-voice-notes';
const cutoff = '2026-12-25T12:00:00.000Z';
const byteLimit = 6 * 1024 * 1024;
const strict = process.env.WANTISS_VOICE_UPLOAD_STRICT === '1';
const stagedSizeGuard = process.env.WANTISS_VOICE_SIZE_CANDIDATE === '1';
const migrations = ['20261221163813', '20261221164039'];
const read = file => fs.readFileSync(path.join(checkout, file), 'utf8');

async function prepare(db, open) {
  await db.query(read('handover/agent-1/dec24/chat.fixture.sql'));
  await db.query(`
    alter table storage.objects add column created_at timestamptz default now();
    grant select on public.conversations to authenticated;
    create table public.business_members(business_id uuid,user_id uuid);
    grant select on public.business_members to authenticated;
    alter table public.conversations add column business_id uuid, add column customer_id uuid;
    create table public.messages(id uuid primary key,sender_id uuid default auth.uid(),
      conversation_id uuid, body text, reply_to_id uuid, recalled_at timestamptz);
    grant select,insert on public.messages to authenticated;
    create table public.message_hidden_for_user(message_id uuid,user_id uuid);
    grant select on public.message_hidden_for_user to authenticated;
  `);
  const directory = 'supabase/migrations';
  const files = fs.readdirSync(path.join(checkout, directory));
  for (const version of migrations) {
    const matches = files.filter(file => file.startsWith(version + '_'));
    assert.equal(matches.length, 1);
    await db.query(read(directory + '/' + matches[0]));
  }
  if (stagedSizeGuard) {
    await db.query(read('handover/agent-1/dec24/forward/voice.unversioned.sql'));
    await db.query(read('handover/agent-1/dec25/voice-size.unversioned.sql'));
  }
  const [sender, peer, outsider, conversation] = [1, 2, 3, 4].map(id);
  await db.query("insert into public.conversations(id,participant_ids,status,feature) values($1,$2,'active','group')",
    [conversation, [sender, peer]]);
  async function actor(user) {
    const client = await open();
    await client.query('set role authenticated');
    await client.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
    return client;
  }
  const [owner, member, foreign] = await Promise.all([actor(sender), actor(peer), actor(outsider)]);
  const objectName = number => [conversation, sender, id(number) + '.ogg'].join('/');
  return { owner, member, foreign, conversation, objectName };
}

async function insert(actor, object, size, createdAt = cutoff) {
  return actor.query('insert into storage.objects(bucket_id,name,metadata,created_at) values($1,$2,$3,$4)',
    [bucket, object, { size, mimetype: 'audio/ogg' }, createdAt]);
}

test('tracks the private bucket limit and checks the separate metadata write and send boundaries', async () => {
  await isolatedPostgres(async (db, open) => {
    const { owner, member, foreign, conversation, objectName } = await prepare(db, open);
    const config = (await db.query('select public,file_size_limit,allowed_mime_types from storage.buckets where id=$1', [bucket])).rows[0];
    assert.equal(config.public, false);
    assert.equal(Number(config.file_size_limit), byteLimit);
    assert.deepEqual(config.allowed_mime_types.sort(), ['audio/mp4', 'audio/ogg', 'audio/webm']);
    await assert.rejects(insert(foreign, objectName(6), 100), { code: '42501' });
    await insert(owner, objectName(7), byteLimit);
    const committed = await owner.query("select wantiss_send_voice_message($1,$2,'audio/ogg',400,null) as id", [conversation, id(7)]);
    assert.equal(committed.rows[0].id, id(7));
    const oversized = objectName(8);
    if (strict) {
      await assert.rejects(insert(owner, oversized, byteLimit + 1), { code: '42501' });
      if (stagedSizeGuard) {
        // The pinned Storage permission probe supplies no persisted size.
        await owner.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3)', [bucket, objectName(9), {}]);
        await db.query(read('handover/agent-1/dec25/voice-size.rollback.sql'));
        await insert(owner, oversized, byteLimit + 1);
        assert.equal((await db.query('select id from public.messages where id=$1', [id(7)])).rowCount, 1);
        console.log('PASS: candidate metadata boundary, size-free permission probe, rollback and committed-message retention');
      }
      return;
    }
    await insert(owner, oversized, byteLimit + 1);
    await assert.rejects(owner.query("select wantiss_send_voice_message($1,$2,'audio/ogg',400,null)", [conversation, id(8)]),
      { code: '22023' });
    assert.equal((await owner.query('select name from storage.objects where name=$1', [oversized])).rowCount, 1);
    assert.equal((await member.query('select name from storage.objects where name=$1', [oversized])).rowCount, 0);
    console.log('REPRO: metadata staging retains a 6 MiB + 1 object after the send rejects it. HTTP body admission is separate.');
  });
});

test('orphan cleanup oracle retains recent staging, committed messages and unrelated objects', async () => {
  await isolatedPostgres(async (db, open) => {
    const { owner, conversation, objectName } = await prepare(db, open);
    const prior = '2026-12-25T11:00:00.000Z';
    await insert(owner, objectName(10), 100, prior);
    await insert(owner, objectName(11), 200, prior);
    await insert(owner, objectName(12), 200, cutoff);
    await db.query("insert into storage.objects values('other-private',$1,'{}',$2)", [objectName(10), prior]);
    await owner.query("select wantiss_send_voice_message($1,$2,'audio/ogg',400,null)", [conversation, id(11)]);
    await assert.rejects(owner.query('delete from storage.objects where name=$1', [objectName(10)]), { code: '42501' });
    const selectOrphans = `
      select o.name from storage.objects o
      where o.bucket_id = $1 and o.created_at < $2 and not exists (
        select 1 from public.messages m
        where m.conversation_id::text=split_part(o.name,'/',1)
          and m.sender_id::text=split_part(o.name,'/',2)
          and m.id::text=split_part(split_part(o.name,'/',3),'.',1)
          and split_part(m.body,'[wantiss-voice-v1]',2)::jsonb->>'path' = o.name
      ) order by o.name
    `;
    assert.deepEqual((await db.query(selectOrphans, [bucket, cutoff])).rows, [{ name: objectName(10) }]);
    await db.query('begin');
    const deleted = await db.query('delete from storage.objects where bucket_id=$1 and name in (' + selectOrphans + ') returning name',
      [bucket, cutoff]);
    assert.deepEqual(deleted.rows, [{ name: objectName(10) }]);
    assert.equal((await db.query('select * from storage.objects')).rowCount, 3);
    assert.equal((await db.query('delete from storage.objects where bucket_id=$1 and name in (' + selectOrphans + ')',
      [bucket, cutoff])).rowCount, 0);
    await db.query('rollback');
    assert.equal((await db.query('select * from storage.objects')).rowCount, 4);
    console.log('PASS: test-only selection, idempotent metadata deletion and rollback. No application cleanup worker exercised.');
  });
});
