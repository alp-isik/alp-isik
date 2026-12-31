// Which commit of each app its film shows, and the day it was filmed: filmed.json. The film scripts write it.
// The repos of the apps lie next to this one, or in the folder of the variable APPS_FOLDER.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = new URL('filmed.json', import.meta.url);
const NEXT_TO_THIS = fileURLToPath(new URL('../../../', import.meta.url));

export const APPS_FOLDER = resolve(process.env.APPS_FOLDER || NEXT_TO_THIS);
export const hasRepo = (id) => existsSync(join(APPS_FOLDER, id, '.git'));
export const readFilmed = () => JSON.parse(readFileSync(FILE, 'utf8'));

export function git(id, ...args) {
  return execFileSync('git', ['-C', join(APPS_FOLDER, id), ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
}

export function saveFilmed(ids) {
  const filmed = readFilmed();
  for (const id of ids) {
    if (hasRepo(id)) filmed[id] = { commit: git(id, 'rev-parse', 'HEAD'), day: new Date().toLocaleDateString('sv') };
    else console.log(`${id} is not in ${APPS_FOLDER}: write the commit that you filmed into scripts/films/filmed.json`);
  }
  writeFileSync(FILE, `${JSON.stringify(filmed, null, 2)}\n`);
}
