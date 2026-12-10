const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function loadLocalStripeEdge(name, { Stripe, createClient, env }) {
  let handler;
  const Deno = {
    env: { get: key => env[key] },
    serve: callback => { handler = callback; },
  };
  const functions = path.resolve(__dirname, '../../supabase/functions');
  function load(file, require) {
    const module = { exports: {} };
    const source = ts.transpileModule(fs.readFileSync(path.join(functions, file), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    vm.runInNewContext(source, { module, exports: module.exports, require, Deno, Request, Response, Error, console: { error() {} } });
    return module.exports;
  }
  const telemetry = load('_shared/serveWithSentry.ts', id => {
    assert.match(id, /^npm:@sentry\/deno@/);
    return {};
  });
  load(`${name}/index.ts`, id => {
    if (id === '../_shared/serveWithSentry.ts') return telemetry;
    if (id === 'npm:stripe@18.5.0') return Stripe;
    assert.match(id, /^npm:@supabase\/supabase-js@/);
    return { createClient };
  });
  assert.equal(typeof handler, 'function');
  return handler;
}

module.exports = { loadLocalStripeEdge };
