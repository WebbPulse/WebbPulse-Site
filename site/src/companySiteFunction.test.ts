/**
 * Covers the company site's own CloudFront viewer-request function: its www to
 * apex and portfolio-path redirects must carry the query string CloudFront hands
 * over, already percent-encoded, without encoding it a second time (PLAT-928).
 */
import { describe, expect, it } from 'vitest';
import template from '../../terraform/company_site_functions/app_handler.js.tftpl?raw';

/** A CloudFront Functions query string entry, as the viewer-request event carries it. */
interface QueryEntry {
  value: string;
  multiValue?: { value: string }[];
}

/** The subset of a CloudFront Functions viewer-request event the handler reads. */
interface ViewerRequestEvent {
  request: {
    uri: string;
    method: string;
    querystring: Record<string, QueryEntry>;
    headers: Record<string, { value: string }>;
  };
}

/** The redirect response the handler returns. */
interface RedirectResponse {
  statusCode: number;
  headers: { location: { value: string } };
}

/** The rendered template's viewer-request handler. */
type AppHandler = (event: ViewerRequestEvent) => RedirectResponse;

/**
 * Narrows an evaluated value to the handler function.
 *
 * @param value - The value the rendered template returned.
 * @returns Whether the value is callable.
 */
function isAppHandler(value: unknown): value is AppHandler {
  return typeof value === 'function';
}

/**
 * Renders the template the way Terraform does for webbpulse.com and loads its
 * appHandler.
 *
 * @returns The rendered appHandler function.
 * @throws Error when a template directive is left unresolved or no handler loads.
 */
function loadAppHandler(): AppHandler {
  const source = template
    .replaceAll(
      '${jsonencode(portfolio_paths)}',
      JSON.stringify(['/blog', '/privacy'])
    )
    .replaceAll('${www_host}', 'www.webbpulse.com')
    .replaceAll('${canonical_host}', 'webbpulse.com')
    .replaceAll('${portfolio_host}', 'portfolio.webbpulse.com');
  if (/[$%]\{/.test(source)) {
    throw new Error('every template directive must be resolved');
  }
  const evaluate: (code: string) => unknown = globalThis.eval;
  const loaded = evaluate(
    `(function () {\n${source}\nreturn appHandler;\n})()`
  );
  if (!isAppHandler(loaded)) {
    throw new Error('the rendered template must define appHandler');
  }
  return loaded;
}

/**
 * Builds a viewer-request event for a host, path and query string.
 *
 * @param host - The Host header value.
 * @param uri - The request path.
 * @param querystring - The query string entries, percent-encoded as CloudFront gives them.
 * @returns The viewer-request event.
 */
function viewerRequest(
  host: string,
  uri: string,
  querystring: Record<string, QueryEntry>
): ViewerRequestEvent {
  return {
    request: {
      uri,
      method: 'GET',
      querystring,
      headers: { host: { value: host } },
    },
  };
}

describe('company site viewer-request function', () => {
  const appHandler = loadAppHandler();

  it('keeps an encoded value byte for byte on the www to apex redirect', () => {
    const response = appHandler(
      viewerRequest('www.webbpulse.com', '/x', { u: { value: 'a%3Ab' } })
    );
    expect(response.statusCode).toBe(301);
    expect(response.headers.location.value).toBe(
      'https://webbpulse.com/x?u=a%3Ab'
    );
  });

  it('preserves every value of a multi-value parameter', () => {
    const response = appHandler(
      viewerRequest('www.webbpulse.com', '/', {
        r: { value: '1', multiValue: [{ value: '1' }, { value: 'a%20b' }] },
      })
    );
    expect(response.headers.location.value).toBe(
      'https://webbpulse.com/?r=1&r=a%20b'
    );
  });

  it('keeps an encoded query on the portfolio path redirect', () => {
    const response = appHandler(
      viewerRequest('webbpulse.com', '/blog/post', {
        next: { value: '%2Fa%3Fb%3D1' },
      })
    );
    expect(response.statusCode).toBe(301);
    expect(response.headers.location.value).toBe(
      'https://portfolio.webbpulse.com/blog/post?next=%2Fa%3Fb%3D1'
    );
  });
});
