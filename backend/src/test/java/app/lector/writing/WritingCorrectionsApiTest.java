package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingcorrections",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingCorrectionsApiTest extends WritingApiBase {

    private static final String CORRECTABLE_PASS = """
            {"level": "A1", "rubric": {"task": {"score": 5}, "grammar": {"score": 4}, "vocabulary": {"score": 4},
             "coherence": {"score": 4}}, "corrections": [{"original": "je suis allé", "corrected": "je suis allée",
             "explanation": "Agreement", "kind": "agreement"}], "correctedText": "Texte corrigé.", "summary": "s"}
            """;

    private static final String CHECK = "Rewrites to check";

    @Test
    void aGradedPieceWithMistakesWaitsForCorrectionsWithTheAnswersHidden() throws Exception {
        long id = start(user, "fr", "free", 201).get("id").asLong();
        JsonNode piece = submit(user, id, words(30), 200);
        assertThat(piece.get("status").asString()).isEqualTo("correcting");
        assertThat(piece.get("correctionsLeft").asInt()).isEqualTo(1);
        JsonNode mistake = piece.get("grade").get("corrections").get(0);
        assertThat(mistake.get("original").asString()).isEqualTo("je suis allé");
        assertThat(mistake.has("explanation") && !mistake.get("explanation").isNull()).isFalse();
        assertThat(mistake.path("corrected").isNull() || mistake.path("corrected").isMissingNode()).isTrue();
        assertThat(piece.get("grade").path("correctedText").isNull()
                || piece.get("grade").path("correctedText").isMissingNode()).isTrue();
        assertThat(piece.toString()).doesNotContain("je suis allée").doesNotContain("Texte corrigé");
        assertThat(piece.get("grade").get("tips").get(0).get("better").asString()).isEqualTo("excellent");
        assertThat(piece.get("fixes").get(0).get("fixed").asBoolean()).isFalse();
        assertThat(api.get(user, "/api/writing/tests/" + id, 200).toString()).doesNotContain("je suis allée");
    }

    @Test
    void theSuggestedCorrectionTypedExactlyIsAcceptedWithoutAskingTheAi() throws Exception {
        long id = graded(user, "free", GRADE);
        int calls = AI.requests().size();
        JsonNode piece = fixes(user, id, Map.of(0, "  je suis   allée "), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(piece.get("status").asString()).isEqualTo("finished");
        assertThat(piece.get("correctionsLeft").asInt()).isZero();
        assertThat(piece.get("grade").get("correctedText").asString()).isEqualTo("Texte corrigé.");
        assertThat(piece.get("grade").get("corrections").get(0).get("corrected").asString()).isEqualTo("je suis allée");
        assertThat(piece.get("fixes").get(0).get("rewrite").asString()).isEqualTo("je suis allée");
    }

    @Test
    void otherRewritesAreCheckedByTheAiInOneCall() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, """
                {"results": [{"index": 0, "ok": true}, {"index": 1, "ok": false, "hint": "Problème is masculine"}]}
                """);
        int calls = AI.requests().size();
        JsonNode piece = fixes(user, id, Map.of(0, "j'y suis allée", 1, "la problèmes"), 200);
        assertThat(AI.requests()).hasSize(calls + 1);
        String request = AI.requests().getLast();
        assertThat(request).contains("j'y suis allée").contains("la problèmes").contains("French");
        JsonNode body = json.readTree(request);
        assertThat(body.get("model").asString()).isEqualTo(MODEL);
        assertThat(body.get("temperature").asDouble()).isZero();
        assertThat(piece.get("status").asString()).isEqualTo("correcting");
        assertThat(piece.get("correctionsLeft").asInt()).isEqualTo(1);
        assertThat(piece.get("fixes").get(0).get("fixed").asBoolean()).isTrue();
        JsonNode wrong = piece.get("fixes").get(1);
        assertThat(wrong.get("fixed").asBoolean()).isFalse();
        assertThat(wrong.get("attempts").asInt()).isEqualTo(1);
        assertThat(wrong.get("hint").asString()).isEqualTo("Problème is masculine");
        assertThat(wrong.get("rewrite").asString()).isEqualTo("la problèmes");
        assertThat(piece.toString()).doesNotContain("le problème");
    }

    @Test
    void theHelpComesOnlyAfterAWrongCheck() throws Exception {
        long id = graded(user, "topic", CORRECTABLE_PASS);
        JsonNode before = api.get(user, "/api/writing/tests/" + id, 200);
        assertThat(before.get("grade").get("corrections").get(0).get("kind").asString()).isEqualTo("Agreement");
        assertThat(before.get("fixes").get(0).has("marks")).isFalse();
        assertThat(before.get("grade").get("corrections").get(0).path("explanation").asString("")).isEmpty();
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 0, \"ok\": false, \"hint\": \"Look again\"}]}");
        JsonNode after = fixes(user, id, Map.of(0, "je suis allez"), 200);
        assertThat(after.get("grade").get("corrections").get(0).get("explanation").asString()).isEqualTo("Agreement");
        assertThat(after.get("fixes").get(0).has("marks")).isTrue();
    }

    @Test
    void aRightFirstTryShowsTheExplanation() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        JsonNode piece = fixes(user, id, Map.of(0, "je suis allée"), 200);
        assertThat(piece.get("grade").get("corrections").get(0).path("explanation").asString("")).isNotEmpty();
        assertThat(piece.get("grade").get("corrections").get(1).path("explanation").asString("")).isEmpty();
    }

    @Test
    void theMistakeIsLocatedWithoutGivingTheAnswerAway() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 1, \"ok\": false, \"hint\": \"Gender\"}]}");
        JsonNode piece = fixes(user, id, Map.of(1, "la problème"), 200);
        JsonNode fix = piece.get("fixes").get(1);
        assertThat(fix.get("marks").toString()).isEqualTo("[{\"start\":0,\"end\":2}]");
        assertThat(piece.toString()).doesNotContain("le problème");
        assertThat(fixes(user, id, Map.of(0, "je suis allée"), 200).get("fixes").get(0).has("marks")).isFalse();
    }

    @Test
    void checkLocatesWhatIsStillWrongInTheNewText() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 1, \"ok\": false, \"hint\": \"Accent\"}]}");
        JsonNode fix = fixes(user, id, Map.of(1, "le  probleme"), 200).get("fixes").get(1);
        assertThat(fix.get("checked").asString()).isEqualTo("le probleme");
        assertThat(fix.get("marks").toString()).isEqualTo("[{\"start\":8,\"end\":9,\"accent\":\"è\"}]");
        JsonNode reworded = fixes(user, id, Map.of(1, "ce que je ne sais pas faire"), 200).get("fixes").get(1);
        assertThat(reworded.get("marks").toString()).isEqualTo("[]");
    }

    @Test
    void aFailedCheckLeavesTheMarksAsTheyWere() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.setFailing(true);
        JsonNode fix = fixes(user, id, Map.of(1, "le probleme"), 200).get("fixes").get(1);
        assertThat(fix.has("checked")).isFalse();
        assertThat(fix.has("marks")).isFalse();
    }

    @Test
    void aMisspelledFixTheAiAcceptsIsNotFixed() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 1, \"ok\": true}]}");
        JsonNode fix = fixes(user, id, Map.of(1, "le probleme"), 200).get("fixes").get(1);
        assertThat(fix.get("fixed").asBoolean()).isFalse();
        assertThat(fix.get("attempts").asInt()).isEqualTo(1);
        assertThat(fix.get("hint").asString()).isEqualTo("Nearly: check the accents on “probleme”.");
    }

    @Test
    void afterThreeWrongTriesTheAnswerIsShownAndOnlyTypingItCounts() throws Exception {
        long id = graded(user, "free", GRADE);
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 0, \"ok\": false, \"hint\": \"Agreement\"}]}");
        fixes(user, id, Map.of(0, "je suis allez"), 200);
        JsonNode second = fixes(user, id, Map.of(0, "je suis allés"), 200);
        assertThat(second.get("fixes").get(0).has("answer")).isFalse();
        JsonNode third = fixes(user, id, Map.of(0, "je suis alle"), 200);
        assertThat(third.get("fixes").get(0).get("attempts").asInt()).isEqualTo(3);
        assertThat(third.get("fixes").get(0).get("answer").asString()).isEqualTo("je suis allée");

        int calls = AI.requests().size();
        AI.replyWhen(CHECK, "{\"results\": [{\"index\": 0, \"ok\": true}]}");
        JsonNode stillWrong = fixes(user, id, Map.of(0, "j'y suis allée"), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(stillWrong.get("fixes").get(0).get("fixed").asBoolean()).isFalse();
        assertThat(stillWrong.get("fixes").get(0).get("hint").asString()).isEqualTo("“j'y” should be “je”.");
        assertThat(stillWrong.get("fixes").get(0).get("checked").asString()).isEqualTo("j'y suis allée");
        JsonNode typo = fixes(user, id, Map.of(0, "je suis allé"), 200);
        assertThat(typo.get("fixes").get(0).get("hint").asString()).isEqualTo("“allé” should be “allée”.");
        assertThat(typo.get("correctionsLeft").asInt()).isEqualTo(1);
        assertThat(fixes(user, id, Map.of(0, "je suis allée"), 200).get("status").asString()).isEqualTo("finished");
    }

    @Test
    void whenTheCheckFailsRewritesAreKeptAndExactMatchesStillCount() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        AI.setFailing(true);
        JsonNode piece = fixes(user, id, Map.of(0, "je suis allée", 1, "les problèmes"), 200);
        assertThat(piece.get("checkError").asString()).isEqualTo("The AI service is unavailable right now");
        assertThat(piece.get("fixes").get(0).get("fixed").asBoolean()).isTrue();
        JsonNode pending = piece.get("fixes").get(1);
        assertThat(pending.get("fixed").asBoolean()).isFalse();
        assertThat(pending.get("attempts").asInt()).isZero();
        assertThat(pending.get("rewrite").asString()).isEqualTo("les problèmes");
        assertThat(api.get(user, "/api/writing/tests/" + id, 200).get("fixes").get(1).get("rewrite").asString())
                .isEqualTo("les problèmes");
    }

    @Test
    void blankRewritesAndUnknownMistakesAreIgnored() throws Exception {
        long id = graded(user, "free", TWO_MISTAKES);
        int calls = AI.requests().size();
        JsonNode piece = fixes(user, id, Map.of(0, "   ", 7, "x"), 200);
        assertThat(AI.requests()).hasSize(calls);
        assertThat(piece.get("correctionsLeft").asInt()).isEqualTo(2);
    }

    @Test
    void aPieceWithNoMistakesIsFinishedStraightAway() throws Exception {
        long id = graded(user, "free", clean(18));
        JsonNode piece = api.get(user, "/api/writing/tests/" + id, 200);
        assertThat(piece.get("status").asString()).isEqualTo("finished");
        assertThat(piece.get("grade").get("correctedText").asString()).isEqualTo("Parfait.");
    }

    @Test
    void aTopicsPendingCorrectionsBlockTheNextTopicInThatLanguageButNotFreeWriting() throws Exception {
        long id = graded(user, "topic", CORRECTABLE_PASS);
        JsonNode refused = start(user, "fr", "topic", 409);
        assertThat(refused.get("message").asString()).contains("correct");
        start(user, "fr", "free", 201);
        start(user, "es", "topic", 201);
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        start(user, "fr", "topic", 201);
    }

    @Test
    void aFreePiecesPendingCorrectionsBlockNothingAndCanStillBeDone() throws Exception {
        long id = graded(user, "free", GRADE);
        long another = start(user, "fr", "free", 201).get("id").asLong();
        assertThat(another).isNotEqualTo(id);
        start(user, "fr", "topic", 201);
        assertThat(fixes(user, id, Map.of(0, "je suis allée"), 200).get("status").asString()).isEqualTo("finished");
    }

    @Test
    void anUnfinishedTopicStaysListedHoweverManyFreePiecesFollowIt() throws Exception {
        long topic = graded(user, "topic", GRADE);
        for (int i = 0; i < 21; i++) {
            CLOCK.advance(java.time.Duration.ofSeconds(1));
            graded(user, "free", GRADE);
        }
        JsonNode list = api.get(user, "/api/writing/tests?language=fr", 200);
        assertThat(list).hasSize(21);
        assertThat(list.get(20).get("id").asLong()).isEqualTo(topic);
        assertThat(list.get(20).get("status").asString()).isEqualTo("correcting");
    }

    @Test
    void anUngradedPieceDoesNotBlockAndCanBeGradedIntoCorrectionsLater() throws Exception {
        long id = start(user, "fr", "free", 201).get("id").asLong();
        AI.setFailing(true);
        JsonNode saved = submit(user, id, words(30), 200);
        assertThat(saved.get("status").asString()).isEqualTo("ungraded");
        assertThat(saved.get("gradeError").asString()).isEqualTo("The AI service is unavailable right now");
        start(user, "fr", "topic", 201);

        AI.setFailing(false);
        JsonNode graded = api.post(user, "/api/writing/tests/" + id + "/grade", "{}", 200);
        assertThat(graded.get("status").asString()).isEqualTo("correcting");
        assertThat(graded.has("gradeError")).isFalse();
        api.post(user, "/api/writing/tests/" + id + "/grade", "{}", 409);
    }

    @Test
    void fixesNeedAPieceThatIsWaitingForThem() throws Exception {
        long draftId = start(user, "fr", "free", 201).get("id").asLong();
        fixes(user, draftId, Map.of(0, "x"), 409);
        long done = graded(user, "topic", clean(18));
        fixes(user, done, Map.of(0, "x"), 409);
    }

    @Test
    void otherPeoplesPiecesAreInvisible() throws Exception {
        long id = graded(user, "free", GRADE);
        String other = api.signup();
        api.get(other, "/api/writing/tests/" + id, 404);
        draft(other, id, "x", 404);
        submit(other, id, words(30), 404);
        fixes(other, id, Map.of(0, "je suis allée"), 404);
    }
}
