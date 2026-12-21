---
name: production
description: Deploy to production, look into production or AWS, or change infrastructure. Use only when the user asks for production or AWS work; merging never deploys.
---

# Production and AWS

Production isn't being worked on (since 2026-10-25): do this only when the user asks.

## Where things are
- Production is https://polygossa.com, the `SiteUrl` output of stack `PolygossaStaging` (built as staging;
  renaming a stack rebuilds everything). No real users yet. Test accounts there use `@example.com` addresses, are
  made with Cognito's admin API and deleted afterwards.
- What is live is the latest "deploy production" mark on main's commits. There is no cloud staging.
- QA is the local app signing in through the QA user pool (stack `PolygossaQa`).
- Production can be paused behind a coming-soon page (`paused` in `infra/cdk.json`; the stack's `Paused` output).
  Only the owner decides that, and unpausing names the database snapshot (tools/README.md).
- AWS Organization: management account `322126339607` is the user's. Claude works only in the app account
  "polygossa-app" (`788826923437`, `eu-west-1`).

## Tools (not on PATH in every shell)
- AWS CLI `C:\Program Files\Amazon\AWSCLIV2\aws.exe`, profile `polygossa`. Check with
  `aws sts get-caller-identity --profile polygossa`. Sessions last 12 hours; when one expires the user runs
  `& "C:\Program Files\Amazon\AWSCLIV2\aws.exe" login --profile polygossa` in PowerShell and picks "polygossa-app".
  If the CLI offers to overwrite the profile with another account ID, the answer is **n**.
- The AWS Agent Toolkit gives the `aws-mcp` server (via `uvx` in `~/.local/bin`) and AWS skills: check for a
  relevant skill first, and verify AWS details against documentation rather than guessing.
- AWS CDK comes with `infra/` (`npx cdk diff|deploy`); deploying needs Docker running.

## Deploying
`node tools/local-deploy.mjs` from your worktree (details in tools/README.md). It deploys the latest main from the
PC's own copy, skips a main that's already live (`--again` forces it), checks the site answers and marks the commit.
It needs Docker Desktop and the `polygossa` sign-in. A failed deploy is fixed forward on a new branch. GitHub deploys
only from a hand-started `deploy_only` run or with `DEPLOY_ON_GITHUB=true`.

## Infrastructure rules
- Change infrastructure only through CDK in `infra/`, so it stays reproducible. The CLI and MCP server are for
  reading and previewing. Run `cdk deploy` by hand only to bootstrap or to change the deploy role
  (`PolygossaGitHubDeploy`), always after `cdk diff`. Commit `infra/cdk.context.json`.
- GitHub's OIDC subject names the repository by immutable IDs (in `infra/cdk.json`): the deploy role trusts that
  form, not `repo:Blk836/polygossa`.
- Everything holding user data lives in `eu-west-1`; `us-east-1` only for global services (CloudFront, WAF).
- Reference Secrets Manager entries by name; never read a secret's value into the conversation.

## When production misbehaves
CloudWatch logs (the backend and frontend log groups), the last "deploy production" mark, and the stack's state in
CloudFormation.
