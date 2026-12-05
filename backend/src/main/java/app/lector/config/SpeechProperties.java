package app.lector.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

@ConfigurationProperties(prefix = "app.speech")
public record SpeechProperties(@DefaultValue("") String key, @DefaultValue("northeurope") String region,
                               @DefaultValue("") String endpoint, @DefaultValue("15s") Duration timeout) {

    public boolean enabled() {
        return key != null && !key.isBlank();
    }

    public String baseUrl() {
        return endpoint == null || endpoint.isBlank() ? "https://" + region + ".tts.speech.microsoft.com" : endpoint;
    }
}
