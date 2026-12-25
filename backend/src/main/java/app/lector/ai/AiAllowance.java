package app.lector.ai;

import app.lector.common.ApiException;
import app.lector.config.AppProperties;
import app.lector.user.User;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.function.Supplier;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class AiAllowance {

    static final String LIMIT_MESSAGE = "Today's AI allowance for everyone is used up; it resets at midnight UTC";

    private final AiUsageRepository usage;
    private final Clock clock;
    private final int dailyLimit;

    public AiAllowance(AiUsageRepository usage, Clock clock, AppProperties props) {
        this.usage = usage;
        this.clock = clock;
        this.dailyLimit = props.openai().dailyLimit();
    }

    public <T> T call(User user, Supplier<T> aiCall) {
        LocalDate day = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC);
        if (usage.callsOn(day) >= dailyLimit) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "ai_limit", LIMIT_MESSAGE);
        }
        T result = aiCall.get();
        record(user.getId(), day);
        return result;
    }

    private void record(Long userId, LocalDate day) {
        if (usage.increment(userId, day) > 0) {
            return;
        }
        try {
            usage.saveAndFlush(new AiUsage(userId, day, 1));
        } catch (DataIntegrityViolationException e) {
            usage.increment(userId, day);
        }
    }
}
