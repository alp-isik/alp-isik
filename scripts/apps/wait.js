// Waits until no app is on its way online, so one start right after a push of an app is enough. After 8 minutes it waits no
// more: the website then takes the last good files, and the next run by the clock brings the new ones.
// GITHUB_TOKEN: the one of the run. It can read every public repo.
import { setTimeout as sleep } from 'node:timers/promises';
import { APPS } from './list.js';

const LAST = Date.now() + 8 * 60_000;

async function isOnItsWay(app) {
  const address = `https://api.github.com/repos/alp-isik/${app}/actions/workflows/deploy-pages.yml/runs?branch=main&per_page=5`;
  const answer = await fetch(address, { headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } });
  if (!answer.ok) throw new Error(`GitHub answers ${answer.status} for the runs of ${app}`);
  const { workflow_runs: runs } = await answer.json();
  return runs.some((run) => run.status !== 'completed');
}

// A push needs a moment until its run is in the list.
await sleep(10_000);
for (const app of APPS) {
  while (Date.now() < LAST && (await isOnItsWay(app))) {
    console.log(`${app} is on its way online`);
    await sleep(15_000);
  }
}
