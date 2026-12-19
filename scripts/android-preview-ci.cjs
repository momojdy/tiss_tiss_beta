const { execFileSync } = require('node:child_process');
const { setTimeout: sleep } = require('node:timers/promises');

function ready({ total_count, workflow_runs: runs }, self) {
  if (total_count !== runs.length) throw Error('Incomplete Actions response');
  const other = runs.filter(run => String(run.id) !== self);
  for (const run of other) {
    if (run.status === 'completed' && run.conclusion !== 'success') {
      throw Error(`Blocked by ${run.path} (${run.conclusion}) ${run.html_url}`);
    }
  }
  return ['expo-validation', 'typecheck-and-build', 'wtx-tb-001-design-guard'].every(
    name => other.some(run => run.path === `.github/workflows/${name}.yml`)
  ) && other.every(run => run.status === 'completed' && run.conclusion === 'success');
}

async function check() {
  const { GITHUB_SHA: sha, GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: self } = process.env;
  const api = path => JSON.parse(execFileSync('gh', ['api', `repos/${repo}/${path}`]));
  do {
    if (api('git/ref/heads/main').object.sha !== sha) throw Error('Superseded main commit');
    if (ready(api(`actions/runs?event=push&branch=main&head_sha=${sha}&per_page=100`), self)) return;
    if (!process.argv.includes('--wait')) throw Error('CI is incomplete');
    await sleep(30000);
  } while (true);
}

if (require.main === module) check().catch(error => { console.error(error.message); process.exitCode = 1; });
module.exports = { ready };
