# Contributing to ARKTECH AIT

Thanks for helping improve the agricultural intelligence dashboard. Focused, reviewable changes are easier to test and discuss.

## Before you start

- Check the README for setup instructions and the available npm scripts.
- For a large feature or a change to project direction, discuss the idea with the maintainers first.
- Never commit API keys, phone numbers, provider credentials, or local .env files. Use .env.example for safe configuration names and placeholders.
- Treat demo measurements and irrigation suggestions as sample data unless they have been verified against a trusted data source.

## Create a change

1. Start from the latest main branch.
2. Create a focused branch. Suggested prefixes are feat/, fix/, and docs/.
3. Make the smallest complete change that solves the problem.
4. Keep labels and explanations clear. Add comments when they explain why a non-obvious decision is needed.
5. If the change affects the interface, check the page at desktop and mobile widths and include a screenshot in the pull request when useful.

## Run project checks

Install dependencies with npm install, then run:

- npm run lint
- npm run build

If you change the SMS bridge, also review its environment variable requirements and avoid sending real messages while testing.

## Open a pull request

- Target the main branch of this repository.
- Use a short title that describes the change.
- Explain what changed and why, and mention any checks you ran.
- Link the related issue or task when there is one.
- Call out demo-only behavior or configuration changes that reviewers should know about.

A maintainer will review the pull request and may request changes before merging.
