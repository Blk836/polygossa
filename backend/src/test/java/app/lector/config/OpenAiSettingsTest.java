package app.lector.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.MapConfigurationPropertySource;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.io.ClassPathResource;

class OpenAiSettingsTest {

    private static AppProperties.OpenAi defaults() {
        return new Binder(new MapConfigurationPropertySource(Map.of()))
                .bindOrCreate("app.openai", AppProperties.OpenAi.class);
    }

    @Test
    void eachTryAtAWordsMeaningWaitsUpTo15Seconds() {
        assertThat(defaults().meaningTimeout()).isEqualTo(Duration.ofSeconds(15));
    }

    @Test
    void otherAiCallsKeepTheir30SecondLimit() {
        assertThat(defaults().timeout()).isEqualTo(Duration.ofSeconds(30));
    }

    @Test
    void aPersonCanMakeAThousandAiCallsADayUnlessTheSettingSaysOtherwise() throws Exception {
        assertThat(defaults().dailyLimit()).isEqualTo(1000);
        Object setting = new YamlPropertySourceLoader().load("app", new ClassPathResource("application.yml"))
                .getFirst().getProperty("app.openai.daily-limit");
        assertThat(setting).hasToString("${AI_DAILY_LIMIT:1000}");
    }
}
