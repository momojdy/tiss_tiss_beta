const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');

const runner = path.resolve(__dirname, '../../agent-5/dec21/stayz-cross-role-mounted.test.cjs');
const original = fs.readFileSync(runner, 'utf8');
const match = "if (url.origin === site.origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();";
assert.equal(original.split(match).length, 2, 'The upstream loopback route changed');
const adjusted = original.replace(match, `if (url.origin === site.origin && ['GET', 'HEAD'].includes(request.method())) {
        const local = await fetch(url, { method: request.method(), redirect: 'error' });
        return route.fulfill({
          status: local.status,
          contentType: local.headers.get('content-type') ?? undefined,
          body: Buffer.from(await local.arrayBuffer()),
        });
      }
      if (['data:', 'blob:'].includes(url.protocol)) return route.continue();`);

// Keep the browser's deny-by-default proxy and all existing scenario assertions.
new Function('require', '__dirname', adjusted)(createRequire(runner), path.dirname(runner));
