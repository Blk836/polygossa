package app.lector.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.lector.common.ApiException;
import app.lector.config.AppProperties;
import app.lector.token.Language;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

class SpeechClientTest {

    @Test
    void withoutAKeyThereIsNoAudioAndNoCall() {
        SpeechClient client = new SpeechClient(new AppProperties.Speech("", "northeurope", "", Duration.ofSeconds(5)),
                RestClient.builder());
        assertThat(client.enabled()).isFalse();
        assertThatThrownBy(() -> client.synthesize(Language.FR, "Bonjour"))
                .isInstanceOf(ApiException.class).hasMessage("Audio isn't available right now");
    }

    @Test
    void frenchIsReadByDeniseAndEveryLanguageHasAVoice() {
        assertThat(SpeechClient.voice(Language.FR)).isEqualTo("fr-FR-DeniseNeural");
        for (Language language : Language.values()) {
            assertThat(SpeechClient.voice(language)).endsWith("Neural");
        }
    }
}
