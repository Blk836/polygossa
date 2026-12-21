---
name: verify
description: Run this project's app and its tests on this PC, reproduce a reported bug in a real browser, or check a change works in the running app. Use before reproducing a bug, starting servers, running a backend test class or Playwright spec, or measuring anything in the app.
---

# Running and checking the app on this PC

## Before anything
- Docker Desktop must be running: PostgreSQL is in Docker everywhere. Its CLI is in
  `~/AppData/Local/Programs/DockerDesktop/resources/bin`. `bootRun` starts the dev database from `compose.dev.yml`.
- `java` isn't on PATH and Windows' own `JAVA_HOME` is Java 11, too old for Gradle. Gradle and the end-to-end suite
  need `JAVA_HOME=~/.jdks/openjdk-26.0.1`. Sessions started in the main folder get it from
  `.claude/settings.local.json` there; elsewhere set it first.
- A new worktree has no `node_modules`: run `npm ci` in `frontend/` (and `infra/`) before using them.

## The dev servers
Check what is listening first: `Get-NetTCPConnection -State Listen -LocalPort 8080,3000`.
- If they are up (usually the user's IntelliJ **App** run: Backend `:backend:bootRun` on :8080, Frontend
  `npm run dev` on :3000), reuse them.
- Otherwise start them as background tasks (`./gradlew :backend:bootRun`; `cd frontend && npm run dev`). When done,
  stop the tasks and their Java/Node processes, and check the ports are free.
- Don't stop servers you didn't start, except duplicates: more than one frontend or backend overloads the 16 GB
  machine, so keep the one in use (IntelliJ's, if any) and stop the others. The e2e servers (:3210, :8210) aren't
  duplicates while a Playwright run uses them.
- Login goes through the QA Cognito pool (the developer has an account there). `COGNITO_DOMAIN=` (frontend) and
  `COGNITO_ISSUER=` (backend) set empty go back to auto-login as `test@lector.local`.

## Running tests
Run only the tests you are writing or changing; GitHub runs the full suites on every pull request.
- Light, run directly: `cd frontend && npx vitest run lib/tours.test.ts`, `node --test tools/<file>.test.mjs`.
- Heavy, one at a time through the queue: `node tools/local-checks.mjs --run -- <command>`, e.g.
  `./gradlew :backend:test --tests app.lector.ToursApiTest` or `npx playwright test e2e/feature-tours.spec.ts`.
  Two Gradle test runs in one checkout share `backend/build/`, so never overlap them.
- A Playwright spec starts servers on :3210 and :8210; if another session's are there, set `E2E_PORT` and
  `E2E_BACKEND_PORT` to other ports.
- Mutation testing only when the user asks: PIT `./gradlew :backend:pitest -Ppitest.since=<commit>`, Stryker
  `cd frontend && npm run mutate` (in Git Bash append `/c/Windows/System32` to `PATH` first).
- `node tools/local-checks.mjs` alone runs every suite here and marks the commit "local checks", for when GitHub
  can't run them.

## Reproducing a bug or checking a change in a browser
Watch the behaviour yourself before reading code for a cause; for timing bugs log state on every frame. If it can't
be reproduced, say so and ask instead of guessing.
- **Playwright driving installed Chrome** (default, for playback, timing and interaction): a Node script requiring
  `playwright` from `frontend/node_modules`, with
  `chromium.launch({ channel: "chrome", headless: false, args: ["--autoplay-policy=no-user-gesture-required"] })`.
  It signs in as `test@lector.local`: create the situation, then delete what you created. Playwright's bundled
  Chromium never plays YouTube. The script turns straight into an e2e test.
- **Claude in Chrome** (the user's own browser): when the bug may depend on their account, data, extensions or
  settings, or they want to watch. Chrome won't start media in a hidden tab, and only the user can select the tab, so
  ask them to click it.
- Show what you saw: the output, or a screenshot. Try one case that should fail as well as the one that should work.
