// The repos of the apps on this computer. They lie next to this one, or in the folder of the variable APPS_FOLDER.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const NEXT_TO_THIS = fileURLToPath(new URL('../../', import.meta.url));

export const APPS_FOLDER = resolve(process.env.APPS_FOLDER || NEXT_TO_THIS);
export const hasRepo = (id) => existsSync(join(APPS_FOLDER, id, '.git'));

// Only the end is trimmed: the first lines of a file keep their numbers.
export function git(id, ...args) {
  return execFileSync('git', ['-C', join(APPS_FOLDER, id), ...args], { encoding: 'utf8', stdio: 'pipe' }).trimEnd();
}
