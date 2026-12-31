// The apps that stand in a folder of the site, such as /meanwhile/. The name is that of the repo and of the folder.
// Each repo builds and checks its app itself, and puts all built files in one packed file, built.tar.gz, on its own page.
export const APPS = ['meanwhile', 'chef-sloth'];
export const PACKED = 'built.tar.gz';
// APPS_FROM: another place than GitHub Pages, for the tests.
export const FROM = process.env.APPS_FROM || 'https://alp-isik.github.io';
