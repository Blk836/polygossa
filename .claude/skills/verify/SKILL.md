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
- A new worktree has no `node_modules`: run `npm ci` in `frontend/` before using it.

## The dev servers
Check what is listening first: `Get-NetTCPConnection -State Listen -LocalPort 8080,3000`.
- To try an unmerged branch in them, see "Trying a branch before merging".
- If they are up (usually the user's IntelliJ **App** run: Backend `:backend:bootRun` on :8080, Frontend
  `npm run dev` on :3000), reuse them.
- Otherwise start them as background tasks (`./gradlew :backend:bootRun`; `cd frontend && npm run dev`). When done,
  stop the tasks and their Java/Node processes, and check the ports are free.
- Don't stop servers you didn't start, except duplicates: more than one frontend or backend overloads the 16 GB
  machine, so keep the one in use (IntelliJ's, if any) and stop the others. The e2e servers (:3210, :8210) aren't
  duplicates while a Playwright run uses them.
- The dev servers ask for a real sign-in (email and password), since friends and family use them. Start the backend
  with `DEV_AUTO_LOGIN=true` (and the frontend with `AUTO_LOGIN=true`) to be signed in as `test@lector.local`
  instead; the test and e2e servers always are.

## Trying a branch before merging
IntelliJ runs the main folder, and only its run configurations have the real service keys, so the main folder shows
the branch while you try it. Do this once the branch is pushed and no Playwright run is using the PC.
1. Note the pushed commit, then leave the worktree with `ExitWorktree` (keep): git in the main folder is refused from
   inside one. In the main folder, check that it is on main, that `git status --short` lists no changed tracked files,
   and that no untracked file is in the branch's way. If it isn't on main, another session may be trying its branch, or the user is
   working there: leave it alone, and wait or ask. Never stash, discard or move their changes.
2. Check the branch for new files in `db/migration` and for code that alters or deletes existing data. If there are
   any, ask the user before going on.
3. `git switch --detach <the pushed commit>`: the branch itself is checked out in your worktree, so
   git refuses it by name.
4. In IntelliJ (computer use), press Rerun on the Run panel's **Backend** tab if backend files changed, and on
   **Frontend** if its packages or settings changed; other frontend changes load by themselves. If `package-lock.json`
   changed, stop Frontend, run `npm ci` in the main folder's `frontend/`, then start it. Give the screen back as soon
   as you have clicked.
5. Wait until :8080 and :3000 answer, then go through the flow in Claude in Chrome. Make your own test items, leave the
   user's alone, and tell them what stays behind and that it used some of the daily AI allowance.
6. Always switch back, even if you found problems or have to stop early: `git switch main`, repeat step 4, and
   check that both servers answer. Then return to the worktree (`EnterWorktree` with its `path`). To try a fix, start
   again from step 1 with the new commit.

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
