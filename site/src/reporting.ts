/**
 * The Site's only client script. The page itself is prerendered static HTML,
 * so this entry neither imports the app nor hydrates React; it only starts
 * browser error reporting. The prerender step ships it only when a DSN was set
 * at build time.
 *
 * @module
 */
import { startErrorReporting } from './errorReporting';

void startErrorReporting(import.meta.env);
