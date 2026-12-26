# Polygossa — language learning reader

A web app for learning French by reading authentic content: import texts, click words for definitions, build a
personal vocabulary, review it with spaced repetition, and watch your known-word count grow. It is not sold: friends
and family use it, run from the owner's PC, with open sign-up, no plans and one shared daily AI allowance.

## Where the truth lives
- The code is the only description of what the product does and how it is built; read it, not prose about it.
- Commit messages carry the why, so `git log -S` and `git blame` find it later.
- `docs/acceptance/*.feature` record the scenarios agreed for each piece of work at the time. The tests keep them
  true; a later change may supersede an old scenario. `docs/` holds nothing else.
- The backlog is GitHub issues (labels `launch`, `roadmap`, `product-gap`, `tech-gap`). Close an issue when its work
  ships; open one for anything designed or found but not built. Business plans are private issues in
  `Blk836/polygossa-archive` (go-to-market: #147), which also keeps the history from before the repository went public.
- No code comments, and no docs restating the code: both are second copies that go stale. Guard a trap with a test
  or lint rule instead. Tool directives that must be comments (`eslint-disable`, `@ts-expect-error`, `CHECKSTYLE`,
  shebangs) stay; `tools/no-comments` enforces the rest. Operating procedures live with their tools in
  `tools/README.md`.

## How to work here: "gauntlet" verification
The user is the product manager and doesn't read the code line by line, so the checks must prove it is correct.

1. Before writing code, write the acceptance criteria as Gherkin scenarios (Given/When/Then), including edge cases
   and failure paths, and stop for the user's approval: these are what they review. Under `/goal`, don't stop: still
   write and test against them, and present them in the final report.
2. TDD: a failing test for each scenario, then the implementation. A bug fix starts with a regression test that
   reproduces it.
3. Never delete, skip or weaken an existing test or assertion to make something pass. If a test seems wrong, stop
   and say why.
4. Every pull request runs the full checks on GitHub (the repository is public, so it's free; `.github/workflows/ci.yml`
   picks the suites a branch's changes need). Before pushing, merge the latest main in (`git fetch`,
   `git merge origin/main`), so the run tests what will land. Locally run only the tests you're writing or changing:
   whole suites overload the shared 16 GB PC and the e2e suite's fixed ports collide (the `verify` skill has the
   commands). Mutation testing runs only when the user asks; say so in the report. Any UI change needs a Playwright
   scenario (`frontend/e2e/`), since there are no component tests.
5. Respect the module boundaries below. Ask before adding a dependency.
6. End with a short report: what changed, each GitHub job's result with the run's link, the tests you ran locally,
   the commits, and anything you're unsure about. "Should work" is not a status.
7. Commit each step (scenarios, failing tests, implementation, a fix) as its own commit saying what changed and why.
   Work on a feature branch, push it, open a pull request (`gh pr create`) and merge it yourself
   (`gh pr merge --merge --delete-branch`, keeping the commits) only when GitHub's checks on its latest commit are
   green (`gh pr checks --watch`). If main moved since, merge it in and let them run again. Keep few branches
   finishing at once, since each merge sends the others round again. If a check fails, fix it on the branch and
   re-run only the failed jobs (`gh run rerun <id> --failed`). The one exception is a flaky test: it fails in a full
   run, passes alone (`--repeat-each=3`), and the branch doesn't touch it. Then merge anyway, add it to the list
   below, and say so in the report. `gh pr merge` can't merge a workflow-file change without the CLI's `workflow`
   scope: merge locally with `git merge --no-ff` and push.
   After merging, leave the worktree and update the main folder with `git pull --ff-only origin main`, only if it is
   on main; if it isn't, or git refuses, leave it alone and say so. Never restart the user's servers: they do that
   themselves, so say when a merge needs a restart or `npm ci`.
   Merging is the end: deploy only when the user asks (the `production` skill).

