# Jira

Turn Jira tickets into Mobitrix config and E2E cases.

## From an export

1. Export tickets as JSON or CSV into a `jira/` folder in the app
2. Run:

```sh
npx mobitrix jira --app .
```

Cases go to `e2e/from-jira/`.

## From the Jira API

Set these in `.env`:

```sh
JIRA_BASE_URL=https://your-domain.atlassian.net
JIRA_EMAIL=you@example.com
JIRA_API_TOKEN=your-token
JIRA_PROJECT=APP
```

Then run the same command. Use `--jira-project APP` to override the project key.

Never share `JIRA_API_TOKEN`. Do not commit `.env`.

## What gets written

Each ticket becomes one Mobitrix case. The summary and acceptance criteria become steps. Any `testID` named in the ticket is kept.
