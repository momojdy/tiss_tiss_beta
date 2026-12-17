#!/usr/bin/env python3
"""Run Agent 1's unchanged HTTP assertions with native PostgreSQL 17.6."""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

delta, previous, consumer, pg_bin, pg_module = (pathlib.Path(value).resolve() for value in sys.argv[1:])
source = (delta / 'tests/paged-rpcs.http.test.cjs').read_text()
with tempfile.TemporaryDirectory(prefix='wantiss-wp05-http-') as scratch:
    root = pathlib.Path(scratch)
    tests = root / 'tests'
    tests.mkdir()
    for name in ['group-unread-owner-bind.sql', 'tests/wallet-activity-http.fixture.sql']:
        shutil.copyfile(delta / name, root / name)

    def replace_once(old, new):
        global source
        if source.count(old) != 1:
            raise ValueError(f'Agent 1 runner changed at {old[:100]!r}')
        source = source.replace(old, new)

    replace_once("const path = require('node:path');", """const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');""")
    replace_once("  const db = network + '-db', rest = network + '-rest', probe = network + '-probe';",
    """  const rest = network + '-rest', probe = network + '-probe';
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'wantiss-goodies-postgres-'));
  const socket = path.join(state, 'socket');
  const data = path.join(state, 'data');
  const bin = process.env.WANTISS_NATIVE_PG_BIN;
  const consumer = process.env.WANTISS_CONSUMER_ROOT;
  const env = { ...process.env, PGPASSFILE: '/dev/null', PGSERVICEFILE: '/dev/null',
    LD_LIBRARY_PATH: path.resolve(bin,'../lib') };
  let started = false;
  const pg = (program, args) => {
    const result = spawnSync(path.join(bin, program), args, {env, encoding:'utf8', timeout:30000});
    assert.equal(result.status,0,result.stderr || result.error?.message);
    return result.stdout;
  };""")
    replace_once("""  const sql = text => run(['exec', '-i', db, 'psql', '-XqAt', '-U', 'postgres',
    '-v', 'ON_ERROR_STOP=1'], text);""",
    """  const sql = text => {
    const file = path.join(state, 'case.sql');
    fs.writeFileSync(file,text,{mode:0o600});
    const result = spawnSync(process.execPath,[path.join(consumer,'scripts/goodies-postgres-client.cjs'),
      '-h', socket, '-d', 'postgres', '-U', 'postgres', '-f', file],{env,encoding:'utf8',timeout:30000});
    assert.equal(result.status,0,result.stderr || result.error?.message);
    return result.stdout;
  };""")
    replace_once("""    run(['run', '-d', '--name', db, '--network', network, '--network-alias', 'db',
      '-e', 'POSTGRES_HOST_AUTH_METHOD=trust', images.postgres]);
    await waitFor(() => docker(['exec', db, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres']).status === 0);""",
    """    fs.mkdirSync(socket);
    fs.chmodSync(socket,0o777);
    assert.match(pg('postgres',['--version']),/17\\.6/);
    pg('initdb',['-D',data,'-U','postgres','-A','trust','--no-locale','-E','UTF8']);
    pg('pg_ctl',['-D',data,'-l',path.join(state,'server.log'),'-o',
      '-c listen_addresses= -c unix_socket_permissions=0777 -k '+socket,'-w','start']);
    started = true;
    assert.equal(sql('show listen_addresses').trim(),'');""")
    replace_once("""      '-e', 'PGRST_DB_URI=postgres://authenticator@db/postgres', '-e', 'PGRST_DB_SCHEMAS=public',""",
    """      '--mount', 'type=bind,src='+socket+',dst=/run/wantiss-db,readonly',
      '-e','PGRST_DB_URI=postgres://authenticator@localhost/postgres?host=/run/wantiss-db',
      '-e', 'PGRST_DB_SCHEMAS=public',""")
    replace_once("""    docker(['rm', '-f', probe, rest, db]);
    docker(['network', 'rm', network]);""",
    """    docker(['rm', '-f', probe, rest]);
    docker(['network', 'rm', network]);
    if(started)pg('pg_ctl',['-D',data,'-m','fast','-w','stop']);
    fs.rmSync(state,{recursive:true,force:true});""")
    test_file = tests / 'paged-rpcs.http.test.cjs'
    test_file.write_text(source)
    env = {**os.environ, 'WANTISS_DELIVERY3_ROOT': str(previous),
           'WANTISS_CONSUMER_ROOT': str(consumer), 'WANTISS_NATIVE_PG_BIN': str(pg_bin),
           'GOODIES_TEST_PG_MODULE': str(pg_module)}
    raise SystemExit(subprocess.call(['node', '--test', '--test-reporter=tap', str(test_file)], env=env))
