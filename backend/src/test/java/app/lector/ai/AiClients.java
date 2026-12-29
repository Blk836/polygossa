package app.lector.ai;

import app.lector.config.AppProperties;
import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.function.UnaryOperator;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

public final class AiClients {

    public interface Spent {
        void tokens(long in, long out);
    }

    private AiClients() {}

    public static AiClient with(Map<String, String> settings, Spent spent) {
        return with(settings, spent, UnaryOperator.identity());
    }

    public static AiClient with(Map<String, String> settings, Spent spent, UnaryOperator<String> instructions) {
        AppProperties props = new Binder(new MapConfigurationPropertySource(settings))
                .bindOrCreate("app", AppProperties.class);
        AiSpending spending = new AiSpending(null, Clock.systemUTC(), props) {
            @Override
            public boolean systemBudgetLeft() {
                return true;
            }

            @Override
            public void succeeded(AiJob job, long tokensIn, long tokensOut) {
                spent.tokens(tokensIn, tokensOut);
            }

            @Override
            public void failed(AiJob job, long tokensIn, long tokensOut) {
                spent.tokens(tokensIn, tokensOut);
            }
        };
        return new AiClient(props, RestClient.builder(), JsonMapper.shared(), spending, "whisper-1",
                Duration.ofSeconds(1)) {
            @Override
            public Reply reply(AiJob job, String model, String system, String user) {
                return super.reply(job, model, instructions.apply(system), user);
            }
        };
    }
}
