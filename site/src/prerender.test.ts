import { describe, expect, it } from 'vitest';
import {
  assemblePage,
  NOT_FOUND_TITLE,
  notFoundTemplate,
  parseManifest,
  reportingFiles,
  stylesheetPaths,
  type PageParts,
} from './prerender';

const TEMPLATE = [
  '<!doctype html>',
  '<html>',
  '  <head>',
  '    <script type="module" crossorigin src="/assets/main-abc.js"></script>',
  '    <link rel="stylesheet" crossorigin href="/assets/main-abc.css">',
  '  </head>',
  '  <body>',
  '    <div id="root"></div>',
  '  </body>',
  '</html>',
].join('\n');

const STYLESHEETS = new Map([['assets/main-abc.css', ' body{margin:0} \n']]);

/**
 * Builds the page parts for a test, with the shared template and stylesheet.
 *
 * @param overrides - Parts that differ from the defaults.
 * @returns The page parts.
 */
function parts(overrides: Partial<PageParts> = {}): PageParts {
  return {
    template: TEMPLATE,
    appHtml: '<main>Hello</main>',
    stylesheets: STYLESHEETS,
    ...overrides,
  };
}

describe('assemblePage', () => {
  it('ships no script when error reporting is off', () => {
    const html = assemblePage(parts());
    expect(html).not.toContain('<script');
    expect(html).toContain('<style>body{margin:0}</style>');
    expect(html).toContain('<div id="root"><main>Hello</main></div>');
    expect(html).not.toContain('rel="stylesheet"');
  });

  it('ships only the error reporting script when one is given', () => {
    const html = assemblePage(
      parts({ reportingScript: '/assets/reporting-xyz.js' })
    );
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html).toContain(
      '<script type="module" src="/assets/reporting-xyz.js"></script>\n  </body>'
    );
    expect(html).not.toContain('main-abc.js');
  });

  it('refuses a page that still carries another script', () => {
    const template = TEMPLATE.replace(
      '</body>',
      '<script>alert(1)</script></body>'
    );
    expect(() =>
      assemblePage(
        parts({ template, reportingScript: '/assets/reporting-xyz.js' })
      )
    ).toThrow('still references a bundle');
  });

  it('refuses a template with no root to fill', () => {
    expect(() =>
      assemblePage(parts({ template: '<html><body></body></html>' }))
    ).toThrow('to fill');
  });

  it('refuses a linked stylesheet whose content was not supplied', () => {
    expect(() => assemblePage(parts({ stylesheets: new Map() }))).toThrow(
      'assets/main-abc.css'
    );
  });
});

describe('stylesheetPaths', () => {
  it('lists the linked stylesheets under dist', () => {
    expect(stylesheetPaths(TEMPLATE)).toEqual(['assets/main-abc.css']);
  });
});

describe('reportingFiles', () => {
  it('keeps the reporting entry and every chunk it loads, but not the app', () => {
    const manifest = parseManifest({
      'index.html': {
        file: 'assets/main-1.js',
        isEntry: true,
        imports: ['_shared.js'],
      },
      'src/reporting.ts': {
        file: 'assets/reporting-2.js',
        isEntry: true,
        imports: ['_shared.js'],
        dynamicImports: ['node_modules/@webbpulse/error-reporting/index.js'],
      },
      '_shared.js': { file: 'assets/shared-3.js' },
      'node_modules/@webbpulse/error-reporting/index.js': {
        file: 'assets/dist-4.js',
        isDynamicEntry: true,
        imports: ['_shared.js'],
      },
    });
    expect(reportingFiles(manifest)).toEqual([
      'assets/reporting-2.js',
      'assets/shared-3.js',
      'assets/dist-4.js',
    ]);
  });

  it('fails when the build has no reporting entry', () => {
    const manifest = parseManifest({
      'index.html': { file: 'assets/main-1.js' },
    });
    expect(() => reportingFiles(manifest)).toThrow('src/reporting.ts');
  });
});

describe('parseManifest', () => {
  it.each([
    ['a non object', []],
    ['a chunk with no file', { 'index.html': {} }],
    ['imports that are not strings', { a: { file: 'a.js', imports: [1] } }],
  ])('rejects %s', (_name, json) => {
    expect(() => parseManifest(json)).toThrow('build manifest');
  });
});

const HEAD_TEMPLATE = [
  '<!doctype html>',
  '<html>',
  '  <head>',
  '    <title>WebbPulse | Software products</title>',
  '    <link rel="canonical" href="https://webbpulse.com/" />',
  '    <meta property="og:url" content="https://webbpulse.com/" />',
  '  </head>',
  '  <body>',
  '    <div id="root"></div>',
  '  </body>',
  '</html>',
].join('\n');

describe('notFoundTemplate', () => {
  it('retitles the page and marks it noindex', () => {
    const html = notFoundTemplate(HEAD_TEMPLATE);
    expect(html).toContain(`<title>${NOT_FOUND_TITLE}</title>`);
    expect(html).toContain(
      '<meta name="robots" content="noindex" />\n  </head>'
    );
  });

  it('drops the tags that name the landing page', () => {
    const html = notFoundTemplate(HEAD_TEMPLATE);
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('og:url');
    expect(html).toContain('<div id="root"></div>');
  });

  it('refuses a template with no title', () => {
    expect(() =>
      notFoundTemplate(HEAD_TEMPLATE.replace(/<title>.*<\/title>/, ''))
    ).toThrow('no <title>');
  });

  it('refuses a template with no canonical link', () => {
    expect(() =>
      notFoundTemplate(HEAD_TEMPLATE.replace(/<link rel="canonical"[^>]*>/, ''))
    ).toThrow('no canonical link');
  });
});
