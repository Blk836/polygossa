package app.lector.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class YtDlpRepairTest {

    private static final String VIDEO = "AAAAAAAAAAA";
    private static final long MAX = 2000;

    private final FakeYtDlp fake = new FakeYtDlp();
    private final List<ImportStep> steps = new CopyOnWriteArrayList<>();
    private Instant now = Instant.parse("2026-12-22T12:00:00Z");
    private final Clock clock = new Clock() {
        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    };

    @BeforeEach
    void reset() {
        fake.reset();
    }

    private YtDlpClient client(boolean autoUpdate, ProcessRunner runner) {
        return new YtDlpClient(true, "yt-dlp", "firefox", Duration.ofMinutes(1), autoUpdate, runner, clock);
    }

    @Test
    void anOutdatedDownloaderIsUpdatedAndRetriedWithTheSignIn() {
        fake.outdated();
        fake.updateFixes();
        assertThat(client(true, fake).download(VIDEO, MAX, steps::add).audio()).isNotNull();
        assertThat(fake.updates()).containsExactly(List.of("yt-dlp", "-U"));
        assertThat(steps).containsExactly(ImportStep.UPDATING_DOWNLOADER, ImportStep.DOWNLOADING);
        assertThat(fake.downloads()).hasSize(2).allMatch(c -> c.contains("--cookies-from-browser"));
    }

    @Test
    void whenUpdatingDoesntHelpItTriesWithoutTheSignIn() {
        fake.outdated();
        fake.worksSignedOut();
        assertThat(client(true, fake).download(VIDEO, MAX, steps::add).audio()).isNotNull();
        assertThat(fake.updates()).hasSize(1);
        assertThat(fake.downloads()).hasSize(3);
        assertThat(fake.downloads().getLast()).doesNotContain("--cookies-from-browser", "firefox");
    }

    @Test
    void aFailedUpdateGoesStraightToTryingWithoutTheSignIn() {
        fake.outdated();
        fake.updateFails();
        fake.worksSignedOut();
        assertThat(client(true, fake).download(VIDEO, MAX, steps::add).audio()).isNotNull();
        assertThat(fake.downloads()).hasSize(2);
    }

    @Test
    void whenNothingWorksItSaysUpdatingDidntHelp() {
        fake.outdated();
        assertThatThrownBy(() -> client(true, fake).download(VIDEO, MAX, steps::add))
                .isInstanceOf(YtDlpClient.NoAudioOffered.class).hasMessageContaining("didn't help");
    }

    @Test
    void theLengthLookupIsRepairedToo() {
        fake.outdated();
        fake.updateFixes();
        assertThat(client(true, fake).durationSeconds(VIDEO, steps::add)).contains(600);
        assertThat(fake.updates()).hasSize(1);
    }

    @Test
    void otherFailuresAreNotRetried() {
        fake.fail("Video unavailable");
        assertThat(client(true, fake).download(VIDEO, MAX, steps::add).failure()).isEqualTo("ERROR: Video unavailable");
        assertThat(fake.commands()).hasSize(1);
        assertThat(steps).isEmpty();
    }

    @Test
    void itUpdatesAtMostOnceEverySixHours() {
        fake.outdated();
        fake.worksSignedOut();
        YtDlpClient client = client(true, fake);
        client.download(VIDEO, MAX, steps::add);
        now = now.plus(Duration.ofHours(6)).minusSeconds(1);
        client.download(VIDEO, MAX, steps::add);
        assertThat(fake.updates()).hasSize(1);
        now = now.plusSeconds(1);
        client.download(VIDEO, MAX, steps::add);
        assertThat(fake.updates()).hasSize(2);
    }

    @Test
    void importsFailingTogetherShareOneUpdateAndBothRetrySignedIn() throws Exception {
        fake.outdated();
        fake.updateFixes();
        CyclicBarrier bothFailed = new CyclicBarrier(2);
        ProcessRunner together = (command, timeout) -> {
            ProcessRunner.Ran ran = fake.run(command, timeout);
            if (ran.exitCode() != 0) {
                try {
                    bothFailed.await();
                } catch (Exception e) {
                    throw new IllegalStateException(e);
                }
            }
            return ran;
        };
        YtDlpClient client = client(true, together);
        Callable<YtDlpClient.Download> download = () -> client.download(VIDEO, MAX, steps::add);
        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            for (Future<YtDlpClient.Download> done : pool.invokeAll(List.of(download, download))) {
                assertThat(done.get().audio()).isNotNull();
            }
        }
        assertThat(fake.updates()).hasSize(1);
        assertThat(fake.downloads()).hasSize(4).allMatch(c -> c.contains("--cookies-from-browser"));
    }

    @Test
    void withAutomaticUpdatesOffItOnlyTriesWithoutTheSignIn() {
        fake.outdated();
        YtDlpClient client = client(false, fake);
        assertThatThrownBy(() -> client.download(VIDEO, MAX, steps::add))
                .isInstanceOf(YtDlpClient.NoAudioOffered.class).hasMessageContaining("yt-dlp -U");
        assertThat(fake.updates()).isEmpty();
        assertThat(fake.downloads()).hasSize(2);
    }
}
