import { PulseMark } from './PulseMark';

/** The landing page sections the header links to, in display order. */
const SECTIONS = [
  { id: 'products', label: 'Products' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
] as const;

/**
 * The site header: the skip link, the wordmark and the section links.
 *
 * @param props - The component props.
 * @param props.sectionBase - Prefix for each section link: empty on the
 *   landing page itself, `/` on any other page so the links lead back to it.
 * @returns The skip link and the header.
 */
export function SiteHeader({ sectionBase }: { sectionBase: '' | '/' }) {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <div className="wrap header-row">
          <a className="wordmark" href="/" aria-label="WebbPulse home">
            <PulseMark className="wordmark-mark" />
            <span>WebbPulse</span>
          </a>
          <nav aria-label="Sections">
            <ul className="nav-list">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={`${sectionBase}#${section.id}`}>{section.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}

/**
 * The site footer.
 *
 * @returns The footer.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-row">
        <span className="wordmark small">
          <PulseMark className="wordmark-mark" />
          <span>WebbPulse</span>
        </span>
        <span>© WebbPulse</span>
      </div>
    </footer>
  );
}
