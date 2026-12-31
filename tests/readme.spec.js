// README.md and the front page show the same projects, with the same links and the same numbers.
import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { projects } from '../site/black-print/js/projects.js';

const PAGE = 'site/black-print/js/projects.js';
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const [top, rest] = readme.split('\n## Projects\n');

// Each project: "### Name", its text, and links such as [Code](https://...).
const sections = rest
  .split('\n## ')[0]
  .split('\n### ')
  .slice(1)
  .map((text) => ({
    name: text.split('\n')[0].trim(),
    links: { code: getLink(text, 'Code'), live: getLink(text, 'Open it live') },
  }));
// The short list on the top: "- **[Name](https://...)**: ..."
const shortList = [...top.matchAll(/^- \*\*\[(.+?)\]\((.+?)\)\*\*/gm)].map(([, name, link]) => ({ name, link }));

// The numbers that both give, each with the words around it.
const NUMBERS = [
  {
    what: 'API tests of ChoreLog',
    inReadme: /more than ([\d,]+) API tests/g,
    onPage: /more than ([\d,]+) tests of the server/g,
  },
];

function getLink(text, words) {
  return text.match(new RegExp(`\\[${words}\\]\\((.+?)\\)`))?.[1];
}

const findByName = (list, name) => list.find((one) => one.name === name);
const getNumbers = (text, pattern) => [...text.matchAll(pattern)].map(([, number]) => number);

function failWith(problems) {
  if (problems.length) throw new Error(`\n${problems.map((problem) => `- ${problem}`).join('\n')}\n`);
}

test('the README and the front page show the same projects', () => {
  const problems = [];
  for (const name of new Set([...sections, ...shortList, ...projects].map((one) => one.name))) {
    if (!findByName(projects, name)) {
      problems.push(`${name} is in README.md, but not on the front page. Add an entry with this name to ${PAGE}.`);
    }
    if (!findByName(sections, name)) {
      problems.push(`${name} has no part of its own in README.md. Add "### ${name}" under "## Projects".`);
    }
    if (!findByName(shortList, name)) {
      problems.push(`${name} is not in the short list on the top of README.md. Add "- **[${name}](its link)**: ...".`);
    }
  }
  failWith(problems);
});

test('the README and the front page give the same links', () => {
  const problems = [];
  for (const { name, links } of projects) {
    const section = findByName(sections, name);
    for (const [kind, words] of [
      ['code', 'Code'],
      ['live', 'Open it live'],
    ]) {
      const wanted = links[kind];
      const given = section?.links[kind];
      if (!section || wanted === given) continue;
      if (!given) problems.push(`${name}: add [${words}](${wanted}) to its part of README.md. The front page has it.`);
      else if (!wanted)
        problems.push(`${name}: add links.${kind} '${given}' to its entry in ${PAGE}. README.md has it.`);
      else
        problems.push(`${name}: "${words}" leads to ${given} in README.md, but links.${kind} in ${PAGE} is ${wanted}.`);
    }
    const short = findByName(shortList, name);
    const first = links.live ?? links.code;
    if (short && short.link !== first) {
      problems.push(
        `${name}: in the short list on the top of README.md, link its name to ${first}, not to ${short.link}.`,
      );
    }
  }
  failWith(problems);
});

test('the README and the front page give the same numbers', () => {
  const page = JSON.stringify(projects);
  const problems = [];
  for (const { what, inReadme, onPage } of NUMBERS) {
    const readmeNumbers = getNumbers(readme, inReadme);
    const pageNumbers = getNumbers(page, onPage);
    if (!readmeNumbers.length || !pageNumbers.length) {
      const place = readmeNumbers.length ? PAGE : 'README.md';
      problems.push(`${what}: the number is not found in ${place}. New words there? Then change NUMBERS in this test.`);
    } else if (new Set([...readmeNumbers, ...pageNumbers]).size > 1) {
      problems.push(
        `${what}: README.md says ${readmeNumbers.join(' and ')}, ${PAGE} says ${pageNumbers.join(' and ')}. Give the same number everywhere.`,
      );
    }
  }
  failWith(problems);
});
