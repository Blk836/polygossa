package app.lector.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import app.lector.common.ApiException;
import app.lector.writing.OpenAiStub;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class AiModelsTest {

    private static final String TEXT = "x".repeat(100);

    private OpenAiStub stub;

    @BeforeEach
    void start() throws Exception {
        stub = new OpenAiStub();
    }

    @AfterEach
    void stop() {
        stub.close();
    }

    private AiClient client(String model) {
        return AiClients.with(Map.of("app.openai.api-key", "k", "app.openai.base-url", stub.baseUrl(),
                "app.openai.model", model, "app.openai.meaning-model", model, "app.openai.timeout", "500ms",
                "app.openai.thinking-timeout", "10s"), (in, out) -> { });
    }

    private JsonNode sent() {
        return JsonMapper.shared().readTree(stub.requests().getLast());
    }

    @ParameterizedTest
    @ValueSource(strings = {"gpt-6-luna", "gpt-6.1-terra"})
    void markingThinksAndHasRoomForIt(String model) {
        client(model).reply(AiJob.WRITING_GRADE, model, "s", TEXT);
        assertThat(sent().get("reasoning_effort").asString()).isEqualTo("medium");
        assertThat(sent().has("temperature")).isFalse();
        assertThat(sent().get("max_completion_tokens").asInt())
                .isGreaterThanOrEqualTo(AiJob.WRITING_GRADE.maxTokens(TEXT) + 4000);
    }

    @Test
    void byDefaultNoJobUsesAModelBeingSwitchedOff() {
        AiClient ai = AiClients.with(Map.of("app.openai.api-key", "k"), (in, out) -> { });
        assertThat(ai.writingModel()).isEqualTo("gpt-6.1-terra");
        assertThat(java.util.List.of(ai.model(), ai.meaningModel(), ai.notWordsModel())).containsOnly("gpt-6-luna");
    }

    @Test
    void quickJobsDontThink() {
        AiClient luna = client("gpt-6-luna");
        luna.completeJson(AiJob.DEFINITION, "s", TEXT);
        assertThat(sent().get("reasoning_effort").asString()).isEqualTo("none");
        assertThat(sent().has("temperature")).isFalse();
        assertThat(sent().get("max_completion_tokens").asInt()).isEqualTo(AiJob.DEFINITION.maxTokens(TEXT));
        luna.quickReply(AiJob.WORD_MEANING, "s", TEXT, () -> { });
        assertThat(sent().get("reasoning_effort").asString()).isEqualTo("none");
    }

    @ParameterizedTest
    @ValueSource(strings = {"gpt-4.1", "gpt-4.1-mini", "gpt-4o-mini"})
    void theOldModelsAreAskedAsBefore(String model) {
        client(model).reply(AiJob.WRITING_GRADE, model, "s", TEXT);
        assertThat(sent().propertyNames()).containsExactlyInAnyOrder("model", "temperature", "max_completion_tokens",
                "response_format", "messages");
        assertThat(sent().get("temperature").asDouble()).isZero();
        assertThat(sent().get("max_completion_tokens").asInt()).isEqualTo(AiJob.WRITING_GRADE.maxTokens(TEXT));
    }

    @Test
    void thinkingMayTakeLongerThanAnOrdinaryAnswer() {
        stub.delay(Duration.ofMillis(1500));
        assertThat(client("gpt-6-luna").reply(AiJob.WRITING_GRADE, "gpt-6-luna", "s", TEXT).json()).isNotNull();
        assertThatThrownBy(() -> client("gpt-4.1").reply(AiJob.WRITING_GRADE, "gpt-4.1", "s", TEXT))
                .isInstanceOf(ApiException.class);
    }
}
