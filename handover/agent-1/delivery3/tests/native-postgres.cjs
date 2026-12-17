const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, rmSync, readFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Client } = require(process.env.WANTISS_PG_CLIENT);

exports.sql = name => readFileSync(path.resolve(__dirname, '..', name), 'utf8');
exports.id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');

exports.isolatedPostgres = async work => {
  const bin = process.env.WANTISS_NATIVE_PG_BIN;
  const state = mkdtempSync(path.join(os.tmpdir(), 'wantiss-wp05-native-'));
  const socket = path.join(state, 'socket');
  const cluster = path.join(state, 'data');
  const env = { ...process.env, LD_LIBRARY_PATH: path.resolve(bin,'../lib'), TZ:'UTC' };
  const clients = [];
  const command = (program, args) => execFileSync(path.join(bin, program), args, { env, encoding:'utf8' });
  let started = false;
  try {
    mkdirSync(socket, { mode:0o700 });
    command('initdb', ['-D',cluster,'-U','postgres','-A','trust','--no-locale','-E','UTF8']);
    command('pg_ctl', ['-D',cluster,'-l',path.join(state,'server.log'),'-o',
      "-p 5432 -c listen_addresses='' -c unix_socket_permissions=0700 -k " + socket,'-w','start']);
    started = true;
    const open = async () => {
      const client = new Client({ host:socket, port:5432, user:'postgres', database:'postgres' });
      await client.connect();
      clients.push(client);
      return client;
    };
    const pg = await open();
    assert.equal((await pg.query('show listen_addresses')).rows[0].listen_addresses, '');
    assert.ok((await pg.query('show server_version')).rows[0].server_version.startsWith('17.6'));
    await work(pg, open);
  } finally {
    await Promise.allSettled(clients.map(client => client.end()));
    if (started) command('pg_ctl',['-D',cluster,'-m','immediate','-w','stop']);
    rmSync(state,{recursive:true,force:true});
  }
};
