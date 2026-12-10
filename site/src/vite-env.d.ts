/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ERROR_REPORTING_DSN?: string;
  readonly VITE_DEPLOY_ENVIRONMENT?: string;
  readonly VITE_RELEASE?: string;
}
