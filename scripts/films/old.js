// Says for each project of the front page how often the look of the app changed since its film: npm run films:old
// It only warns, and asks nothing from the network.
import { projects } from '../../site/black-print/js/projects.js';
import { APPS_FOLDER, git, hasRepo } from '../repos.js';
import { readFilmed } from './filmed.js';

// What a film shows of each app: the files and folders of its look. Tests do not count.
const APPS = {
  meanwhile: {
    command: 'film:meanwhile',
    look: ['index.html', 'public/globe', 'src/globe', 'src/screen', 'src/page.css'],
  },
  chorelog: { command: 'film:apps', look: ['frontend/index.html', 'frontend/src'] },
  'pull-the-lever': { command: 'film:apps', look: ['client/index.html', 'client/public', 'client/src'] },
  'chef-sloth': { command: 'film:apps', look: ['index.html', 'public', 'src', 'recipes/pictures'] },
};

const filmed = readFilmed();

function describeFilm(id) {
  if (!APPS[id]) return 'add its command and the paths of its look to APPS in scripts/films/old.js';
  const { command, look } = APPS[id];
  if (!filmed[id]) return `scripts/films/filmed.json does not say when it was filmed: npm run ${command}`;
  if (!hasRepo(id)) return `not checked, there is no ${id} in ${APPS_FOLDER} (another folder: APPS_FOLDER)`;

  const { commit, day } = filmed[id];
  const date = new Date(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  let changes;
  try {
    changes = Number(git(id, 'rev-list', '--count', `${commit}..HEAD`, '--', ...look, ':(exclude)*.test.*'));
  } catch {
    return `not checked, its repo does not know the commit ${commit.slice(0, 7)} of its film from ${date}`;
  }
  if (!changes) return `its film is from ${date}, and its look is still the same`;
  return `its film is from ${date}, ${changes} ${changes === 1 ? 'change' : 'changes'} of its look since then: npm run ${command}`;
}

for (const { id, name } of projects) console.log(`${name}: ${describeFilm(id)}`);
