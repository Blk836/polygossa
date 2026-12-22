package app.lector.video;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Consumer;

public final class FakeYtDlp implements ProcessRunner {

    private final List<List<String>> commands = new CopyOnWriteArrayList<>();
    private volatile Integer durationSeconds;
    private volatile byte[] audio;
    private volatile String failure;
    private volatile boolean outdated;
    private volatile boolean updateFixes;
    private volatile boolean updateFails;
    private volatile boolean worksSignedOut;
    private volatile Consumer<List<String>> whileRunning;

    public void reset() {
        outdated = false;
        updateFixes = false;
        updateFails = false;
        worksSignedOut = false;
        whileRunning = command -> {};
        commands.clear();
        durationSeconds = 600;
        audio = "OggS-fake-opus-audio".getBytes(StandardCharsets.ISO_8859_1);
        failure = null;
    }

    public void setDuration(Integer seconds) {
        durationSeconds = seconds;
    }

    public void setAudio(byte[] bytes) {
        audio = bytes;
    }

    public void fail(String message) {
        failure = message;
    }

    public void outdated() {
        outdated = true;
    }

    public void updateFixes() {
        updateFixes = true;
    }

    public void updateFails() {
        updateFails = true;
    }

    public void worksSignedOut() {
        worksSignedOut = true;
    }

    public void whileRunning(Consumer<List<String>> action) {
        whileRunning = action;
    }

    public List<List<String>> updates() {
        return commands.stream().filter(c -> c.contains("-U")).toList();
    }

    public List<List<String>> commands() {
        return List.copyOf(commands);
    }

    public List<List<String>> downloads() {
        return commands.stream().filter(c -> !c.contains("--skip-download") && !c.contains("-U")).toList();
    }

    @Override
    public Ran run(List<String> command, Duration timeout) {
        commands.add(List.copyOf(command));
        whileRunning.accept(command);
        if (command.contains("-U")) {
            outdated = outdated && (updateFails || !updateFixes);
            return updateFails ? new Ran(1, "", "ERROR: Unable to obtain version info") : new Ran(0, "Updated", "");
        }
        if (outdated && !(worksSignedOut && !command.contains("--cookies-from-browser"))) {
            return new Ran(1, "", "ERROR: [youtube] x: Requested format is not available. Use --list-formats\n");
        }
        if (command.contains("--skip-download")) {
            return durationSeconds == null ? new Ran(1, "", "ERROR: Sign in to confirm you're not a bot")
                    : new Ran(0, durationSeconds + "\n", "");
        }
        if (failure != null) {
            return new Ran(1, "", "WARNING: something\nERROR: " + failure + "\n");
        }
        String output = command.get(command.indexOf("-o") + 1).replace("%(ext)s", "webm");
        try {
            Files.write(Path.of(output), audio);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return new Ran(0, "", "");
    }
}
