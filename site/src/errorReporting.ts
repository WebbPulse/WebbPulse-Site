import type {
  ErrorReporter,
  ErrorReporterOptions,
} from '@webbpulse/error-reporting';

/**
 * The build-time variables that configure browser error reporting. Vite bakes
 * each one into the client bundle; any of them may be absent.
 */
export interface ErrorReportingEnv {
  /** The Spanwake DSN. Absent, empty or blank keeps reporting off. */
  readonly VITE_ERROR_REPORTING_DSN?: string | undefined;
  /** The deploy environment the bundle was built for, `staging` or `production`. */
  readonly VITE_DEPLOY_ENVIRONMENT?: string | undefined;
  /** The commit SHA the bundle was built from. */
  readonly VITE_RELEASE?: string | undefined;
}

/** The part of `@webbpulse/error-reporting` the Site uses. */
export interface ErrorReportingModule {
  /** Initializes the Sentry SDK against the given DSN. */
  readonly initErrorReporter: (options: ErrorReporterOptions) => ErrorReporter;
}

/** Loads the error reporting package, which carries the Sentry SDK. */
export type ErrorReportingLoader = () => Promise<ErrorReportingModule>;

/**
 * Loads the error reporting package as its own chunk, so the Sentry SDK is
 * only downloaded by builds that set a DSN.
 *
 * @returns The package's module.
 */
const loadErrorReporting: ErrorReportingLoader = () =>
  import('@webbpulse/error-reporting');

/**
 * Says whether a DSN turns error reporting on: it must be present and not
 * blank.
 *
 * @param dsn - The DSN from the build-time environment.
 * @returns Whether reporting is on.
 */
export function hasDsn(dsn: string | undefined): dsn is string {
  return dsn !== undefined && dsn.trim() !== '';
}

/**
 * Turns on browser error reporting to the Observability product when a DSN
 * was set at build time. With no DSN the package is never loaded and the
 * Sentry SDK is never initialized. Tracing stays off.
 *
 * @param env - The build-time variables, normally `import.meta.env`.
 * @param load - Loads the error reporting package; defaults to a lazy import.
 * @returns The started reporter, or `undefined` when reporting is off.
 */
export async function startErrorReporting(
  env: ErrorReportingEnv,
  load: ErrorReportingLoader = loadErrorReporting
): Promise<ErrorReporter | undefined> {
  const dsn = env.VITE_ERROR_REPORTING_DSN;
  if (!hasDsn(dsn)) {
    return undefined;
  }
  const { initErrorReporter } = await load();
  return initErrorReporter({
    dsn: dsn.trim(),
    environment: env.VITE_DEPLOY_ENVIRONMENT,
    release: env.VITE_RELEASE,
  });
}
