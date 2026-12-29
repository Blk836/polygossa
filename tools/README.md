# tools/

Command-line tools for the team, not part of the app. Plain Node (no packages of their own).

`ci-checks.mjs` is CI's, not the team's: it decides which checks a pull request needs from the files it changes
(`.github/workflows/ci.yml`, `docs/acceptance/ci.feature`). `local-checks.mjs` uses the same rules.

## local-checks.mjs: the suites on this PC, one run at a time

Runs the checks a branch needs on the developer's PC instead of GitHub (`docs/acceptance/local-checks.feature`) and
marks the commit on GitHub with a green or red "local checks" status. Run it from a worktree with everything
committed and pushed:

```bash
node tools/local-checks.mjs                  # the suites this branch's changes need, compared with origin/main
node tools/local-checks.mjs --all            # every suite
node tools/local-checks.mjs --run -- <cmd>   # one heavy command (a test class, a spec, mutation testing) in its turn
```

Only one run holds the PC at a time, across every worktree: the lock file is `polygossa-checks.lock` in the main
checkout's `.git` folder and names its holder, so a waiting run says whom it waits for. A lock whose process has died is
taken over. Backend and end-to-end runs need `JAVA_HOME`; missing or outdated `node_modules` are installed with
`npm ci` first. `GH` overrides where the GitHub CLI is. The images suite (the Docker images `docker-compose.yml`
builds, run when a Dockerfile, ignore file or dependency manifest changes) needs Docker Desktop running.

## import-videos.mjs: bulk-import curated YouTube videos

Fills Explore (and so the recommendations) with videos found across YouTube. Each video is imported into the
**community library**: owned by the library account that also owns the starter texts, shared publicly. Apart from that it's the same import as the Library form: captions, levelling, word timings, the AI category
and the AI check that it's fine to share.

```bash
# 1. Start the backend with a curator token (blank = the curator endpoints are switched off and answer 404)
CURATOR_TOKEN=some-long-secret ./gradlew :backend:bootRun

# 2. Run the tool with the same token
CURATOR_TOKEN=some-long-secret node tools/import-videos.mjs videos.txt
node tools/import-videos.mjs videos.txt --language es --dry-run   # check a list without importing
```

The list file holds one video per line: `<YouTube URL> [language] [category]`. `#` starts a comment.
Any URL form works (watch, youtu.be, shorts, embed, live). Languages and categories are the app's codes (`fr`,
`daily-life`, …). With no category, the AI picks one, or YouTube's own category is used when AI isn't configured.

```
# French, beginner
https://www.youtube.com/watch?v=AqxY-gvgiqM fr
https://youtu.be/XXXXXXXXXXX fr learners
```

