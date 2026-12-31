// Waits until the last build of each app is online, so one start right after a push of an app is enough. After 8 minutes it waits
// no more: the website then takes the last good files, and the next run by the clock brings the new ones.
// GITHUB_TOKEN: the one of the run. It can read every public repo.
import { setTimeout as sleep } from 'node:timers/promises';
import { APPS, FROM, PACKED } from './list.js';

const LAST = Date.now() + 8 * 60_000;

async function isOnItsWay(app) {
  const address = `https://api.github.com/repos/alp-isik/${app}/actions/workflows/deploy-pages.yml/runs?branch=main&per_page=20`;
  const answer = await fetch(address, { headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } });
  if (!answer.ok) throw new Error(`GitHub answers ${answer.status} for the runs of ${app}`);
  const { workflow_runs: runs } = await answer.json();
  if (runs.some((run) => run.status !== 'completed')) return true;

  // GitHub Pages can give out an old copy for 10 minutes. The right one is younger than the start of the run that made it.
  const good = runs.find((run) => run.conclusion === 'success');
  const packed = await fetch(`${FROM}/${app}/${PACKED}`, { method: 'HEAD' });
  return Boolean(good && packed.ok) && new Date(packed.headers.get('last-modified')) < new Date(good.run_started_at);
}

// A push needs a moment until its run is in the list.
await sleep(10_000);
for (const app of APPS) {
  while (Date.now() < LAST && (await isOnItsWay(app))) {
    console.log(`${app} is on its way online`);
    await sleep(15_000);
  }
}
