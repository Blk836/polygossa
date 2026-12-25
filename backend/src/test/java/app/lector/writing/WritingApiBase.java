package app.lector.writing;

import app.lector.TestApi;
import java.time.Clock;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

abstract class WritingApiBase {

    static final MutableClock CLOCK = new MutableClock();
    static final OpenAiStub AI = startAi();
    static final String MODEL = "test-writing-model";

    static final String GRADE = """
            {"score": 76, "level": "B1",
             "rubric": {"task": {"score": 4, "comment": "All points covered"}, "grammar": {"score": 3, "comment": "Agreement"},
                        "vocabulary": {"score": 4, "comment": "Varied"}, "coherence": {"score": 4, "comment": "Clear"}},
             "corrections": [{"original": "je suis allé", "corrected": "je suis allée", "explanation": "Agreement"}],
             "tips": [{"original": "très bon", "better": "excellent", "explanation": "More natural"}],
             "correctedText": "Texte corrigé.", "summary": "Good job."}
            """;

    static final String TWO_MISTAKES = """
            {"score": 60, "level": "A2",
             "rubric": {"task": {"score": 3}, "grammar": {"score": 3}, "vocabulary": {"score": 3}, "coherence": {"score": 3}},
             "corrections": [{"original": "je suis allé", "corrected": "je suis allée", "explanation": "Agreement"},
                             {"original": "la problème", "corrected": "le problème", "explanation": "Gender"}],
             "correctedText": "Texte corrigé.", "summary": "Keep going."}
            """;

    static String clean(int points) {
        int[] c = new int[4];
        for (int i = 0; i < 4; i++) {
            c[i] = points / 4 + (i < points % 4 ? 1 : 0);
        }
        return """
                {"score": 99, "level": "A1",
                 "rubric": {"task": {"score": %d}, "grammar": {"score": %d}, "vocabulary": {"score": %d}, "coherence": {"score": %d}},
                 "corrections": [], "correctedText": "Parfait.", "summary": "Well done."}
                """.formatted(c[0], c[1], c[2], c[3]);
    }

    private static OpenAiStub startAi() {
        try {
            return new OpenAiStub();
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @TestConfiguration
    static class Clocks {
        @Bean
        @Primary
        Clock testClock() {
            return CLOCK;
        }
    }

    @DynamicPropertySource
    static void ai(DynamicPropertyRegistry registry) {
        registry.add("app.openai.base-url", AI::baseUrl);
    }

    @AfterAll
    static void stop() {
        AI.reset();
    }

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    TestApi api;
    String user;

    @BeforeEach
    void setUp() throws Exception {
        AI.reset();
        AI.reply(GRADE);
        api = new TestApi(mvc, json);
        user = api.signupPro();
    }

    JsonNode start(String token, String language, String kind, int status) throws Exception {
        return api.post(token, "/api/writing/tests", "{\"language\":\"" + language + "\",\"kind\":\"" + kind + "\"}",
                status);
    }

    JsonNode draft(String token, long id, String content, int status) throws Exception {
        return api.put(token, "/api/writing/tests/" + id + "/draft",
                json.writeValueAsString(Map.of("content", content)), status);
    }

    JsonNode submit(String token, long id, String content, int status) throws Exception {
        return api.post(token, "/api/writing/tests/" + id + "/submit",
                json.writeValueAsString(Map.of("content", content)), status);
    }

    JsonNode fixes(String token, long id, Map<Integer, String> rewrites, int status) throws Exception {
        var list = rewrites.entrySet().stream().map(e -> Map.of("index", e.getKey(), "text", e.getValue())).toList();
        return api.post(token, "/api/writing/tests/" + id + "/fixes",
                json.writeValueAsString(Map.of("rewrites", list)), status);
    }

    JsonNode ladder(String token, String language) throws Exception {
        return api.get(token, "/api/writing/ladder?language=" + language, 200);
    }

    long graded(String token, String kind, String grade) throws Exception {
        AI.reply(grade);
        long id = start(token, "fr", kind, 201).get("id").asLong();
        if ("strengthening".equals(submit(token, id, words(300), 200).get("status").asString())) {
            api.post(token, "/api/writing/tests/" + id + "/revision",
                    json.writeValueAsString(Map.of("content", words(301))), 200);
        }
        return id;
    }

    static String words(int n) {
        return "mot ".repeat(n).strip();
    }
}
