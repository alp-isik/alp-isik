// The website with the apps in it: scripts/apps/assemble.js takes them from a stand-in for GitHub Pages, never from the live one.
import { execFile, execFileSync } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import { APPS, PACKED } from '../scripts/apps/list.js';

const run = promisify(execFile);
let pages;
let server;
let address;

// The own page of an app: one packed file with all others in it.
function putOnline(app, files) {
  const built = join(pages, `${app}-built`);
  mkdirSync(built, { recursive: true });
  mkdirSync(join(pages, app), { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(join(built, name), text);
  execFileSync('tar', ['-czf', `../${app}/${PACKED}`, '.'], { cwd: built });
}

async function assemble(folder, ...options) {
  const said = join(pages, 'said.txt');
  writeFileSync(said, '');
  const env = { ...process.env, APPS_FROM: address, GITHUB_OUTPUT: said };
  await run(process.execPath, ['scripts/apps/assemble.js', folder, ...options], { env });
  return readFileSync(said, 'utf8').trim();
}

test.beforeEach(async () => {
  pages = test.info().outputPath('pages');
  mkdirSync(pages, { recursive: true });
  for (const app of APPS) putOnline(app, { 'index.html': `The app ${app}` });
  server = createServer((request, response) => {
    const path = join(pages, request.url.split('?')[0]);
    if (!existsSync(path)) return response.writeHead(404).end();
    const { mtimeMs, size } = statSync(path);
    response.writeHead(200, { ETag: `W/"${mtimeMs}-${size}"` });
    if (request.method === 'HEAD') response.end();
    else createReadStream(path).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  address = `http://127.0.0.1:${server.address().port}`;
});

test.afterEach(() => new Promise((resolve) => server.close(resolve)));

test('each app stands in its folder next to the front page', async () => {
  const whole = test.info().outputPath('whole');
  expect(await assemble(whole, '--live=')).toBe('is-new=true');
  for (const app of APPS) {
    expect(readFileSync(join(whole, app, 'index.html'), 'utf8')).toBe(`The app ${app}`);
    expect(existsSync(join(whole, app, PACKED))).toBe(false);
  }
  expect(readFileSync(join(whole, 'index.html'), 'utf8')).toBe(readFileSync('site/index.html', 'utf8'));
});

test('an app that does not answer, or has no first page, stops the deploy', async () => {
  address += '/nothing-here';
  await expect(assemble(test.info().outputPath('no-answer'))).rejects.toThrow(/answers 404/);
  address = address.replace('/nothing-here', '');
  mkdirSync(join(pages, 'empty'));
  execFileSync('tar', ['-czf', `../${APPS[0]}/${PACKED}`, '.'], { cwd: join(pages, 'empty') });
  await expect(assemble(test.info().outputPath('no-page'))).rejects.toThrow(/has no index.html/);
});

test('a run by the clock makes the website only when an app is new', async () => {
  await assemble(join(pages, 'live'));
  expect(await assemble(test.info().outputPath('same'), `--live=${address}/live`)).toBe('is-new=false');
  expect(existsSync(test.info().outputPath('same'))).toBe(false);
  putOnline(APPS[0], { 'index.html': 'A newer app' });
  expect(await assemble(test.info().outputPath('newer'), `--live=${address}/live`)).toBe('is-new=true');
});

test('no folder of the site has the name of an app', () => {
  for (const app of APPS) expect(existsSync(join('site', app))).toBe(false);
});

test('a wrong address in an app shows the page that the app has for it', async ({ page }) => {
  await page.route('**/chef-sloth/404.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>App</title><h1>No such recipe</h1>' }),
  );
  await page.goto('/chef-sloth/no-such-recipe/?servings=2');
  await expect(page.getByRole('heading', { name: 'No such recipe' })).toBeVisible();
  await expect(page).toHaveURL('/chef-sloth/no-such-recipe/?servings=2');
});

test('a wrong address anywhere else shows the page of the site', async ({ page }) => {
  for (const wrong of ['/no-such-page', '/meanwhile/no-such-page']) {
    const answer = await page.goto(wrong);
    expect(answer.status()).toBe(404);
    await expect(page.getByRole('heading', { name: 'There is no page here' })).toBeVisible();
  }
});
