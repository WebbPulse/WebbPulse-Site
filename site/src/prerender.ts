/**
 * Build-time assembly of the prerendered page. `scripts/prerender.js` does the
 * file system work and calls these through the SSR bundle.
 *
 * @module
 */

/** The manifest key of the error reporting entry, its source path. */
export const REPORTING_ENTRY = 'src/reporting.ts';

/** One chunk of the Vite build manifest, reduced to what the prerender reads. */
export interface ManifestChunk {
  /** The emitted file, relative to the output directory. */
  readonly file: string;
  /** Manifest keys of the chunks this one imports statically. */
  readonly imports: readonly string[];
  /** Manifest keys of the chunks this one imports dynamically. */
  readonly dynamicImports: readonly string[];
}

/** The Vite build manifest, keyed by source path or chunk name. */
export type Manifest = ReadonlyMap<string, ManifestChunk>;

/** What {@link assemblePage} turns the built `index.html` into. */
export interface PageParts {
  /** The `index.html` Vite emitted. */
  readonly template: string;
  /** The app rendered to HTML. */
  readonly appHtml: string;
  /** The content of each linked stylesheet, keyed by its path under `dist`. */
  readonly stylesheets: ReadonlyMap<string, string>;
  /**
   * The public path of the error reporting script, such as
   * `/assets/reporting-abc.js`. Absent ships no script at all.
   */
  readonly reportingScript?: string | undefined;
}

const ROOT_PLACEHOLDER = '<div id="root"></div>';
const MODULE_SCRIPT_TAG = /\s*<script type="module"[^>]*><\/script>/g;
const STYLESHEET_TAG =
  /<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/g;

/**
 * Lists the stylesheets the built page links, so they can be read and inlined.
 *
 * @param template - The `index.html` Vite emitted.
 * @returns Each stylesheet's path under `dist`, in document order.
 */
export function stylesheetPaths(template: string): string[] {
  return [...template.matchAll(STYLESHEET_TAG)].flatMap(([, path]) =>
    path === undefined ? [] : [path]
  );
}

/**
 * Builds the shipped page: drops the client bundle, inlines the stylesheets,
 * fills the root with the prerendered app, and adds the error reporting script
 * only when one is given.
 *
 * @param parts - The template, rendered app, stylesheets and optional script.
 * @returns The finished `index.html`.
 * @throws Error when the template has no root placeholder, a stylesheet was
 *   not supplied, or any other script or stylesheet link is left over.
 */
export function assemblePage(parts: PageParts): string {
  const { template, appHtml, stylesheets, reportingScript } = parts;
  if (!template.includes(ROOT_PLACEHOLDER)) {
    throw new Error(`dist/index.html has no ${ROOT_PLACEHOLDER} to fill`);
  }
  let html = template.replace(MODULE_SCRIPT_TAG, '');
  html = html.replace(STYLESHEET_TAG, (_tag: string, path: string) => {
    const css = stylesheets.get(path);
    if (css === undefined) {
      throw new Error(`No content was supplied for the stylesheet ${path}`);
    }
    return `<style>${css.trim()}</style>`;
  });
  html = html.replace(
    ROOT_PLACEHOLDER,
    () => `<div id="root">${appHtml}</div>`
  );
  if (html.includes('<script') || html.includes('rel="stylesheet"')) {
    throw new Error(
      'dist/index.html still references a bundle after prerendering'
    );
  }
  if (reportingScript === undefined) {
    return html;
  }
  return html.replace(
    '</body>',
    () =>
      `  <script type="module" src="${reportingScript}"></script>\n  </body>`
  );
}

/** The document title of the not-found page. */
export const NOT_FOUND_TITLE = 'Page not found | WebbPulse';

const TITLE_TAG = /<title>[^<]*<\/title>/;
const CANONICAL_TAG = /\s*<link\s+rel="canonical"[^>]*>/;
const OG_URL_TAG = /\s*<meta\s+property="og:url"[^>]*>/;

/**
 * Turns the landing page's template into the not-found page's: retitles it,
 * drops the canonical and og:url tags that name the landing page, and marks it
 * noindex, so the page CloudFront serves for a 404 is never indexed as home.
 *
 * @param template - The `index.html` Vite emitted.
 * @returns The template for `404.html`, ready for {@link assemblePage}.
 * @throws Error when the template has no title or no canonical link to
 *   replace.
 */
export function notFoundTemplate(template: string): string {
  if (!TITLE_TAG.test(template)) {
    throw new Error('dist/index.html has no <title> to replace');
  }
  if (!CANONICAL_TAG.test(template)) {
    throw new Error('dist/index.html has no canonical link to drop');
  }
  return template
    .replace(TITLE_TAG, () => `<title>${NOT_FOUND_TITLE}</title>`)
    .replace(CANONICAL_TAG, '')
    .replace(OG_URL_TAG, '')
    .replace(
      '</head>',
      () => '  <meta name="robots" content="noindex" />\n  </head>'
    );
}

/**
 * Lists every file the error reporting entry loads: the entry itself and each
 * chunk it imports, statically or dynamically, transitively.
 *
 * @param manifest - The Vite build manifest.
 * @returns The files to keep, relative to `dist`, entry first.
 * @throws Error when the manifest has no error reporting entry or names a
 *   chunk it does not contain.
 */
export function reportingFiles(manifest: Manifest): string[] {
  const files: string[] = [];
  const seen = new Set<string>();
  const pending = [REPORTING_ENTRY];
  for (let key = pending.shift(); key !== undefined; key = pending.shift()) {
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const chunk = manifest.get(key);
    if (chunk === undefined) {
      throw new Error(`The build manifest has no chunk ${key}`);
    }
    files.push(chunk.file);
    pending.push(...chunk.imports, ...chunk.dynamicImports);
  }
  return files;
}

/**
 * Reads a string array field of a manifest chunk, which Vite omits when empty.
 *
 * @param value - The field's parsed JSON value.
 * @param where - The chunk and field, for the error message.
 * @returns The strings, or an empty array when the field is absent.
 * @throws Error when the field is present but not an array of strings.
 */
function stringList(value: unknown, where: string): string[] {
  if (value === undefined) {
    return [];
  }
  if (
    !Array.isArray(value) ||
    !value.every((item): item is string => typeof item === 'string')
  ) {
    throw new Error(`The build manifest's ${where} is not a list of strings`);
  }
  return value;
}

/**
 * Validates the parsed `.vite/manifest.json`.
 *
 * @param json - The parsed manifest.
 * @returns The manifest, reduced to the fields the prerender reads.
 * @throws Error when the manifest does not have Vite's shape.
 */
export function parseManifest(json: unknown): Manifest {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    throw new Error('The build manifest is not a JSON object');
  }
  const manifest = new Map<string, ManifestChunk>();
  const entries: [string, unknown][] = Object.entries(json);
  for (const [key, chunk] of entries) {
    if (typeof chunk !== 'object' || chunk === null) {
      throw new Error(`The build manifest's ${key} is not an object`);
    }
    const file: unknown = 'file' in chunk ? chunk.file : undefined;
    if (typeof file !== 'string') {
      throw new Error(`The build manifest's ${key} has no file`);
    }
    manifest.set(key, {
      file,
      imports: stringList(
        'imports' in chunk ? chunk.imports : undefined,
        `${key}.imports`
      ),
      dynamicImports: stringList(
        'dynamicImports' in chunk ? chunk.dynamicImports : undefined,
        `${key}.dynamicImports`
      ),
    });
  }
  return manifest;
}
