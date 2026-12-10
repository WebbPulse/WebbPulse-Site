import { describe, expect, it, vi, type Mock } from 'vitest';
import type {
  ErrorReporter,
  ErrorReporterOptions,
} from '@webbpulse/error-reporting';
import {
  hasDsn,
  startErrorReporting,
  type ErrorReportingLoader,
} from './errorReporting';

const ENABLED: ErrorReporter = { enabled: true, captureError: () => undefined };

type InitErrorReporter = (options: ErrorReporterOptions) => ErrorReporter;

/**
 * Builds a loader whose `initErrorReporter` records the options it receives.
 *
 * @returns The loader spy and the spy standing in for `initErrorReporter`.
 */
function fakeLoader(): {
  load: Mock<ErrorReportingLoader>;
  init: Mock<InitErrorReporter>;
} {
  const init = vi.fn<InitErrorReporter>(() => ENABLED);
  const load = vi.fn<ErrorReportingLoader>(() =>
    Promise.resolve({ initErrorReporter: init })
  );
  return { load, init };
}

describe('startErrorReporting', () => {
  it('does not load or initialize the reporter when no DSN was set', async () => {
    const { load, init } = fakeLoader();
    const reporter = await startErrorReporting(
      { VITE_DEPLOY_ENVIRONMENT: 'staging', VITE_RELEASE: 'abc123' },
      load
    );
    expect(reporter).toBeUndefined();
    expect(load).not.toHaveBeenCalled();
    expect(init).not.toHaveBeenCalled();
  });

  it('does not load the reporter when the DSN is blank', async () => {
    const { load } = fakeLoader();
    const reporter = await startErrorReporting(
      { VITE_ERROR_REPORTING_DSN: '  ' },
      load
    );
    expect(reporter).toBeUndefined();
    expect(load).not.toHaveBeenCalled();
  });

  it('initializes the reporter with the DSN, environment and release', async () => {
    const { load, init } = fakeLoader();
    const reporter = await startErrorReporting(
      {
        VITE_ERROR_REPORTING_DSN: 'https://key@ingest.example.invalid/1',
        VITE_DEPLOY_ENVIRONMENT: 'production',
        VITE_RELEASE: 'abc123',
      },
      load
    );
    expect(reporter).toBe(ENABLED);
    expect(init).toHaveBeenCalledExactlyOnceWith({
      dsn: 'https://key@ingest.example.invalid/1',
      environment: 'production',
      release: 'abc123',
    });
  });
});

describe('hasDsn', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['   ', false],
    ['https://key@ingest.example.invalid/1', true],
  ])('treats %j as %s', (dsn, expected) => {
    expect(hasDsn(dsn)).toBe(expected);
  });
});
