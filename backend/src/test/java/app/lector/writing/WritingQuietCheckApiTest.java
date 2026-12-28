package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingquietcheck",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingQuietCheckApiTest extends WritingApiBase {

    private static final String CHECK = "Rewrites to check";

    private JsonNode quiet(long id, int index, String text) throws Exception {
        return api.post(user, "/api/writing/tests/" + id + "/fixes", json.writeValueAsString(Map.of(
                "rewrites", List.of(Map.of("index", index, "text", text)), "quiet", true)), 200);
    }

    @Test
    void anExactFixTypedQuietlyIsAcceptedWithoutTheAi() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        int calls = AI.requests().size();
        JsonNode piece = quiet(id, 0, "je suis allée");
        assertThat(AI.requests()).hasSize(calls);
        assertThat(piece.get("fixes").get(0).get("fixed").asBoolean()).isTrue();
        assertThat(piece.get("correctionsLeft").asInt()).isEqualTo(1);
    }

    @Test
    void anotherRightWordingIsAcceptedQuietly() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, """
                {"results": [{"index": 0, "ok": true}]}
                """);
        JsonNode piece = quiet(id, 0, "j'y suis allée");
        assertThat(piece.get("fixes").get(0).get("fixed").asBoolean()).isTrue();
        assertThat(piece.get("fixes").get(0).get("attempts").asInt()).isZero();
    }

    @Test
    void aWrongFixCheckedQuietlyIsKeptButCountsNoTryAndShowsNoHint() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, """
                {"results": [{"index": 1, "ok": false, "hint": "Problème is masculine"}]}
                """);
        JsonNode fix = quiet(id, 1, "la problèmes").get("fixes").get(1);
        assertThat(fix.get("fixed").asBoolean()).isFalse();
        assertThat(fix.get("attempts").asInt()).isZero();
        assertThat(fix.has("hint")).isFalse();
        assertThat(fix.get("rewrite").asString()).isEqualTo("la problèmes");
        assertThat(fix.has("checked")).isFalse();
        assertThat(fix.get("marks").toString()).isEqualTo("[{\"start\":0,\"end\":2}]");
    }

    @Test
    void theSameTextIsNeverCheckedTwice() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, """
                {"results": [{"index": 1, "ok": false, "hint": "Problème is masculine"}]}
                """);
        quiet(id, 1, "la problèmes");
        int calls = AI.requests().size();
        quiet(id, 1, " la  problèmes ");
        assertThat(AI.requests()).hasSize(calls);
    }

    @Test
    void theLastFixAcceptedQuietlyFinishesThePiece() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        quiet(id, 0, "je suis allée");
        JsonNode piece = quiet(id, 1, "le problème");
        assertThat(piece.get("status").asString()).isEqualTo("finished");
        assertThat(piece.get("grade").get("correctedText").asString()).isEqualTo("Texte corrigé.");
    }

    @Test
    void checkAfterAQuietMissStillCountsTheTry() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, """
                {"results": [{"index": 1, "ok": false, "hint": "Problème is masculine"}]}
                """);
        quiet(id, 1, "la problèmes");
        JsonNode fix = fixes(user, id, Map.of(1, "la problèmes"), 200).get("fixes").get(1);
        assertThat(fix.get("attempts").asInt()).isEqualTo(1);
        assertThat(fix.get("hint").asString()).isEqualTo("Problème is masculine");
    }
}
