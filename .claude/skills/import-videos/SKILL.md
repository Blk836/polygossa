---
name: import-videos
description: Find YouTube videos for Explore and import them with tools/import-videos.mjs. Use when the user asks to find or add content, videos or lessons for a language.
---

# Filling Explore with videos

1. Search YouTube for videos actually *spoken* in the target language with captions in that language. Translated
   subtitles are the wrong language, so skip them.
2. Write the videos to a list file (format in tools/README.md, `import-videos.mjs`).
3. Run with `--dry-run` first and fix any invalid lines.
4. Run it against a backend started with `CURATOR_TOKEN` set. Don't restart the user's IntelliJ backend to add the
   token and never start a second backend for it: ask the user to restart theirs with the token.
5. Report the summary: imported, already imported, skipped, refused (with reasons), failed.
