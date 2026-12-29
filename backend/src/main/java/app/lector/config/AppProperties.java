package app.lector.config;

import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        @DefaultValue Jwt jwt,
        @DefaultValue Tokenizer tokenizer,
        @DefaultValue Storage storage,
        @DefaultValue OpenAi openai,
        @DefaultValue("http://localhost:3000") List<String> corsOrigins,
        @DefaultValue("true") boolean seedSamples,
        @DefaultValue("false") boolean devAutoLogin) {

    public record Jwt(String secret, @DefaultValue("7d") Duration ttl) {}

    public record Tokenizer(@DefaultValue("") String url, @DefaultValue("5s") Duration timeout) {}

    public record Storage(@DefaultValue("./data/uploads") String dir, @DefaultValue("50MB") String maxAudioSize) {}

    public record OpenAi(
            @DefaultValue("") String apiKey,
            @DefaultValue("https://api.openai.com/v1") String baseUrl,
            @DefaultValue("gpt-6-luna") String model,
            @DefaultValue("30s") Duration timeout,
            @DefaultValue("1000") int dailyLimit,
            @DefaultValue("text-embedding-3-small") String embeddingModel,
            @DefaultValue("15s") Duration meaningTimeout,
            @DefaultValue("gpt-6-luna") String meaningModel,
            @DefaultValue("2000000") long systemDailyTokens,
            @DefaultValue("gpt-6-luna") String notWordsModel,
            @DefaultValue("gpt-6.1-terra") String writingModel,
            @DefaultValue("90s") Duration thinkingTimeout) {

        public boolean enabled() {
            return apiKey != null && !apiKey.isBlank();
        }
    }
}
