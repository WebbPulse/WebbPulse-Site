# WebbPulse-Site

The source of [webbpulse.com](https://webbpulse.com), the landing page for
WebbPulse's software products. It says what WebbPulse is, links to each product
and gives contact links. It is one static page with no backend, database or
sign-in.

The repository holds the page, the AWS infrastructure that serves it, and the
tests that run against it after each deploy.

## Layout

| Path | What it holds |
| --- | --- |
| `site/` | The page: React, TypeScript and Vite, prerendered to plain HTML at build time |
| `site/src/content.ts` | The page copy: products and links |
| `terraform/` | The CloudFront distribution and bucket, certificate, DNS records, staging access gate and GitHub Actions roles |
| `terraform/company_site_functions/` | The CloudFront viewer-request function that handles redirects |
| `e2e/` | A Python suite that checks a deployed site |

## Run it locally

You need Node 22 and npm. The shared `@webbpulse/*` packages come from a private
CodeArtifact repository, so `npm ci` works only for people with WebbPulse AWS
access. `site/.npmrc` explains the login.

```bash
cd site
npm ci
npm run dev        # http://localhost:5174
```

| Command (in `site/`) | What it does |
| --- | --- |
| `npm run build` | Type-check, build and prerender into `dist/` |
| `npm run preview` | Serve `dist/` on port 4174 |
| `npm run lint`, `npm run format:check` | ESLint and Prettier |
| `npm run test:run` | Unit tests, including the CloudFront function |
| `npm run test:e2e` | Playwright against a local build, with JavaScript off |

The build writes `index.html` and `404.html` with their CSS inlined and removes
the client bundle, so the page works without JavaScript. When
`VITE_ERROR_REPORTING_DSN` is set, a small error-reporting script stays in the
page. `site/bundle-budget.json` limits the size of the output.

## How requests are served

Production serves `webbpulse.com` and `www.webbpulse.com`. Staging serves
`staging.webbpulse.com` and `www.staging.webbpulse.com` from its own DNS zone,
behind a sign-in gate. At the edge:

- `www` redirects to the apex with a 301.
- `/blog` and `/privacy`, and anything below them, redirect with a 301 to the
  portfolio site, which used to live on this domain.
- Everything else is read from the bucket. A path with no file gets the
  prerendered 404 page with a 404 status.

## Tests and CI

Every pull request runs `ci.yml`: lint, format, types, unit tests and build for
the site, lint and type checks for the e2e suite, Terraform checks, and workflow
and dependency checks. `all-checks-passed` is the job that combines them.

After a deploy, `e2e.yml` runs the `e2e/` suite against the live environment,
read only in both staging and production. It checks the page, security headers,
redirects, the 404 page and the page weight, and runs a ZAP baseline scan. On
staging it signs its own access gate session.

## Shipping a change

1. Branch from `staging` and open a pull request into `staging`.
2. A merge that touches `site/` runs `deploy-site.yml`, which publishes to
   staging. Terraform changes are applied separately by the WebbPulse Terraform
   control plane, in the `WebbPulse-Site-staging` workspace.
3. A release is a pull request from a `release/<date>-<commit>` branch into
   `main`, opened by the organization's release automation. Merging it deploys
   to production the same way, with the `WebbPulse-Site` workspace.

Staging and production run in separate AWS accounts.

### GitHub configuration

The `staging` and `production` environments hold these variables. All but
`ERROR_REPORTING_DSN` point at resources that Terraform creates.

| Variable | Used for |
| --- | --- |
| `SITE_S3_BUCKET`, `SITE_CLOUDFRONT_DISTRIBUTION_ID`, `AWS_DEPLOY_ROLE_ARN` | Deploying the site |
| `E2E_WEB_BASE_URL`, `E2E_API_BASE_URL` | The e2e target. Both are the site origin, since there is no API |
| `E2E_GATE_SIGNING_KEY_SSM_PARAMETER`, `E2E_GATE_KEY_PAIR_ID`, `E2E_GATE_COOKIE_DOMAIN` | Staging only: signing the access gate session |
| `ERROR_REPORTING_DSN` | Optional: where the page reports errors. Unset, the page ships no script |

The repository itself holds `CI_AWS_ROLE_ARN`, `CODEARTIFACT_READ_ROLE_ARN` and
`CODEARTIFACT_DOMAIN_OWNER`.

## History and license

The site moved here from
[WebbPulse-Portfolio](https://github.com/WebbPulse/WebbPulse-Portfolio), which
holds its earlier history. Licensed under the
[PolyForm Strict License 1.0.0](LICENSE).
