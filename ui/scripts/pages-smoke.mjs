#!/usr/bin/env node
// Browser smoke test of the built app (run `npm run build` first): opens every page of a fresh workspace and walks
// the way from the start page to a saved project. Fails on any console error or uncaught exception.
// It needs no corpus data; the full user story with a corpus is scripts/e2e-smoke.mjs.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROUTES = ['docs', 'docs/table', 'docs/about', 'setup', 'start', 'manuscripts', 'manuscripts/images',
    'manuscripts/corpus', 'projects', 'projects/new', 'projects/all', 'patterns', 'patterns/corpus', 'annotations',
    'ommr', 'workspace', 'workspace/share', 'workspace/storage', 'workspace/contents', 'settings', 'settings/fields',
    'polygons', 'public', 'public/table', 'tools/neuma'];

const server = await preview({ logLevel: 'error', preview: { port: 4317, strictPort: true } });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const problems = [];
let where = 'start';
page.on('console', (m) => { if (m.type() === 'error') problems.push(`${where}: ${m.text()}`); });
page.on('pageerror', (e) => problems.push(`${where}: ${e.message}`));

try {
    await page.goto(`${base}#/setup`);
    await page.getByText('Continue without a folder').click();

    for (const route of ROUTES) {
        where = route;
        await page.goto(`${base}#/${route}`);
        await page.waitForLoadState('networkidle');
        assert.notEqual((await page.locator('#app').innerText()).trim(), '', `${route} renders nothing`);
    }

    where = 'new project';
    await page.goto(`${base}#/projects/new`);
    await page.getByRole('button', { name: 'Next' }).click();
    await page.locator('#w-source').fill('Test 1');
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('radio', { name: /IIIF page images/ }).click();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('radio', { name: /Lines, then signs/ }).click();
    await page.getByRole('button', { name: /Create project/ }).click();
    await page.waitForSelector('.pt--choose');
    await page.reload();
    await page.waitForSelector('.pt--choose');
} catch (error) {
    problems.push(`${where}: ${error.message}`);
} finally {
    await browser.close();
    await server.close();
}

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(`OK: ${ROUTES.length} pages and a new project`);
