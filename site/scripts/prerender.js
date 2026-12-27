/**
 * Render the page to HTML at build time and write it into dist/index.html,
 * and the not-found page into dist/404.html, which CloudFront serves with a
 * 404 status for any missing key.
 * The page has no interactive parts, so the client bundle is dropped and the
 * stylesheet is inlined: the site ships as one HTML file plus static assets.
 * When VITE_ERROR_REPORTING_DSN is set, the small error reporting entry and
 * the chunks it loads are kept, and the page gets that one script tag.
 */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = `${root}dist`;
const ssrDir = `${root}dist-ssr`;
const indexPath = `${dist}/index.html`;
const notFoundPath = `${dist}/404.html`;
const manifestDir = `${dist}/.vite`;

const {
  assemblePage,
  hasDsn,
  notFoundTemplate,
  parseManifest,
  render,
  renderNotFound,
  reportingFiles,
  stylesheetPaths,
} = await import(`${ssrDir}/entry-server.js`);
const template = await readFile(indexPath, 'utf8');

const stylesheets = new Map();
for (const path of stylesheetPaths(template)) {
  stylesheets.set(path, await readFile(`${dist}/${path}`, 'utf8'));
}

const env = loadEnv('production', root, 'VITE_');
const kept = new Set();
if (hasDsn(env.VITE_ERROR_REPORTING_DSN)) {
  const manifest = parseManifest(
    JSON.parse(await readFile(`${manifestDir}/manifest.json`, 'utf8'))
  );
  for (const file of reportingFiles(manifest)) {
    kept.add(file);
  }
}
const [reportingEntry] = kept;

const reportingScript =
  reportingEntry === undefined ? undefined : `/${reportingEntry}`;
const html = assemblePage({
  template,
  appHtml: render(),
  stylesheets,
  reportingScript,
});
const notFoundHtml = assemblePage({
  template: notFoundTemplate(template),
  appHtml: renderNotFound(),
  stylesheets,
  reportingScript,
});

await writeFile(indexPath, html);
await writeFile(notFoundPath, notFoundHtml);
for (const name of await readdir(`${dist}/assets`)) {
  const isBundle = name.endsWith('.js') || name.endsWith('.css');
  if (isBundle && !kept.has(`assets/${name}`)) {
    await rm(`${dist}/assets/${name}`);
  }
}
if ((await readdir(`${dist}/assets`)).length === 0) {
  await rm(`${dist}/assets`, { recursive: true });
}
await rm(manifestDir, { recursive: true, force: true });
await rm(ssrDir, { recursive: true, force: true });
console.log(
  kept.size === 0
    ? 'Prerendered dist/index.html and dist/404.html'
    : `Prerendered dist/index.html and dist/404.html with error reporting (${kept.size} files)`
);
