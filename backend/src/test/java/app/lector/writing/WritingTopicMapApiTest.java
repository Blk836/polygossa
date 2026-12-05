package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingtopicmap",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingTopicMapApiTest extends WritingApiBase {

    private JsonNode map(String token, String language) throws Exception {
        return api.get(token, "/api/writing/topics?language=" + language, 200);
    }

    private static JsonNode topic(JsonNode map, String level, String id) {
        for (JsonNode l : map.get("levels")) {
            if (l.get("level").asString().equals(level)) {
                for (JsonNode s : l.get("skills")) {
                    for (JsonNode t : s.get("topics")) {
                        if (t.get("id").asString().equals(id)) {
                            return t;
                        }
                    }
                }
            }
        }
        throw new AssertionError("no topic " + id);
    }

    @Test
    void aNewLearnerSeesEveryLevelWithA1CurrentAndEveryTopicNotTried() throws Exception {
        JsonNode map = map(user, "fr");
        assertThat(map.get("level").asString()).isEqualTo("A1");
        List<String> statuses = new ArrayList<>();
        map.get("levels").forEach(l -> statuses.add(l.get("level").asString() + ":" + l.get("status").asString()));
        assertThat(statuses).containsExactly("A1:current", "A2:locked", "B1:locked", "B2:locked", "C1:locked");
        JsonNode a1 = map.get("levels").get(0);
        assertThat(a1.get("skills")).hasSize(8);
        JsonNode introduce = a1.get("skills").get(0);
        assertThat(introduce.get("name").asString()).isEqualTo("Introduce yourself");
        assertThat(introduce.get("passed").asInt()).isZero();
        assertThat(introduce.get("needed").asInt()).isEqualTo(2);
        assertThat(introduce.get("topics")).hasSize(10);
        assertThat(introduce.get("topics").get(0).get("situation").asString()).contains("classmate");
        assertThat(map.toString()).doesNotContain("\"tried\"").doesNotContain("\"passed\",");
        assertThat(topic(map, "C1", "C1-essay-02").get("status").asString()).isEqualTo("not_tried");
    }

    @Test
    void writtenTopicsShowTheirBestFirstTryScoreAndOpenTheirPiece() throws Exception {
        long failed = graded(user, "topic", clean(12));
        long passed = graded(user, "topic", clean(16));
        start(user, "fr", "topic", 201);
        JsonNode map = map(user, "fr");

        JsonNode first = topic(map, "A1", "A1-01");
        assertThat(first.get("status").asString()).isEqualTo("tried");
        assertThat(first.get("points").asInt()).isEqualTo(12);
        assertThat(first.get("outOf").asInt()).isEqualTo(20);
        assertThat(first.get("pieceId").asLong()).isEqualTo(failed);

        JsonNode second = topic(map, "A1", "A1-05");
        assertThat(second.get("status").asString()).isEqualTo("passed");
        assertThat(second.get("points").asInt()).isEqualTo(16);
        assertThat(second.get("pieceId").asLong()).isEqualTo(passed);
        assertThat(second.get("review").asBoolean()).isFalse();
        assertThat(map.get("levels").get(0).get("skills").get(1).get("passed").asInt()).isEqualTo(1);

        JsonNode draft = topic(map, "A1", "A1-03");
        assertThat(draft.get("status").asString()).isEqualTo("not_tried");
        assertThat(draft.has("pieceId")).isFalse();
    }

    @Test
    void onlyMyOwnWritingInTheLanguageShows() throws Exception {
        graded(user, "topic", clean(16));
        assertThat(topic(map(api.signupPro(), "fr"), "A1", "A1-01").get("status").asString()).isEqualTo("not_tried");
        assertThat(topic(map(user, "es"), "A1", "A1-01").get("status").asString()).isEqualTo("not_tried");
    }
}
