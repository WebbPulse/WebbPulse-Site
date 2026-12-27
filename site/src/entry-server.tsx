import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import NotFound from './NotFound';

/**
 * Render the page to static HTML for the build-time prerender.
 *
 * @returns The page markup.
 */
export function render(): string {
  return renderToString(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

/**
 * Render the not-found page to static HTML for the build-time prerender.
 *
 * @returns The page markup.
 */
export function renderNotFound(): string {
  return renderToString(
    <StrictMode>
      <NotFound />
    </StrictMode>
  );
}

export { hasDsn } from './errorReporting';
export {
  assemblePage,
  notFoundTemplate,
  parseManifest,
  reportingFiles,
  stylesheetPaths,
} from './prerender';
