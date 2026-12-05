package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingaudio",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s",
        "app.speech.key=test-speech-key",
        "app.speech.region=northeurope"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingAudioApiTest extends WritingApiBase {

    static final SpeechStub SPEECH = startSpeech();

    private static SpeechStub startSpeech() {
        try {
            return new SpeechStub();
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void speech(DynamicPropertyRegistry registry) {
        registry.add("app.speech.endpoint", SPEECH::baseUrl);
    }

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void resetSpeech() {
        SPEECH.reset();
    }

    private static String corrected(String text) throws Exception {
        return """
                {"level": "A2",
                 "rubric": {"task": {"score": 4}, "grammar": {"score": 4}, "vocabulary": {"score": 4}, "coherence": {"score": 4}},
                 "corrections": [], "correctedText": %s, "summary": "Bien."}
                """.formatted(tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(text));
    }

    private JsonNode audio(String token, long id, int status) throws Exception {
        return api.get(token, "/api/writing/tests/" + id + "/audio", status);
    }

    @Test
    void aFinishedPieceIsReadSentenceBySentenceInTheDeniseVoiceAndMadeOnce() throws Exception {
        long id = graded(user, "free", corrected("Bonjour. Je m'appelle Blake ! Ça va ?"));
        JsonNode first = audio(user, id, 200);
        assertThat(first.get("sentences")).extracting(s -> s.get("text").asString())
                .containsExactly("Bonjour.", "Je m'appelle Blake !", "Ça va ?");
        assertThat(SPEECH.requests()).hasSize(3);
        assertThat(SPEECH.requests()).allSatisfy(r -> {
            assertThat(r.key()).isEqualTo("test-speech-key");
            assertThat(r.format()).contains("mp3");
            assertThat(r.body()).contains("fr-FR-DeniseNeural").contains("xml:lang=\"fr-FR\"");
        });
        assertThat(SPEECH.requests().get(1).body()).contains("Je m'appelle Blake !");

        String url = first.get("sentences").get(1).get("url").asString();
        assertThat(url).isEqualTo("/api/writing/tests/" + id + "/audio/1");
        var file = mvc.perform(get(url).header("Authorization", user)).andReturn().getResponse();
        assertThat(file.getStatus()).isEqualTo(200);
        assertThat(file.getContentType()).isEqualTo("audio/mpeg");
        assertThat(file.getContentAsByteArray()).isEqualTo(SpeechStub.MP3);

        assertThat(audio(user, id, 200)).isEqualTo(first);
        assertThat(SPEECH.requests()).hasSize(3);
    }

    @Test
    void textIsEscapedForTheVoiceMarkup() throws Exception {
        long id = graded(user, "free", corrected("Tom & Jerry <3 \"toujours\"."));
        audio(user, id, 200);
        assertThat(SPEECH.requests().getFirst().body()).contains("Tom &amp; Jerry &lt;3 &quot;toujours&quot;.");
    }

    @Test
    void aLongPieceIsReadUpToFortySentences() throws Exception {
        long id = graded(user, "free", corrected("Oui. ".repeat(60).strip()));
        assertThat(audio(user, id, 200).get("sentences")).hasSize(40);
    }

    @Test
    void onlyAFinishedPieceHasAudio() throws Exception {
        long draft = start(user, "fr", "topic", 201).get("id").asLong();
        audio(user, draft, 409);
        long correcting = graded(user, "free", GRADE);
        audio(user, correcting, 409);
        assertThat(SPEECH.requests()).isEmpty();
    }

    @Test
    void whenTheVoiceFailsNothingIsKeptAndItCanBeTriedAgain() throws Exception {
        long id = graded(user, "free", corrected("Un. Deux. Trois."));
        SPEECH.failFromRequest(2);
        JsonNode error = audio(user, id, 503);
        assertThat(error.get("code").asString()).isEqualTo("audio_unavailable");
        assertThat(error.get("message").asString()).isEqualTo("Audio isn't available right now");
        assertThat(jdbc.queryForObject("select audio_json from writing_tests where id = ?", String.class, id)).isNull();

        SPEECH.reset();
        assertThat(audio(user, id, 200).get("sentences")).hasSize(3);
        assertThat(SPEECH.requests()).hasSize(3);
    }

    @Test
    void otherPeoplesAudioIsInvisible() throws Exception {
        long id = graded(user, "free", corrected("Bonjour."));
        audio(user, id, 200);
        String other = api.signupPro();
        audio(other, id, 404);
        api.get(other, "/api/writing/tests/" + id + "/audio/0", 404);
        api.get(user, "/api/writing/tests/" + id + "/audio/5", 404);
    }

    @Test
    void deletingTheAccountDeletesTheAudioFiles() throws Exception {
        long id = graded(user, "free", corrected("Bonjour. Salut."));
        audio(user, id, 200);
        String files = jdbc.queryForObject("select audio_json from writing_tests where id = ?", String.class, id);
        JsonNode names = json.readTree(files);
        String email = api.get(user, "/api/me", 200).get("email").asString();
        api.send(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/me")
                .contentType("application/json").content(json.writeValueAsString(Map.of("confirmEmail", email))), user, 204);
        for (JsonNode n : names) {
            assertThat(store.open(n.get("file").asString(), null)).isNull();
        }
    }

    @Autowired
    app.lector.storage.FileStore store;
}