### Flaky tests (tech debt)
End-to-end tests that fail in a full run on a loaded PC but pass alone. Each run usually fails at most one, a
different one each time; the same commit has gone red then green on a re-run since at least PR #55. Remove a line
when its test is fixed.
- `e2e/page-skeletons.spec.ts` › "with reduced motion the outline doesn't pulse": the outline's animation name read
  "" instead of "pulse" (suspected: read before the stylesheet applied). Seen 2026-10-24, PR #73 (sentence view);
  passed 3 of 3 alone. Again on 2026-11-01, PR #84 (fourth run); passed 3 of 3 alone. Again on
  2026-12-25, PR #108 (writing corrections, backend only); passed 3 of 3 alone.
- `e2e/playlist-save.spec.ts` › "Explore's playlist cards have a Save button that keeps its state": after reloading,
  the card's Save button wasn't found within 5 s. Seen 2026-10-22, PR #209 (people's names); passed 3 of 3 alone.
- `e2e/card-layout.spec.ts` › "a category or search grid follows the layout": Explore showed "This page couldn't
  load" (a failed server render). Seen 2026-10-10, PR #89. Since PR #74 a failed run uploads both servers' logs
  (`frontend/e2e-logs`) with its report, so the next occurrence shows the cause.
- `e2e/card-layout.spec.ts` › mobile › "Explore's list rows fit the screen, with no sideways page scroll": timed out
  at 30 s. Seen 2026-10-25, PR #75 (AI import levels, backend only); passed 3 of 3 alone.
- `e2e/reader-colours.spec.ts` › "the word being spoken still shows, quiet or not": after "]" the word never got
  `w-speaking` within 5 s. Seen 2026-10-10, PR #90; passed 20 of 20 alone on 2026-10-24 (PR #74), cause unknown.
- `e2e/tab-click-restart.spec.ts` › "clicking the tab you are on › Words drops the address's filter and the typed
  search": expected "known". Seen 2026-10-25, PR #78 (not-words); passed 24 of 24 alone.
- `e2e/shelf-gutter.spec.ts` › "on a laptop every shelf's first card lines up with its heading": a shelf never became
  visible. Seen 2026-10-25, PR #78; passed 3 of 3 alone.
- `e2e/reader-media-resume.spec.ts` › "pressing Play twice while the video is still starting keeps the bar at the
  page's start". Seen 2026-10-10, PR #94; passed 20 of 20 alone on 2026-10-24 (PR #74), cause unknown.
- `e2e/near-word-prefetch.spec.ts` › "turning the page drops the old page's waiting words": timed out at 30 s.
  Seen 2026-11-05, PR #85 (transcription limit, backend only), two runs in a row; passed 3 of 3 alone. Again on
  2026-12-25, PR #114 (writing's back link); passed 3 of 3 alone. Again on 2026-12-25, PR #118 (fair re-marking);
  passed 3 of 3 alone.
- `e2e/playlist-cards.spec.ts` › "Library shows your playlists and Explore shows shared ones, as cards": the shared
  playlist's card wasn't found within 5 s. Seen 2026-12-25, PR #114; passed 3 of 3 alone.

### One worktree per session
Several Claude sessions work on this repository at once, and in one shared folder they would switch branches under
each other. So a session that changes files first moves into its own worktree (`EnterWorktree`, a new branch from
`origin/main` under `.claude/worktrees/`) and works, commits and pushes only there. The main folder belongs to the
user and the IntelliJ dev servers: apart from the pull after a merge (step 7), don't switch, check out, reset, rebase
or stash there (the commands that discard work are also denied in `.claude/settings.json`). Even when only answering questions, read the latest main
(`git fetch`, then `git show origin/main:<path>`), since the main folder is often stale.
- Delete your worktree when done (merged or abandoned): `ExitWorktree` with remove, or `git worktree remove` from the
  main folder, never forcing one with uncommitted changes. Leftovers each keep `node_modules`, build output and
  `.next`, which IntelliJ indexes. When tidying others', remove only those whose branch is merged into `origin/main`
  and whose session has ended.
- The dev OpenAI key file (`.idea/runConfigurations/Backend.xml`) exists only in the main folder, and git ignores its
  changes (`--skip-worktree`): never stage it.

### Bug reports
Reproduce a reported bug in a real browser before reading code for a fix, so you and the user agree on what the bug
is (the `verify` skill says which browser). If it can't be reproduced, say so and ask instead of guessing.

