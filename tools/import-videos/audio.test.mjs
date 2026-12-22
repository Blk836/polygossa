import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeDownloader } from "./audio.mjs";

const URL = "https://youtu.be/AAAAAAAAAAA";

function fakeSpawn(behave) {
  const calls = [];
  const spawn = (command, args) => {
    calls.push({ command, args });
    const child = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdout = new EventEmitter();
    queueMicrotask(() => behave(child, args));
    return child;
  };
  return { spawn, calls };
}

function outputDir(args) {
  return args[args.indexOf("-o") + 1].replace(/[\\/]audio\.%\(ext\)s$/, "");
}

test("yt-dlp downloads small Opus audio with the browser sign-in, and the file comes back", async () => {
  let dir;
  const { spawn, calls } = fakeSpawn((child, args) => {
    dir = outputDir(args);
    writeFileSync(join(dir, "audio.webm"), "opus-bytes");
    child.emit("close", 0);
  });
  const download = makeDownloader({ ytDlp: "yt-dlp", cookiesFromBrowser: "firefox", spawn, tmp: tmpdir() });
  const audio = await download(URL);
  assert.equal(audio.filename, "audio.webm");
  assert.equal(audio.bytes.toString(), "opus-bytes");
  const { command, args } = calls[0];
  assert.equal(command, "yt-dlp");
  assert.equal(args.at(-1), URL);
  assert.equal(args[args.indexOf("-f") + 1], "249/250/wa[ext=webm]/wa");
  assert.equal(args[args.indexOf("--cookies-from-browser") + 1], "firefox");
  assert.match(args[args.indexOf("--js-runtimes") + 1], /^node:/);
  assert.ok(args.includes("--no-playlist"));
  assert.equal(existsSync(dir), false);
});

test("the length is read from yt-dlp without downloading", async () => {
  const { spawn, calls } = fakeSpawn((child) => {
    child.stdout.emit("data", Buffer.from("600\n"));
    child.emit("close", 0);
  });
  const { duration } = makeDownloader({ ytDlp: "yt-dlp", cookiesFromBrowser: "firefox", spawn, tmp: tmpdir() });
  assert.equal(await duration(URL), 600);
  const { args } = calls[0];
  assert.ok(args.includes("--skip-download"));
  assert.equal(args[args.indexOf("--print") + 1], "duration");
  assert.equal(args[args.indexOf("--cookies-from-browser") + 1], "firefox");
});

test("a length yt-dlp can't give is null", async () => {
  const { spawn } = fakeSpawn((child) => { child.stdout.emit("data", Buffer.from("NA\n")); child.emit("close", 0); });
  assert.equal(await makeDownloader({ ytDlp: "yt-dlp", spawn, tmp: tmpdir() }).duration(URL), null);
});

test("a cookies file is passed instead when given", async () => {
  const { spawn, calls } = fakeSpawn((child, args) => {
    writeFileSync(join(outputDir(args), "audio.m4a"), "x");
    child.emit("close", 0);
  });
  const cookies = join(mkdtempSync(join(tmpdir(), "cookies-")), "youtube.txt");
  await makeDownloader({ ytDlp: "yt-dlp", cookies, spawn, tmp: tmpdir() })(URL);
  assert.equal(calls[0].args[calls[0].args.indexOf("--cookies") + 1], cookies);
  assert.equal(calls[0].args.includes("--cookies-from-browser"), false);
});

test("yt-dlp failing gives its last error line", async () => {
  const { spawn } = fakeSpawn((child) => {
    child.stderr.emit("data", Buffer.from("WARNING: something\nERROR: [youtube] AAAAAAAAAAA: Private video\n"));
    child.emit("close", 1);
  });
  assert.deepEqual(await makeDownloader({ ytDlp: "yt-dlp", spawn, tmp: tmpdir() })(URL),
    { error: "ERROR: [youtube] AAAAAAAAAAA: Private video" });
});

test("yt-dlp missing says how to install it", async () => {
  const { spawn } = fakeSpawn((child) => child.emit("error", Object.assign(new Error("spawn"), { code: "ENOENT" })));
  const result = await makeDownloader({ ytDlp: "yt-dlp", spawn, tmp: tmpdir() })(URL);
  assert.match(result.error, /yt-dlp not found/);
  assert.match(result.error, /winget install yt-dlp\.yt-dlp/);
});

test("yt-dlp finishing without a file is an error", async () => {
  const { spawn } = fakeSpawn((child) => child.emit("close", 0));
  assert.deepEqual(await makeDownloader({ ytDlp: "yt-dlp", spawn, tmp: tmpdir() })(URL),
    { error: "yt-dlp saved no audio" });
});

function outdatedYtDlp({ updateFixes = false, updateFails = false, worksSignedOut = false } = {}) {
  let outdated = true;
  return fakeSpawn((child, args) => {
    if (args.includes("-U")) {
      outdated = updateFails || !updateFixes;
      child.emit("close", updateFails ? 1 : 0);
    } else if (outdated && !(worksSignedOut && !args.includes("--cookies-from-browser"))) {
      child.stderr.emit("data", Buffer.from("ERROR: [youtube] x: Requested format is not available. Use --list-formats\n"));
      child.emit("close", 1);
    } else {
      if (args.includes("--skip-download")) child.stdout.emit("data", Buffer.from("600\n"));
      else writeFileSync(join(outputDir(args), "audio.webm"), "opus");
      child.emit("close", 0);
    }
  });
}

const signedIn = (spawn, more = {}) => makeDownloader({ cookiesFromBrowser: "firefox", spawn, tmp: tmpdir(), ...more });
const updates = (calls) => calls.filter(({ args }) => args.includes("-U"));

test("an outdated yt-dlp is updated and retried, for downloads and lengths", async () => {
  const first = outdatedYtDlp({ updateFixes: true });
  assert.equal((await signedIn(first.spawn)(URL)).filename, "audio.webm");
  assert.deepEqual(first.calls.map(({ args }) => args.includes("-U")), [false, true, false]);
  const second = outdatedYtDlp({ updateFixes: true });
  assert.equal(await signedIn(second.spawn).duration(URL), 600);
});

test("when updating fails or doesn't help, it tries without the sign-in", async () => {
  for (const [behaviour, runs] of [[{ updateFails: true }, 3], [{}, 4]]) {
    const { spawn, calls } = outdatedYtDlp({ ...behaviour, worksSignedOut: true });
    assert.equal((await signedIn(spawn)(URL)).filename, "audio.webm");
    assert.equal(calls.length, runs);
    assert.equal(calls.at(-1).args.includes("--cookies-from-browser"), false);
  }
});

test("when nothing works it says updating didn't help, and updates once in 6 hours", async () => {
  let now = 0;
  const { spawn, calls } = outdatedYtDlp();
  const download = signedIn(spawn, { now: () => now });
  assert.match((await download(URL)).error, /can't be downloaded right now.*didn't help/);
  now = 6 * 3600_000 - 1;
  await download(URL);
  assert.equal(updates(calls).length, 1);
  now += 1;
  await download(URL);
  assert.equal(updates(calls).length, 2);
});

test("with updates off it only tries without the sign-in, and suggests updating", async () => {
  const { spawn, calls } = outdatedYtDlp();
  assert.match((await signedIn(spawn, { autoUpdate: false })(URL)).error, /yt-dlp -U/);
  assert.equal(calls.length, 2);
  assert.equal(updates(calls).length, 0);
});
