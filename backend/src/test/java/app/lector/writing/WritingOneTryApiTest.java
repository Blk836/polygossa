package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingonetry",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingOneTryApiTest extends WritingApiBase {

    private static final String CHECK = "Rewrites to check";
    private static final String WRONG = "{\"results\": [{\"index\": 0, \"ok\": false}, {\"index\": 1, \"ok\": false}]}";

    @Autowired
    WritingTestRepository pieces;

    private static String mistakes(String... pairs) {
        StringBuilder list = new StringBuilder();
        for (int i = 0; i < pairs.length; i += 2) {
            list.append(i == 0 ? "" : ",").append("{\"original\": \"").append(pairs[i]).append("\", \"corrected\": \"")
                    .append(pairs[i + 1]).append("\", \"explanation\": \"Because ").append(i / 2).append("\"}");
        }
        return """
                {"level": "A2", "rubric": {"task": {"score": 3}, "grammar": {"score": 3}, "vocabulary": {"score": 3},
                 "coherence": {"score": 3}}, "corrections": [%s], "correctedText": "Texte corrigé.", "summary": "s"}
                """.formatted(list);
    }

    private JsonNode post(long id, String path, String body, int status) throws Exception {
        return api.post(user, "/api/writing/tests/" + id + path, body, status);
    }

    private JsonNode dontKnow(long id, int index) throws Exception {
        return post(id, "/fixes/" + index + "/answer", "{}", 200);
    }

    private JsonNode retry(long id, int index, String text) throws Exception {
        return post(id, "/retries", json.writeValueAsString(
                text == null ? Map.of("index", index) : Map.of("index", index, "text", text)), 200);
    }

    private static JsonNode correction(JsonNode piece, int index) {
        return piece.get("grade").get("corrections").get(index);
    }

    private static JsonNode fix(JsonNode piece, int index) {
        return piece.get("fixes").get(index);
    }

    private long shownBoth() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        dontKnow(id, 0);
        dontKnow(id, 1);
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        fixes(user, id, Map.of(1, "le problème"), 200);
        return id;
    }

    @Test
    void oneWrongCheckShowsTheAnswerAndTheReason() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, WRONG);
        JsonNode piece = fixes(user, id, Map.of(1, "les problème"), 200);
        assertThat(correction(piece, 1).get("corrected").asString()).isEqualTo("le problème");
        assertThat(correction(piece, 1).get("explanation").asString()).isEqualTo("Gender");
        assertThat(fix(piece, 1).get("fixed").asBoolean()).isFalse();
        assertThat(fix(piece, 1).has("hint")).isFalse();
        assertThat(correction(piece, 0).path("corrected").asString("")).isEmpty();
    }

    @Test
    void mistypingTheShownAnswerMarksWhatDiffersWithoutAskingTheAi() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        dontKnow(id, 1);
        int calls = AI.requests().size();
        JsonNode piece = fixes(user, id, Map.of(1, "les problème"), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(fix(piece, 1).get("marks").toString()).isEqualTo("[{\"start\":0,\"end\":3}]");
        assertThat(fix(fixes(user, id, Map.of(1, "le problème"), 200), 1).get("fixed").asBoolean()).isTrue();
    }

    @Test
    void iDontKnowShowsTheAnswerEvenWhenTheAiIsDown() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.setFailing(true);
        int calls = AI.requests().size();
        JsonNode piece = dontKnow(id, 0);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(correction(piece, 0).get("corrected").asString()).isEqualTo("je suis allée");
        assertThat(fix(piece, 0).get("fixed").asBoolean()).isFalse();
        assertThat(piece.get("correctionsLeft").asInt()).isEqualTo(2);
        post(id, "/fixes/9/answer", "{}", 404);
    }

    @Test
    void checkingUnchangedWordsCountsNoTryAndAsksNothing() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        int calls = AI.requests().size();
        JsonNode piece = fixes(user, id, Map.of(0, "je suis allé"), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(fix(piece, 0).get("attempts").asInt()).isZero();
        assertThat(correction(piece, 0).path("corrected").asString("")).isEmpty();
    }

    @Test
    void aMistakeAlreadyCheckedWronglyBeforeThisChangeShowsItsAnswer() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        WritingTest piece = pieces.findById(id).orElseThrow();
        piece.corrected("""
                [{"fixed": false, "attempts": 1, "rewrite": "je suis allez", "hint": "Agreement", "checked": "je suis allez"},
                 {"fixed": false, "attempts": 0, "rewrite": null, "hint": null, "checked": null}]""");
        pieces.save(piece);
        JsonNode seen = api.get(user, "/api/writing/tests/" + id, 200);
        assertThat(correction(seen, 0).get("corrected").asString()).isEqualTo("je suis allée");
        assertThat(correction(seen, 1).path("corrected").asString("")).isEmpty();
    }

    @Test
    void oeIsAsGoodAsTheLigatureEvenWhileTyping() throws Exception {
        long id = graded(user, "free", mistakes("mon soeur", "ma sœur", "un", "une"));
        JsonNode piece = post(id, "/fixes",
                "{\"rewrites\": [{\"index\": 0, \"text\": \"ma soeur\"}], \"quiet\": true}", 200);
        assertThat(fix(piece, 0).get("fixed").asBoolean()).isTrue();
        assertThat(fix(piece, 0).has("accents")).isFalse();
        assertThat(correction(piece, 0).get("corrected").asString()).isEqualTo("ma sœur");
    }

    @Test
    void theLigatureAloneIsNeverAMistake() throws Exception {
        long id = graded(user, "free", mistakes("ma soeur", "ma sœur", "un", "une"));
        JsonNode piece = api.get(user, "/api/writing/tests/" + id, 200);
        assertThat(piece.get("grade").get("corrections")).hasSize(1);
        assertThat(correction(piece, 0).get("original").asString()).isEqualTo("un");
    }

    @Test
    void missingAccentsDontHoldBackAGrammarFixOnceChecked() throws Exception {
        long id = graded(user, "free", mistakes("etait tres beau", "était très belle", "un", "une"));
        int calls = AI.requests().size();
        JsonNode typing = post(id, "/fixes",
                "{\"rewrites\": [{\"index\": 0, \"text\": \"etait tres belle\"}], \"quiet\": true}", 200);
        assertThat(fix(typing, 0).get("fixed").asBoolean()).isFalse();
        JsonNode piece = fixes(user, id, Map.of(0, "etait tres belle"), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(fix(piece, 0).get("fixed").asBoolean()).isTrue();
        assertThat(fix(piece, 0).get("accents").asBoolean()).isTrue();
        assertThat(correction(piece, 0).get("corrected").asString()).isEqualTo("était très belle");
    }

    @Test
    void anAcceptedWordingOfMyOwnIsToldApartFromTheCorrection() throws Exception {
        long id = graded(user, "free", mistakes("va visiter moi", "va me rendre visite", "mon soeur", "ma sœur", "un", "une"));
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 0, \"ok\": true}]}");
        JsonNode piece = fixes(user, id, Map.of(0, "va venir me voir", 1, "ma soeur"), 200);
        assertThat(fix(piece, 0).get("own").asBoolean()).isTrue();
        assertThat(fix(piece, 0).get("rewrite").asString()).isEqualTo("va venir me voir");
        assertThat(correction(piece, 0).get("corrected").asString()).isEqualTo("va me rendre visite");
        assertThat(fix(piece, 1).has("own")).isFalse();
        assertThat(fix(piece, 2).has("own")).isFalse();
    }

    @Test
    void accentsAreNeededWhenTheyAreTheMistake() throws Exception {
        long id = graded(user, "free", mistakes("visite Montreal", "visité Montréal"));
        int calls = AI.requests().size();
        JsonNode piece = fixes(user, id, Map.of(0, "visité Montreal"), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(fix(piece, 0).get("fixed").asBoolean()).isFalse();
        assertThat(correction(piece, 0).get("corrected").asString()).isEqualTo("visité Montréal");
    }

    @Test
    void shownMistakesComeBackOnceWithTheirAnswersHidden() throws Exception {
        long id = shownBoth();
        JsonNode piece = api.get(user, "/api/writing/tests/" + id, 200);
        assertThat(piece.get("status").asString()).isEqualTo("correcting");
        assertThat(piece.get("retry").toString()).isEqualTo("[0,1]");
        assertThat(piece.toString()).doesNotContain("je suis allée").doesNotContain("le problème")
                .doesNotContain("Texte corrigé").doesNotContain("Gender");

        int calls = AI.requests().size();
        JsonNode right = retry(id, 0, "Je suis allee");
        assertThat(fix(right, 0).get("retry").asString()).isEqualTo("right");
        assertThat(correction(right, 0).get("corrected").asString()).isEqualTo("je suis allée");
        assertThat(right.get("retry").toString()).isEqualTo("[1]");
        assertThat(right.get("status").asString()).isEqualTo("correcting");
        assertThat(api.get(user, "/api/writing/tests/" + id, 200).get("retry").toString()).isEqualTo("[1]");

        JsonNode missed = retry(id, 1, "la problème");
        assertThat(AI.requests()).hasSize(calls);
        assertThat(fix(missed, 1).get("retry").asString()).isEqualTo("missed");
        assertThat(correction(missed, 1).get("explanation").asString()).isEqualTo("Gender");
        assertThat(missed.get("status").asString()).isEqualTo("finished");
        assertThat(missed.has("retry")).isFalse();
        post(id, "/retries", "{\"index\": 1, \"text\": \"le problème\"}", 409);
    }

    @Test
    void notKnowingInTheRetryIsAMiss() throws Exception {
        long id = shownBoth();
        assertThat(fix(retry(id, 0, null), 0).get("retry").asString()).isEqualTo("missed");
    }

    @Test
    void theRetryCanBeSkippedAndChangesNoScore() throws Exception {
        long id = shownBoth();
        int points = api.get(user, "/api/writing/tests/" + id, 200).get("points").asInt();
        JsonNode piece = post(id, "/retries/skip", "{}", 200);
        assertThat(piece.get("status").asString()).isEqualTo("finished");
        assertThat(piece.get("points").asInt()).isEqualTo(points);
        assertThat(piece.get("grade").get("correctedText").asString()).isEqualTo("Texte corrigé.");
        post(id, "/retries/skip", "{}", 409);
    }

    @Test
    void onlyShownMistakesComeBack() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        dontKnow(id, 1);
        JsonNode piece = fixes(user, id, Map.of(1, "le problème"), 200);
        assertThat(piece.get("retry").toString()).isEqualTo("[1]");
        assertThat(correction(piece, 0).get("corrected").asString()).isEqualTo("je suis allée");
    }

    @Test
    void aMissedTopicStillNeedsItsRevisionAfterTheRetry() throws Exception {
        long id = start(user, "fr", "topic", 201).get("id").asLong();
        AI.reply(TWO_MISTAKES);
        submit(user, id, words(300), 200);
        dontKnow(id, 0);
        fixes(user, id, Map.of(0, "je suis allée", 1, "le problème"), 200);
        start(user, "fr", "topic", 409);
        assertThat(post(id, "/retries/skip", "{}", 200).get("status").asString()).isEqualTo("strengthening");
    }

    @Test
    void otherPeoplesMistakesStayHidden() throws Exception {
        long id = shownBoth();
        String other = api.signup();
        api.post(other, "/api/writing/tests/" + id + "/fixes/0/answer", "{}", 404);
        api.post(other, "/api/writing/tests/" + id + "/retries", "{\"index\": 0, \"text\": \"x\"}", 404);
        api.post(other, "/api/writing/tests/" + id + "/retries/skip", "{}", 404);
    }
}
