// The lines of code on the front page are those of the apps, and their links work. The check itself: scripts/code-lines.js.
import { expect, test } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { projects } from '../site/black-print/js/projects.js';
import { APPS_FOLDER, hasRepo } from '../scripts/repos.js';

const SCRIPT = fileURLToPath(new URL('../scripts/code-lines.js', import.meta.url));

test('each piece of code is the same as in its file on GitHub', () => {
  const missing = projects.filter(({ id }) => !hasRepo(id)).map(({ id }) => id);
  if (missing.length) console.log(`The code of ${missing.join(', ')} is not checked: not in ${APPS_FOLDER}`);
  test.skip(missing.length === projects.length, 'the repos of the apps are not on this computer');

  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  expect(status, stdout + stderr).toBe(0);
});
