import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';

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

export { hasDsn } from './errorReporting';
export {
  assemblePage,
  parseManifest,
  reportingFiles,
  stylesheetPaths,
} from './prerender';
