package app.lector.ai;

import app.lector.common.ApiException;
import app.lector.config.SpeechProperties;
import app.lector.token.Language;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
public class SpeechClient {

    private static final Logger log = LoggerFactory.getLogger(SpeechClient.class);

    private static final Map<Language, String> VOICES = Map.of(
            Language.FR, "fr-FR-DeniseNeural",
            Language.EN, "en-US-JennyNeural",
            Language.ES, "es-ES-ElviraNeural",
            Language.DE, "de-DE-KatjaNeural",
            Language.IT, "it-IT-ElsaNeural",
            Language.PT, "pt-PT-RaquelNeural",
            Language.JA, "ja-JP-NanamiNeural",
            Language.ZH, "zh-CN-XiaoxiaoNeural",
            Language.KO, "ko-KR-SunHiNeural");

    private final SpeechProperties config;
    private final RestClient http;

    public SpeechClient(SpeechProperties config, RestClient.Builder builder) {
        this.config = config;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(config.timeout());
        factory.setReadTimeout(config.timeout());
        this.http = builder.clone().baseUrl(config.baseUrl()).requestFactory(factory).build();
    }

    public static String voice(Language language) {
        return VOICES.get(language);
    }

    public boolean enabled() {
        return config.enabled();
    }

    public byte[] synthesize(Language language, String text) {
        if (!enabled()) {
            throw unavailable();
        }
        String ssml = "<speak version=\"1.0\" xml:lang=\"" + language.speechLocale() + "\"><voice name=\""
                + voice(language) + "\">" + escape(text) + "</voice></speak>";
        try {
            byte[] audio = http.post().uri("/cognitiveservices/v1")
                    .header("Ocp-Apim-Subscription-Key", config.key())
                    .header("X-Microsoft-OutputFormat", "audio-24khz-48kbitrate-mono-mp3")
                    .header("Content-Type", "application/ssml+xml")
                    .header("User-Agent", "lector")
                    .body(ssml).retrieve().body(byte[].class);
            if (audio == null || audio.length == 0) {
                throw unavailable();
            }
            log.info("Speech for {} characters in {}", text.length(), voice(language));
            return audio;
        } catch (RestClientException e) {
            log.warn("Speech request failed: {}", e.getMessage());
            throw unavailable();
        }
    }

    static String escape(String text) {
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;");
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "audio_unavailable", "Audio isn't available right now");
    }
}
