// Checks the lines of code that the front page shows: npm run code:check
// "Read it on GitHub" opens a file at the `commit` of its project, so that commit must be on GitHub, and the file must have
// the same text at the same lines. It reads the repos on this computer, and asks nothing from the network.
import { projects } from '../site/black-print/js/projects.js';
import { APPS_FOLDER, git, hasRepo } from './repos.js';

// A commit of an older history can still be in the repo here, while GitHub does not have it any more.
function isOnGitHub(id, commit) {
  try {
    git(id, 'merge-base', '--is-ancestor', commit, 'origin/main');
    return true;
  } catch {
    return false;
  }
}

// Says what is wrong with one piece of code, or nothing.
function findFault(id, commit, { file, from, text }) {
  let lines;
  try {
    lines = git(id, 'show', `${commit}:${file}`).split('\n');
  } catch {
    return 'there is no such file at this commit';
  }
  const shown = text.split('\n');
  const wrong = shown.findIndex((line, index) => line !== lines[from - 1 + index]);
  if (wrong === -1) return null;
  return `line ${from + wrong} is not the same\n    on the page:  ${shown[wrong]}\n    in the file:  ${lines[from - 1 + wrong] ?? '(the file ends before it)'}`;
}

let faults = 0;
function tellFault(words) {
  faults += 1;
  console.log(`WRONG  ${words}`);
}

for (const { id, name, commit, layers } of projects) {
  const codes = layers.flatMap(({ code }) => code ?? []);
  if (!codes.length) continue;
  if (!hasRepo(id)) {
    console.log(`not checked  ${name}: there is no ${id} in ${APPS_FOLDER} (another folder: APPS_FOLDER)`);
    continue;
  }
  if (!isOnGitHub(id, commit)) {
    tellFault(`${name}: its commit ${commit.slice(0, 7)} is not on origin/main, so its links to GitHub are dead`);
    continue;
  }
  for (const code of codes) {
    const place = `${name}, ${code.part}: ${code.file}, line ${code.from}`;
    const fault = findFault(id, commit, code);
    if (fault) tellFault(`${place}: ${fault}`);
    else console.log(`same   ${place}`);
  }
}

if (faults) {
  console.log('Correct `commit`, `from` and `text` in site/black-print/js/projects.js.');
  process.exitCode = 1;
}
