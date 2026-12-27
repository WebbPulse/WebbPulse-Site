import { SiteFooter, SiteHeader } from './SiteChrome';

/**
 * The page CloudFront serves, with a 404 status, for any address the site
 * has no file for.
 *
 * @returns The whole page.
 */
export default function NotFound() {
  return (
    <>
      <SiteHeader sectionBase="/" />
      <main id="main">
        <section className="hero wrap" aria-labelledby="not-found-title">
          <p className="eyebrow">404</p>
          <h1 id="not-found-title">Page not found</h1>
          <p className="lede">There is nothing at this address.</p>
          <a className="text-link" href="/">
            Go to the WebbPulse home page<span aria-hidden="true"> →</span>
          </a>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
