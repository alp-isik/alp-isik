// Puts the whole website into one folder: `site`, and each app in a folder of its own.
//   node scripts/apps/assemble.js <new folder> [--live=https://alp.isik.no]
// The files of an app are the last ones that its own repo put online, so an app that fails its checks stays as it is.
// An app that does not answer stops this script, and with it the deploy: the website online stays whole.
// --live: when that website has the newest apps already, nothing is made. GITHUB_OUTPUT then gets is-new=false.
// APPS_FROM: another place than GitHub Pages, for the tests.
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { APPS, PACKED } from './list.js';

const SITE = fileURLToPath(new URL('../../site', import.meta.url));
const FROM = process.env.APPS_FROM || 'https://alp-isik.github.io';
// Which build of each app the website has. It lies next to the front page.
const BUILDS = 'builds.json';

// The time in the address: a copy that a server between here and there kept is too old.
async function ask(address, method = 'GET') {
  const answer = await fetch(`${address}?${Date.now()}`, { method, signal: AbortSignal.timeout(120_000) });
  if (!answer.ok) throw new Error(`${address} answers ${answer.status}`);
  return answer;
}

// The mark that the server gives a file. A new deploy of the app gives a new one.
const markOf = (answer) => answer.headers.get('etag')?.replace(/^W\//, '') ?? '';

async function hasNewest(live) {
  const online = await ask(`${live}/${BUILDS}`)
    .then((answer) => answer.json())
    .catch(() => ({}));
  for (const app of APPS) {
    const mark = markOf(await ask(`${FROM}/${app}/${PACKED}`, 'HEAD'));
    if (!mark || mark !== online[app]) return false;
  }
  return true;
}

async function addApp(app, folder) {
  if (existsSync(folder)) throw new Error(`site/${app} exists, but this address belongs to the app`);
  const answer = await ask(`${FROM}/${app}/${PACKED}`);
  mkdirSync(folder);
  writeFileSync(join(folder, PACKED), Buffer.from(await answer.arrayBuffer()));
  execFileSync('tar', ['-xzf', PACKED], { cwd: folder });
  rmSync(join(folder, PACKED));
  if (!existsSync(join(folder, 'index.html'))) throw new Error(`${app} has no index.html`);
  return markOf(answer);
}

const { values, positionals } = parseArgs({ allowPositionals: true, options: { live: { type: 'string' } } });
const [target] = positionals;
if (!target || existsSync(target)) throw new Error('Name a folder that does not exist yet');

const isNew = !values.live || !(await hasNewest(values.live));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `is-new=${isNew}\n`);
if (isNew) {
  cpSync(SITE, target, { recursive: true });
  const builds = {};
  for (const app of APPS) builds[app] = await addApp(app, join(target, app));
  writeFileSync(join(target, BUILDS), JSON.stringify(builds));
  console.log(`The website is in ${target}, with ${APPS.join(' and ')}.`);
} else {
  console.log('The website has the newest apps already.');
}
