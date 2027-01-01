package app.lector.writing;

import app.lector.user.User;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WritingTimeService {

    static final long MAX_CHECK_IN_SECONDS = 300;
    private static final long SLACK_SECONDS = 5;

    private final WritingTestRepository tests;
    private final WritingSittingRepository sittings;
    private final Clock clock;

    public WritingTimeService(WritingTestRepository tests, WritingSittingRepository sittings, Clock clock) {
        this.tests = tests;
        this.sittings = sittings;
        this.clock = clock;
    }

    @Transactional
    public long start(User user, Long pieceId) {
        return sittings.save(new WritingSitting(tests.owned(user, pieceId), clock.instant())).getId();
    }

    @Transactional
    public long beat(User user, Long sittingId, long claimed) {
        WritingSitting sitting = sittings.owned(user, sittingId);
        Instant now = clock.instant();
        long elapsed = Duration.between(sitting.getLastActiveAt(), now).toSeconds() + SLACK_SECONDS;
        long credit = Math.max(0, Math.min(claimed, Math.min(elapsed, MAX_CHECK_IN_SECONDS)));
        sitting.credit(credit, now);
        WritingTest piece = sitting.getPiece();
        piece.addWritingTime(credit);
        return piece.getWritingSeconds() == null ? 0 : piece.getWritingSeconds();
    }
}
