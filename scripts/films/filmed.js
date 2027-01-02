// Which commit of each app its film shows, and the day it was filmed: filmed.json. The film scripts write it.
import { readFileSync, writeFileSync } from 'node:fs';
import { APPS_FOLDER, git, hasRepo } from '../repos.js';

const FILE = new URL('filmed.json', import.meta.url);

export const readFilmed = () => JSON.parse(readFileSync(FILE, 'utf8'));

export function saveFilmed(ids) {
  const filmed = readFilmed();
  for (const id of ids) {
    if (hasRepo(id)) filmed[id] = { commit: git(id, 'rev-parse', 'HEAD'), day: new Date().toLocaleDateString('sv') };
    else console.log(`${id} is not in ${APPS_FOLDER}: write the commit that you filmed into scripts/films/filmed.json`);
  }
  writeFileSync(FILE, `${JSON.stringify(filmed, null, 2)}\n`);
}