Options: `--language` (for lines without one), `--dry-run`, `--delay <seconds>` (default 2),
`--backend <url>` (default `$BACKEND_URL` or http://localhost:8080) and `--token` (default `$CURATOR_TOKEN`).

**What happens to each line** (printed as it goes, then a summary):

| Outcome | Meaning |
|---|---|
| imported | Now in the community library. |
| already imported | The library already has this video, so nothing was changed and YouTube wasn't asked. Re-running a list is safe. |
| skipped | No captions in that language. |
| refused | The AI found it inappropriate to share (the reason is shown). |
| failed | YouTube doesn't have it, the AI review didn't answer, or some other error. |
| invalid | The line can't be read (bad URL, unknown language or category). The backend isn't asked. |
| not run | The run stopped before this line. |

The run stops early only when the token is rejected or the backend can't be reached (exit code 1). It writes two
files next to the list: `<list>.results.txt` has every line with its outcome as a comment, and `<list>.retry.txt` has
the skipped, failed and not-run lines. Both are list files, so they can be fed straight back in.

**Copy mode: from one backend to another** (`docs/acceptance/copy-videos.feature`). `--copy-from <url>` copies videos
already imported on another backend instead of asking YouTube. For
each line the tool reads the video's finished transcript, captions, title, category and length from the source (any
owner's copy there, a public one first, then the newest) and sends it to the target (`--backend`), which saves it in
its community library. The target works out words, level and timings itself and still runs the AI sharing check.
The source's token is `--from-token` (default `$SOURCE_CURATOR_TOKEN`). Outcomes read "copied" / "would copy"; a
video the source doesn't have in that language is "skipped". Messages that stop the run start with "source:" or
"target:".

**Playlist mode** (`docs/acceptance/copy-playlist.feature`). `--playlist "<title>"` (with an optional
`--description`) imports nothing: it puts the list's videos, already in the community library, into a public playlist
owned by the library account, in list order. Running it again with the same title and language updates that playlist
(description, videos, order) instead of making a second one, and people who saved it keep it. Videos the library
doesn't have in the playlist's language are left out and listed with their lines; a list mixing languages is refused.
`--dry-run` says whether it would create or update the playlist. It doesn't go with `--copy-from`: copy the videos
first, then make the playlist.

**Transcribe mode: captions from the audio** (`docs/acceptance/transcribe-videos.feature`). `--transcribe` gives
videos with no captions in their language a word-timed transcript from OpenAI Whisper. It needs the local backend
started with `CURATOR_TOKEN` and `OPENAI_API_KEY`, and [yt-dlp](https://github.com/yt-dlp/yt-dlp)
(`winget install yt-dlp.yt-dlp`). For each line the tool first asks the backend for a quote. A video with captions is
imported from them as usual. One without captions has its audio downloaded on this PC by yt-dlp (small Opus audio,
about 0.4 MB a minute) and sent to the backend, which has Whisper transcribe it. The backend never downloads from
YouTube itself.

YouTube now asks yt-dlp to sign in, so pass a browser that's signed in to YouTube: `--cookies-from-browser firefox`.
Chrome's and Edge's sign-ins can't be read on Windows; a `cookies.txt` export (`--cookies <file>`) works instead.
The downloads are made as that Google account, so keep the volume modest.
When YouTube offers yt-dlp no audio, the tool and the backend update it (`yt-dlp -U`, at most every 6 hours) and retry.
Switch that off with `--no-yt-dlp-update` here and `YTDLP_AUTO_UPDATE=false` for the backend.

Whisper costs about $0.006 a minute. The backend refuses, before anything is downloaded or spent, a video over
`TRANSCRIPTION_MAX_MINUTES` (default 70), one whose length YouTube doesn't give, and any that would take total
transcription spending past `TRANSCRIPTION_BUDGET_USD` (default $10, counted from every Whisper call ever made on that
backend's database). Run `--dry-run` first: it lists each video's length and cost, and the total.

```bash
CURATOR_TOKEN=some-long-secret node tools/import-videos.mjs list.txt --transcribe --cookies-from-browser firefox --dry-run
CURATOR_TOKEN=some-long-secret node tools/import-videos.mjs list.txt --transcribe --cookies-from-browser firefox
```

New outcomes: **transcribed** (in the library with Whisper's transcript) and **would transcribe** (dry run, with
length and cost). Skipped now also covers too long, unknown length, over budget, no speech found and speech in another
language; failed covers a failed download (the yt-dlp error is shown) or Whisper not answering. The run stops if the
backend has no OpenAI key. `--transcribe` doesn't go with `--copy-from` or `--playlist`.

**Caveat when picking videos:** a line's language picks the caption track, not the audio. A video with *translated*
subtitles in that language is imported as that language. For example, an English song with fan-made German
subtitles comes in as German. Check that the video is actually spoken in the language you list.

Tests: `node --test "tools/**/*.test.mjs"`. Mutation testing uses the frontend's Stryker:
`frontend/node_modules/.bin/stryker run tools/stryker.config.mjs`, run from the repo root (in Git Bash, append
`/c/Windows/System32` to `PATH` first, as for `npm run mutate`).

## markingTrial: which AI model marks writing best

Marks texts whose level examiners have already judged with each model listed in `MarkingTrial`, using the app's own
prompts: twice as free writing and once as an answer to an A1 topic. It also has each model sort a fixed list of real
and garbled words, check rewrites and give word meanings, timing the last two. It never reads the app's data, stops at $1, and writes `backend/build/marking-trial/report.md`.

The texts are `.txt` files in `data/known-levels`, which git ignores because they belong to their publishers. Each
file's name starts with its level, such as `B1 internet.txt`; `KNOWN_LEVELS_DIR` names another folder. The first ones
came from the CIEP's published DELF and DALF samples
(https://www.eaquals.org/wp-content/uploads/French-samples-CIEP.pdf). In PowerShell:

```powershell
$env:JAVA_HOME = "$HOME\.jdks\openjdk-26.0.1"
$env:OPENAI_API_KEY = Read-Host "OpenAI key"
.\gradlew :backend:markingTrial
```

Choose a model with `OPENAI_WRITING_MODEL`.

## wordingTrial: does new level wording do better

Marks up to 40 rated texts with the app's level wording and with the wording in `candidate.txt`, and writes
`backend/build/wording-trial/report.md`. It stops before $1. Run it like `markingTrial`, as `:backend:wordingTrial`.

`data/swiko` (git-ignored; `RATED_TEXTS_DIR` names another folder) holds `candidate.txt` and `heldout.json`, a list of
`{"id", "level", "text"}`. The texts are French learners' from SWIKO (https://ifm-swiko.unifr.ch/, © 2017 Institute of
Multilingualism, Fribourg, CC BY 4.0). Write wording only from `read.json`, the other students' texts, or the result
means nothing.
