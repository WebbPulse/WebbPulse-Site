module "github_actions_deploy_role" {
  source  = "terraform.webbpulse.com/WebbPulse/platform-modules/aws//modules/github-actions-role"
  version = "2.57.0"

  role_name        = "${local.prefix}-site-github-actions-deploy"
  role_description = "Deploys the company site from WebbPulse/WebbPulse-Site and runs its e2e suite."

  create_oidc_provider = true

  subjects = [
    "${local.repository_subject}:environment:staging",
    "${local.repository_subject}:environment:production",
  ]

  policy_statements = flatten(module.company_site_gate[*].ci_reader_policy_statements)

  codeartifact_read = {}

  spa_deploy = {
    bucket_arns       = [module.company_site.bucket_arn]
    distribution_arns = [module.company_site.distribution_arn]
  }
}

module "github_actions_ci_role" {
  source  = "terraform.webbpulse.com/WebbPulse/platform-modules/aws//modules/github-actions-role"
  version = "2.57.0"

  role_name        = "${local.prefix}-site-github-actions-ci"
  role_description = "Read-only CodeArtifact access for pull request CI in WebbPulse/WebbPulse-Site."

  create_oidc_provider = false
  oidc_provider_arn    = module.github_actions_deploy_role.oidc_provider_arn

  subjects = [
    "${local.repository_subject}:pull_request",
    "${local.repository_subject}:ref:refs/heads/staging",
    "${local.repository_subject}:ref:refs/heads/main",
  ]

  codeartifact_read = {}
}