### Module boundaries
- `frontend` ↔ `backend` only over HTTP. Browser code calls the backend only through `lib/api.ts` (the BFF);
  server-only code uses `lib/server-api.ts`. The browser never gets the backend URL or the JWT.
- Text is split into words only through `TokenizationService`.
- Backend layering: controllers → services → repositories/entities. Controllers load texts through
  `TextService.loadReadable`/`loadOwned`, never a repository; no package depends on a controller.
- External services (OpenAI, YouTube, Azure Speech) only through `AiClient`, `YouTubeClient` and `SpeechClient`, and
  every feature using one keeps working without it.

## Running it
There is no production or cloud hosting (AWS, Stripe and Cognito were removed on 2026-12-25): the app on the user's
PC is the only environment. Filling Explore with videos has the `import-videos` skill.

## Tests
Tests never hit the network or call OpenAI (stubs: `OpenAiStub`, `YouTubeStub`, `SpeechStub`).
The brand name is never hard-coded: it is `BRAND_NAME` (`lib/brand.ts`, `config/Brand`). Internal identifiers
(`app.lector`, `lector_*` cookies, `@lector.local`) deliberately aren't tied to it.

## Backend conventions and gotchas (Spring Boot 4 / Jackson 3)
- Jackson 3: `tools.jackson.databind.*` (`JsonNode.asString()`, not `asText()`), exceptions are unchecked.
  Annotations stay in `com.fasterxml.jackson.annotation`.
- Starters are modular: `spring-boot-starter-webmvc`, and `spring-boot-starter-restclient` is needed for
  `RestClient.Builder`. Test annotations live in e.g. `org.springframework.boot.webmvc.test.autoconfigure`.
- `AppProperties` nested records need `@DefaultValue` or they bind as null when absent from YAML.
- Errors: throw `ApiException`; `GlobalExceptionHandler` maps them to `{code, message}`.
- Deadlines use the injected `Clock` bean, never `Instant.now()`, so tests can move time.
- AI spending is capped by `AiAllowance`: one daily allowance shared by everyone, resetting at midnight UTC.
- API tests share a booted app: use `@ApiTest`, `@ClockApiTest` or `@YouTubeApiTest`. Give a class its own
  `@SpringBootTest`, `@DynamicPropertySource`, `@MockitoBean` or `@TestConfiguration` only when it needs settings the
  shared ones can't have, or its results depend on everything in the database. Test classes run in parallel JVMs.
- Every booted test app gets a new, empty PostgreSQL database (`TestDatabases`); a class with its own
  `@SpringBootTest` names its database with `test.database=<name>`.
- Every schema change is a new Flyway migration in `backend/src/main/resources/db/migration`. Hibernate only
  validates, so an entity change without its migration fails every backend test. Never edit a migration that has
  run anywhere: fix forward. A new value in an enum stored as text needs a migration updating its check constraint.
- A text's body (`TextBody`) loads lazily and `open-in-view` is off: read or change it inside a transaction. Lists of
  cards must never touch the body (`CardListsTest`).

## Frontend conventions
- Next.js 16 differs from older versions (`proxy.ts` replaces middleware; `params` and `cookies()` are async): read
  the bundled docs in `frontend/node_modules/next/dist/docs/` before using a Next API.
- Browser code calls the BFF with `api()` from `lib/api.ts`; server components use `backendJson()` from
  `lib/server-api.ts`. API response types in `lib/types.ts` stay in sync with backend DTOs.
- Colours come only from the theme tokens in `app/globals.css`, so both themes keep working: no Tailwind `dark:`
  variant or raw palette colours.
- Lists follow the learner's target language (French for everyone): pass it with `withLanguage()` and key the page
  body by it.
- E2E tests run as `test@lector.local` against the e2e backend's own database, shared by parallel tests: create the
  data a test needs through `page.request` and delete it afterwards, scroll an element into view before measuring it,
  and use `test.info().project.use.baseURL` rather than a hard-coded port. Never change the test account's target
  language or interests (they can't be cleared again): stub those requests with `page.route`.
- The React lint rules forbid setting state synchronously in effects and calling `Date.now()` during render: fetch
  inside the effect with `.then` and a `cancelled` flag.
