package app.lector.video;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.function.Consumer;
import java.util.stream.Stream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class YtDlpClient {

    public record Audio(byte[] bytes, String filename) {}

    public record Download(Audio audio, long sizeBytes, String failure) {}

    public static class NoAudioOffered extends RuntimeException {
        NoAudioOffered(String message) {
            super(message);
        }
    }

    private static final Duration BETWEEN_UPDATES = Duration.ofHours(6);
    private static final String FORMAT = "249/250/wa[ext=webm]/wa";

    private final boolean enabled;
    private final String command;
    private final String cookiesFromBrowser;
    private final Duration timeout;
    private final boolean autoUpdate;
    private final ProcessRunner runner;
    private final Clock clock;
    private volatile int updates;
    private Instant updatedAt;
    private boolean updateWorked;

    public YtDlpClient(@Value("${app.youtube.audio.enabled:false}") boolean enabled,
                       @Value("${app.youtube.audio.yt-dlp:yt-dlp}") String command,
                       @Value("${app.youtube.audio.cookies-from-browser:}") String cookiesFromBrowser,
                       @Value("${app.youtube.audio.timeout:5m}") Duration timeout,
                       @Value("${app.youtube.audio.auto-update:true}") boolean autoUpdate,
                       ProcessRunner runner, Clock clock) {
        this.enabled = enabled;
        this.command = command;
        this.cookiesFromBrowser = cookiesFromBrowser == null ? "" : cookiesFromBrowser.strip();
        this.timeout = timeout;
        this.autoUpdate = autoUpdate;
        this.runner = runner;
        this.clock = clock;
    }

    public boolean enabled() {
        return enabled;
    }

    public Optional<Integer> durationSeconds(String videoId, Consumer<ImportStep> onStep) {
        ProcessRunner.Ran ran = runRepairing(
                List.of("--skip-download", "--print", "duration", YouTubeUrls.watchUrl(videoId)), onStep);
        if (ran.exitCode() != 0) {
            return Optional.empty();
        }
        try {
            long seconds = Math.round(Double.parseDouble(ran.stdout().strip()));
            return seconds > 0 && seconds <= Integer.MAX_VALUE ? Optional.of((int) seconds) : Optional.empty();
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
    }

    public Download download(String videoId, long maxBytes, Consumer<ImportStep> onStep) {
        Path dir = null;
        try {
            dir = Files.createTempDirectory("polygossa-audio-");
            ProcessRunner.Ran ran = runRepairing(List.of("-f", FORMAT, "-o",
                    dir.resolve("audio.%(ext)s").toString(), YouTubeUrls.watchUrl(videoId)), onStep);
            if (ran.exitCode() != 0) {
                return failed(lastLine(ran.stderr()).orElse("yt-dlp exited with " + ran.exitCode()));
            }
            Optional<Path> file = saved(dir);
            if (file.isEmpty()) {
                return failed("yt-dlp saved no audio");
            }
            long size = Files.size(file.get());
            if (size > maxBytes) {
                return new Download(null, size, null);
            }
            return new Download(new Audio(Files.readAllBytes(file.get()), file.get().getFileName().toString()), size,
                    null);
        } catch (IOException e) {
            return failed("couldn't save the audio");
        } finally {
            deleteAll(dir);
        }
    }

    private ProcessRunner.Ran runRepairing(List<String> args, Consumer<ImportStep> onStep) {
        int updatesBefore = updates;
        ProcessRunner.Ran ran = run(args, true);
        if (noAudioOffered(ran) && updatedSince(updatesBefore, onStep)) {
            ran = run(args, true);
        }
        if (!noAudioOffered(ran)) {
            return ran;
        }
        if (!cookiesFromBrowser.isEmpty()) {
            ProcessRunner.Ran signedOut = run(args, false);
            if (signedOut.exitCode() == 0) {
                return signedOut;
            }
        }
        throw new NoAudioOffered("YouTube's audio can't be downloaded right now" + (autoUpdate
                ? ", and updating the downloader (yt-dlp) didn't help"
                : ": the downloader may be out of date, so try updating it with yt-dlp -U"));
    }

    private synchronized boolean updatedSince(int updatesBefore, Consumer<ImportStep> onStep) {
        if (!autoUpdate) {
            return false;
        }
        if (updates != updatesBefore) {
            return updateWorked;
        }
        Instant now = clock.instant();
        if (updatedAt != null && now.isBefore(updatedAt.plus(BETWEEN_UPDATES))) {
            return false;
        }
        onStep.accept(ImportStep.UPDATING_DOWNLOADER);
        updateWorked = runner.run(List.of(command, "-U"), timeout).exitCode() == 0;
        onStep.accept(ImportStep.DOWNLOADING);
        updatedAt = now;
        updates = updatesBefore + 1;
        return updateWorked;
    }

    private static boolean noAudioOffered(ProcessRunner.Ran ran) {
        return ran.exitCode() != 0 && ran.stderr().contains("Requested format is not available");
    }

    private ProcessRunner.Ran run(List<String> args, boolean signedIn) {
        List<String> all = common(signedIn);
        all.addAll(args);
        return runner.run(all, timeout);
    }

    private List<String> common(boolean signedIn) {
        List<String> args = new ArrayList<>(List.of(command, "--quiet", "--no-warnings", "--no-playlist",
                "--js-runtimes", "node"));
        if (signedIn && !cookiesFromBrowser.isEmpty()) {
            args.addAll(List.of("--cookies-from-browser", cookiesFromBrowser));
        }
        return args;
    }

    private static Download failed(String why) {
        return new Download(null, 0, why);
    }

    private static Optional<Path> saved(Path dir) throws IOException {
        try (Stream<Path> files = Files.list(dir)) {
            return files.filter(p -> p.getFileName().toString().startsWith("audio.")).findFirst();
        }
    }

    static Optional<String> lastLine(String text) {
        List<String> lines = Arrays.stream(text.split("\\R")).map(String::strip).filter(l -> !l.isEmpty()).toList();
        return lines.isEmpty() ? Optional.empty() : Optional.of(lines.getLast());
    }

    private static void deleteAll(Path dir) {
        if (dir == null) {
            return;
        }
        try (Stream<Path> paths = Files.walk(dir)) {
            paths.sorted(Comparator.reverseOrder()).forEach(p -> p.toFile().delete());
        } catch (IOException e) {
            dir.toFile().deleteOnExit();
        }
    }
}
