import { spawn as nodeSpawn } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FORMAT = "249/250/wa[ext=webm]/wa";
const MISSING = "yt-dlp not found: install it (winget install yt-dlp.yt-dlp) or pass --yt-dlp <path>";

const BETWEEN_UPDATES_MS = 6 * 3600_000;
const NO_AUDIO = "Requested format is not available";

export function makeDownloader({ ytDlp = "yt-dlp", cookies, cookiesFromBrowser, autoUpdate = true, spawn = nodeSpawn,
  tmp = tmpdir(), now = Date.now }) {
  const signIn = cookies ? ["--cookies", cookies] : cookiesFromBrowser ? ["--cookies-from-browser", cookiesFromBrowser] : [];
  const common = ["--quiet", "--no-warnings", "--no-playlist", "--js-runtimes", `node:${process.execPath}`];
  let updatedAt = -Infinity;

  async function update() {
    if (!autoUpdate || now() - updatedAt < BETWEEN_UPDATES_MS) return false;
    updatedAt = now();
    return !(await run(spawn, ytDlp, ["-U"])).failure;
  }

  async function runRepairing(args) {
    const attempt = (sign) => run(spawn, ytDlp, [...common, ...sign, ...args]);
    let ran = await attempt(signIn);
    if (ran.failure?.includes(NO_AUDIO) && await update()) ran = await attempt(signIn);
    if (!ran.failure?.includes(NO_AUDIO)) return ran;
    if (signIn.length) {
      const signedOut = await attempt([]);
      if (!signedOut.failure) return signedOut;
    }
    return { ...ran, failure: "YouTube's audio can't be downloaded right now" + (autoUpdate
      ? ", and updating the downloader (yt-dlp) didn't help"
      : ": the downloader may be out of date, so try updating it with yt-dlp -U") };
  }

  async function download(url) {
    const dir = mkdtempSync(join(tmp, "polygossa-audio-"));
    try {
      const { failure } = await runRepairing(["-f", FORMAT, "-o", join(dir, "audio.%(ext)s"), url]);
      if (failure) {
        return { error: failure };
      }
      const file = readdirSync(dir).find((name) => name.startsWith("audio."));
      return file ? { bytes: readFileSync(join(dir, file)), filename: file } : { error: "yt-dlp saved no audio" };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  download.duration = async (url) => {
    const { failure, stdout } = await runRepairing(["--skip-download", "--print", "duration", url]);
    const seconds = Math.round(Number(stdout.trim()));
    return failure || !(seconds > 0) ? null : seconds;
  };

  return download;
}

function run(spawn, command, args) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => resolve({ failure: error.code === "ENOENT" ? MISSING : error.message, stdout }));
    child.on("close", (code) => resolve({ failure: code === 0 ? null : lastLine(stderr) || `yt-dlp exited with ${code}`, stdout }));
  });
}

function lastLine(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).at(-1) ?? "";
}
