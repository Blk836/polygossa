package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingimprove",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingImproveApiTest extends WritingApiBase {

    private static final String COACH = "You are a writing coach";

    @Autowired
    JdbcTemplate jdbc;

    private static String scores(int task, int grammar, int vocabulary, int coherence, String corrections) {
        return """
                {"level": "A1", "rubric": {"task": {"score": %d}, "grammar": {"score": %d}, "vocabulary": {"score": %d},
                 "coherence": {"score": %d}}, "corrections": [%s], "correctedText": "Je mange du pain.", "summary": "s"}
                """.formatted(task, grammar, vocabulary, coherence, corrections);
    }

    private static final String MISTAKE =
            "{\"original\": \"je suis allé\", \"corrected\": \"je suis allée\", \"explanation\": \"Agreement\"}";

    private static final String SUGGESTIONS = """
            {"suggestions": {"task": [{"quote": "", "advice": "Add a time"}],
             "grammar": [{"quote": "Je mange", "advice": "Check each verb"}, {"quote": "not there", "advice": "Accents"}],
             "vocabulary": [{"quote": "du pain", "advice": "Name the meal"}, {"advice": "Try d'habitude"},
                            {"advice": "Say when"}, {"advice": "A fourth"}, {"advice": "  "}],
             "coherence": [{"advice": "Link the sentences"}]}}
            """;

    private void coach() {
        AI.replyWhen(COACH, SUGGESTIONS);
    }

    private String path(long id, String action) {
        return "/api/writing/tests/" + id + action;
    }

    private JsonNode suggest(long id, String part, int status) throws Exception {
        return api.post(user, path(id, "/suggestions"),
                part == null ? "{}" : "{\"part\":\"" + part + "\"}", status);
    }

    private JsonNode revise(long id, String text, int status) throws Exception {
        return api.post(user, path(id, "/revision"), json.writeValueAsString(Map.of("content", text)), status);
    }

    private JsonNode piece(long id) throws Exception {
        return api.get(user, path(id, ""), 200);
    }

    private long missed() throws Exception {
        return submitted("topic", scores(5, 2, 4, 5, ""));
    }

    private long submitted(String kind, String grade) throws Exception {
        AI.reply(grade);
        long id = start(user, "fr", kind, 201).get("id").asLong();
        submit(user, id, words(60), 200);
        return id;
    }

    @Test
    void suggestionsForAPartAreAskedForOnceAndKept() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        coach();
        int calls = AI.requests().size();
        JsonNode vocabulary = suggest(id, "vocabulary", 200).get("improve").get("suggestions").get("vocabulary");
        assertThat(vocabulary).hasSize(3);
        assertThat(vocabulary.get(0).get("quote").asString()).isEqualTo("du pain");
        assertThat(vocabulary.get(0).get("advice").asString()).isEqualTo("Name the meal");
        assertThat(vocabulary.get(1).path("quote").asString("")).isEmpty();
        assertThat(AI.requests()).hasSize(calls + 1);
        assertThat(AI.requests().getLast()).contains("French").contains("Je mange du pain.").contains("vocabulary")
                .contains("never write the new sentence").contains(MODEL);
        suggest(id, "vocabulary", 200);
        assertThat(AI.requests()).hasSize(calls + 1);
        assertThat(piece(id).get("improve").get("suggestions").get("vocabulary")).hasSize(3);
    }

    @Test
    void afterARevisionSuggestionsAreAboutTheRevision() throws Exception {
        long id = submitted("topic", scores(5, 4, 3, 5, ""));
        coach();
        suggest(id, null, 200);
        String revised = words(61) + " je suis allé";
        AI.reply(scores(5, 5, 3, 4, MISTAKE));
        assertThat(revise(id, revised, 200).get("improve").get("suggestions")).isEmpty();
        int calls = AI.requests().size();
        AI.replyWhen(COACH, "{\"suggestions\": {\"vocabulary\": [{\"quote\": \"je suis\", \"advice\": \"New\"}]}}");
        JsonNode fresh = suggest(id, "vocabulary", 200).get("improve").get("suggestions").get("vocabulary");
        assertThat(fresh.get(0).get("advice").asString()).isEqualTo("New");
        assertThat(fresh.get(0).get("quote").asString()).isEqualTo("je suis");
        assertThat(AI.requests().getLast()).contains(revised).contains("vocabulary 3 / 5").contains("Agreement")
                .doesNotContain("already corrected");
        suggest(id, "vocabulary", 200);
        assertThat(AI.requests()).hasSize(calls + 1);
        suggest(id, "grammar", 400);
        AI.replyWhen(COACH, SUGGESTIONS);
        assertThat(suggest(id, "coherence", 200).get("improve").get("suggestions")).hasSize(2);
    }

    @Test
    void suggestionsKeptFromBeforeTheRevisionAreNotShown() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        coach();
        suggest(id, "vocabulary", 200);
        AI.reply(scores(5, 4, 3, 4, ""));
        revise(id, words(61), 200);
        jdbc.update("update writing_tests set improve_json = (improve_json::jsonb - 'about' || "
                + "'{\"suggestions\": {\"vocabulary\": [{\"advice\": \"Old\"}]}}')::text where id = ?", id);
        assertThat(piece(id).get("improve").get("suggestions")).isEmpty();
        assertThat(suggest(id, "vocabulary", 200).toString()).contains("Name the meal").doesNotContain("Old");
    }

    @Test
    void suggestionsStayUntilTheRevisionIsMarked() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        coach();
        suggest(id, "vocabulary", 200);
        AI.setFailing(true);
        assertThat(revise(id, words(61), 200).get("improve").get("suggestions")).hasSize(1);
        AI.setFailing(false);
        AI.reply(scores(5, 4, 4, 4, ""));
        assertThat(api.post(user, path(id, "/revision/grade"), "{}", 200).get("improve").get("suggestions")).isEmpty();
    }

    private static String corrected(String original, String corrected) {
        return "{\"original\": \"" + original + "\", \"corrected\": \"" + corrected + "\", \"explanation\": \"E\"}";
    }

    @Test
    void aRevisionIsMarkedKnowingWhatWasSaidBefore() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, corrected("je suis allé", "je suis allée")));
        assertThat(AI.requests().getLast()).doesNotContain("last version");
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        String mine = words(60) + " je suis allée hier. Aussi le goût.";
        AI.reply(scores(5, 4, 4, 4, corrected("Aussi le goût", "De plus, le goût")));
        revise(id, mine, 200);
        assertThat(AI.requests().getLast()).contains("last version").contains("Je mange du pain.")
                .contains("je suis allé -> je suis allée");

        String again = words(60) + " je suis allée hier. De plus, le goût. Il mange.";
        AI.reply(scores(5, 4, 4, 4, corrected("je suis allée", "j'y suis allée")));
        JsonNode second = revise(id, again, 200).get("improve").get("revision").get("grade");
        assertThat(second.get("corrections")).isEmpty();
        assertThat(second.get("tips").get(0).get("better").asString()).isEqualTo("j'y suis allée");
        assertThat(AI.requests().getLast()).contains("Aussi le goût -> De plus, le goût");

        AI.reply(scores(5, 4, 4, 4, corrected("De plus, le goût", "En plus, le goût") + ","
                + corrected("Il mange", "Il mangeait") + "," + corrected("fin", "la fin")));
        JsonNode third = revise(id, again + " fin", 200).get("improve").get("revision").get("grade");
        assertThat(third.get("tips")).hasSize(1);
        assertThat(third.get("corrections")).hasSize(2);
        assertThat(third.get("corrections").get(0).get("missed").asBoolean()).isTrue();
        assertThat(third.get("corrections").get(1).has("missed")).isFalse();
    }

    @Test
    void grammarSuggestionsGetTheMistakesAndOnlyQuoteWhatIsInTheText() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, MISTAKE));
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        coach();
        JsonNode grammar = suggest(id, "grammar", 200).get("improve").get("suggestions").get("grammar");
        assertThat(AI.requests().getLast()).contains("je suis allé").contains("group");
        assertThat(grammar.get(0).get("quote").asString()).isEqualTo("Je mange");
        assertThat(grammar.get(1).path("quote").asString("")).isEmpty();
    }

    @Test
    void onlyAPartBelowFiveCanBeImprovedAndRevisingWaitsForTheCorrections() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        suggest(id, "task", 400);
        suggest(id, "spelling", 400);
        suggest(id, null, 400);
        long correcting = submitted("free", scores(5, 4, 4, 4, MISTAKE));
        suggest(correcting, null, 400);
        revise(correcting, words(60), 409);
        draftRevision(correcting, "x", 409);
    }

    @Test
    void aPassNeverRequiresARevisionNorDoesFreeWriting() throws Exception {
        assertThat(piece(submitted("topic", scores(5, 4, 4, 4, ""))).get("status").asString()).isEqualTo("finished");
        long free = submitted("free", scores(1, 1, 1, 1, ""));
        assertThat(piece(free).get("status").asString()).isEqualTo("finished");
        coach();
        assertThat(suggest(free, "vocabulary", 200).get("improve").get("suggestions").has("vocabulary")).isTrue();
        draftRevision(free, "pas fini", 200);
        assertThat(piece(free).get("improve").get("draft").asString()).isEqualTo("pas fini");
        start(user, "fr", "topic", 201);
    }

    @Test
    void aMissIsFinishedByOneRevisionWhateverItScores() throws Exception {
        long id = submitted("topic", scores(5, 2, 4, 5, MISTAKE));
        assertThat(piece(id).get("status").asString()).isEqualTo("correcting");
        JsonNode fixed = fixes(user, id, Map.of(0, "je suis allée"), 200);
        assertThat(fixed.get("status").asString()).isEqualTo("strengthening");
        assertThat(fixed.get("improve").get("required").get(0).asString()).isEqualTo("grammar");
        assertThat(fixed.get("improve").get("required")).hasSize(1);
        assertThat(fixed.get("grade").get("correctedText").asString()).isEqualTo("Je mange du pain.");
        assertThat(start(user, "fr", "topic", 409).get("message").asString()).contains("Strengthen your last topic");
        start(user, "es", "topic", 201);
        start(user, "fr", "free", 201);

        AI.reply(scores(1, 1, 1, 1, MISTAKE));
        JsonNode done = revise(id, words(61), 200);
        assertThat(done.get("status").asString()).isEqualTo("finished");
        assertThat(done.get("improve").get("revision").get("grade").get("corrections")).hasSize(1);
        assertThat(done.get("improve").get("revision").get("content").asString()).isEqualTo(words(61));
        start(user, "fr", "topic", 201);
    }

    @Test
    void aMissWithNoMistakesGoesStraightToStrengtheningAndGetsAllItsSuggestionsInOneCall() throws Exception {
        long id = submitted("topic", scores(4, 2, 2, 5, ""));
        assertThat(piece(id).get("status").asString()).isEqualTo("strengthening");
        coach();
        int calls = AI.requests().size();
        JsonNode suggestions = suggest(id, null, 200).get("improve").get("suggestions");
        assertThat(suggestions.has("grammar") && suggestions.has("vocabulary")).isTrue();
        assertThat(suggestions.has("task")).isFalse();
        suggest(id, null, 200);
        assertThat(AI.requests()).hasSize(calls + 1);
    }

    @Test
    void theRequiredDraftIsKept() throws Exception {
        long id = missed();
        draftRevision(id, "à moitié", 200);
        JsonNode again = piece(id);
        assertThat(again.get("status").asString()).isEqualTo("strengthening");
        assertThat(again.get("improve").get("draft").asString()).isEqualTo("à moitié");
        revise(id, words(61), 200);
        assertThat(piece(id).get("improve").has("draft")).isFalse();
    }

    private int passes() throws Exception {
        int n = 0;
        for (JsonNode skill : ladder(user, "fr").get("skills")) {
            n += skill.get("passed").asInt();
        }
        return n;
    }

    @Test
    void aRevisionThatReachesTheBarPassesThePieceForGood() throws Exception {
        long id = missed();
        AI.reply(scores(5, 3, 5, 5, ""));
        JsonNode close = revise(id, words(61), 200);
        assertThat(close.get("passed").asBoolean()).isFalse();
        assertThat(close.has("revisedPoints")).isFalse();
        assertThat(close.get("improve").get("passReasons").get(0).asString()).isEqualTo("grammar needs at least 4 / 5");
        assertThat(passes()).isZero();

        String levelBefore = api.get(user, "/api/levels?language=fr", 200).get("writing").toString();
        AI.reply(scores(4, 4, 5, 4, ""));
        JsonNode done = revise(id, words(62), 200);
        assertThat(done.get("passed").asBoolean()).isTrue();
        assertThat(done.get("points").asInt()).isEqualTo(16);
        assertThat(done.get("revisedPoints").asInt()).isEqualTo(17);
        assertThat(done.get("improve").get("passReasons")).isEmpty();
        assertThat(done.get("content").asString()).isEqualTo(words(60));
        assertThat(passes()).isEqualTo(1);
        assertThat(api.get(user, "/api/writing/topics?language=fr", 200).toString()).contains("\"points\":17");
        assertThat(api.get(user, "/api/levels?language=fr", 200).get("writing")).hasToString(levelBefore);

        AI.reply(scores(1, 1, 1, 1, ""));
        JsonNode worse = revise(id, words(63), 200);
        assertThat(worse.get("passed").asBoolean()).isTrue();
        assertThat(worse.get("revisedPoints").asInt()).isEqualTo(17);
        assertThat(passes()).isEqualTo(1);
    }

    @Test
    void aRevisionHandedInBeforeRevisionsCouldPassCounts() throws Exception {
        long id = missed();
        AI.reply(scores(4, 4, 4, 4, ""));
        revise(id, words(61), 200);
        jdbc.update("update writing_tests set improve_json = (improve_json::jsonb - 'best')::text where id = ?", id);
        assertThat(piece(id).get("passed").asBoolean()).isTrue();
        assertThat(passes()).isEqualTo(1);
    }

    @Test
    void aRevisionMarkedLaterCanPassAndAFreePieceNeverHasAPass() throws Exception {
        long id = missed();
        AI.setFailing(true);
        revise(id, words(61), 200);
        AI.setFailing(false);
        AI.reply(scores(4, 4, 4, 4, ""));
        assertThat(api.post(user, path(id, "/revision/grade"), "{}", 200).get("passed").asBoolean()).isTrue();
        long free = submitted("free", scores(1, 1, 1, 1, ""));
        AI.reply(scores(5, 5, 5, 5, ""));
        JsonNode revised = revise(free, words(61), 200);
        assertThat(revised.has("passed") || revised.has("revisedPoints") || revised.get("improve").has("passReasons")).isFalse();
    }

    @Test
    void handingInJustTheCorrectionsIsMarked() throws Exception {
        String fixed = words(60) + " je suis allée";
        AI.reply(scores(5, 3, 4, 4, MISTAKE).replace("Je mange du pain.", fixed));
        long id = start(user, "fr", "topic", 201).get("id").asLong();
        submit(user, id, words(60) + " je suis allé", 200);
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        AI.reply(scores(5, 5, 4, 4, ""));
        JsonNode revised = revise(id, fixed, 200);
        assertThat(revised.get("improve").get("revision").get("grade").get("rubric").get(1).get("score").asInt()).isEqualTo(5);
        assertThat(revised.get("passed").asBoolean()).isTrue();
        assertThat(revise(id, fixed, 400).get("message").asString()).contains("Change something");
    }

    @Test
    void anUnchangedOrTooShortRevisionIsRefusedWithoutTheAi() throws Exception {
        AI.reply(scores(5, 2, 4, 5, "").replace("Je mange du pain.", words(60)));
        long id = start(user, "fr", "topic", 201).get("id").asLong();
        submit(user, id, words(60), 200);
        int calls = AI.requests().size();
        assertThat(revise(id, "  " + words(60).replace(" ", "  "), 400).get("message").asString()).contains("Change something");
        assertThat(revise(id, words(49), 400).get("message").asString()).contains("50");
        revise(id, " ", 400);
        assertThat(AI.requests()).hasSize(calls);
        revise(id, words(61), 200);
        assertThat(revise(id, words(61), 400).get("message").asString()).contains("Change something");
        assertThat(revise(id, words(62), 200).get("improve").get("revision").get("content").asString())
                .isEqualTo(words(62));
    }

    @Test
    void whenSuggestionsFailTheRevisionIsStillOpen() throws Exception {
        long id = missed();
        AI.setFailing(true);
        suggest(id, null, 502);
        AI.setFailing(false);
        AI.reply("{}");
        suggest(id, null, 502);
        assertThat(piece(id).get("improve").get("suggestions")).isEmpty();
        AI.reply(scores(5, 4, 4, 5, ""));
        assertThat(revise(id, words(61), 200).get("status").asString()).isEqualTo("finished");
    }

    @Test
    void aRevisionTheAiCantMarkIsSavedFinishesThePieceAndCanBeMarkedLater() throws Exception {
        long id = missed();
        AI.setFailing(true);
        JsonNode saved = revise(id, words(61), 200);
        assertThat(saved.get("status").asString()).isEqualTo("finished");
        JsonNode revision = saved.get("improve").get("revision");
        assertThat(revision.has("grade")).isFalse();
        assertThat(revision.get("error").asString()).isEqualTo("The AI service is unavailable right now");
        AI.setFailing(false);
        AI.reply(scores(5, 4, 4, 5, ""));
        JsonNode marked = api.post(user, path(id, "/revision/grade"), "{}", 200).get("improve").get("revision");
        assertThat(marked.has("grade")).isTrue();
        assertThat(marked.has("error")).isFalse();
        api.post(user, path(id, "/revision/grade"), "{}", 409);
    }

    @Test
    void piecesFinishedBeforeStayFinishedAndCanBeImprovedByChoice() throws Exception {
        long id = missed();
        jdbc.update("update writing_tests set strengthening = false, finished_at = now(), improve_json = null where id = ?", id);
        JsonNode old = piece(id);
        assertThat(old.get("status").asString()).isEqualTo("finished");
        coach();
        suggest(id, "grammar", 200);
        start(user, "fr", "topic", 201);
    }

    @Test
    void otherPeoplesPiecesCantBeImproved() throws Exception {
        long id = missed();
        user = api.signup();
        suggest(id, null, 404);
        revise(id, words(61), 404);
        draftRevision(id, "x", 404);
        api.post(user, path(id, "/revision/grade"), "{}", 404);
    }

    @Test
    void suggestionsWhileCorrectingComeFromMyOwnTextAndGiveNoAnswerAway() throws Exception {
        long id = submitted("topic", scores(5, 2, 4, 5, MISTAKE).replace("je suis allé\"", "mot mot mot mot\""));
        AI.replyWhen(COACH, """
                {"suggestions": {"grammar": [{"quote": "mot mot mot mot mot", "advice": "Check the agreement"},
                 {"quote": "", "advice": "Write Je suis allée instead"}, {"quote": "", "advice": "Watch your verbs"}],
                 "vocabulary": [{"quote": "mot mot mot mot mot", "advice": "Vary your words"}]}}
                """);
        JsonNode piece = suggest(id, "grammar", 200);
        assertThat(piece.get("status").asString()).isEqualTo("correcting");
        assertThat(piece.get("improve").get("required")).hasSize(1);
        JsonNode grammar = piece.get("improve").get("suggestions").get("grammar");
        assertThat(grammar).hasSize(2);
        assertThat(grammar.get(0).get("quote").asString()).isEqualTo("mot mot mot mot mot");
        assertThat(grammar.get(1).get("advice").asString()).isEqualTo("Watch your verbs");
        assertThat(piece.toString()).doesNotContain("allée").doesNotContain("Je mange du pain.");
        assertThat(AI.requests().getLast()).contains(words(60)).contains("never reveal")
                .doesNotContain("allée").doesNotContain("Je mange du pain.");
        int calls = AI.requests().size();
        assertThat(fixes(user, id, Map.of(0, "je suis allée"), 200).get("status").asString()).isEqualTo("strengthening");
        assertThat(suggest(id, null, 200).get("improve").get("suggestions").get("grammar")).hasSize(2);
        assertThat(AI.requests()).hasSize(calls);
    }

    @Test
    void everyPartCanQuoteMyWordsWithAMistakeIHaveNotFixed() throws Exception {
        long id = submitted("topic", scores(5, 2, 3, 5, MISTAKE).replace("je suis allé\"", "mot mot mot mot\""));
        AI.replyWhen(COACH, """
                {"suggestions": {"vocabulary": [{"quote": "mot mot mot mot mot", "advice": "Vary"},
                 {"quote": "je suis allée", "advice": "Try another verb"}, {"advice": "Write je suis allée"}]}}
                """);
        JsonNode piece = suggest(id, "vocabulary", 200);
        JsonNode vocabulary = piece.get("improve").get("suggestions").get("vocabulary");
        assertThat(vocabulary).hasSize(2);
        assertThat(vocabulary.get(0).get("quote").asString()).isEqualTo("mot mot mot mot mot");
        assertThat(vocabulary.get(1).has("quote")).isFalse();
        assertThat(piece.toString()).doesNotContain("allée");
        assertThat(AI.requests().getLast()).doesNotContain("copied exactly from the listed mistakes")
                .contains("as the learner wrote it");
    }

    @Test
    void theRequiredStepCanAskForAnyOnePart() throws Exception {
        long id = submitted("topic", scores(5, 2, 4, 4, ""));
        AI.replyWhen(COACH, "{\"suggestions\": {\"grammar\": [{\"advice\": \"Check each verb\"}]}}");
        JsonNode first = suggestAll(id, 200);
        assertThat(first.get("status").asString()).isEqualTo("strengthening");
        assertThat(first.get("improve").get("suggestions").get("vocabulary")).isEmpty();
        coach();
        JsonNode found = suggest(id, "vocabulary", 200).get("improve").get("suggestions");
        assertThat(found.get("vocabulary")).hasSize(3);
        assertThat(found.get("coherence")).isEmpty();
        suggest(id, "task", 400);
    }

    @Test
    void theCoachIsToldTheTipsSoItDoesNotRepeatThem() throws Exception {
        String tip = "\"tips\": [{\"original\": \"ri beaucoup\", \"better\": \"beaucoup ri\", \"explanation\": \"Order\", \"part\": \"grammar\"}], \"summary\"";
        long id = submitted("topic", scores(5, 4, 4, 4, "").replace("\"summary\"", tip));
        assertThat(piece(id).get("grade").get("tips").get(0).get("part").asString()).isEqualTo("grammar");
        coach();
        suggestAll(id, 200);
        assertThat(AI.requests().getLast()).contains("ri beaucoup -> beaucoup ri").contains("don't repeat");
    }

    @Test
    void grammarSuggestionsQuoteTheMistakeAsIWroteItOnceCorrected() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, MISTAKE));
        fixes(user, id, Map.of(0, "je suis allée"), 200);
        AI.replyWhen(COACH, "{\"suggestions\": {\"grammar\": [{\"quote\": \"je suis allé\", \"advice\": \"Agreement\"}]}}");
        JsonNode grammar = suggest(id, "grammar", 200).get("improve").get("suggestions").get("grammar");
        assertThat(grammar.get(0).get("quote").asString()).isEqualTo("je suis allé");
        assertThat(AI.requests().getLast()).contains("copied exactly from the listed mistakes");
    }

    private long withMyOwnWording(String mistakes) throws Exception {
        AI.reply(scores(5, 4, 4, 4, mistakes));
        long id = start(user, "fr", "topic", 201).get("id").asLong();
        submit(user, id, words(60) + " j'ai allé au marché avec ma frère.", 200);
        AI.replyWhen("Rewrites to check", "{\"results\": [{\"index\": 0, \"ok\": true}]}");
        fixes(user, id, Map.of(0, "j'ai été", 1, "mon frère"), 200);
        return id;
    }

    @Test
    void aRevisionStartsFromMyOwnAcceptedWording() throws Exception {
        long id = withMyOwnWording(corrected("j'ai allé", "je suis allé") + "," + corrected("ma frère", "mon frère"));
        String mine = words(60) + " j'ai été au marché avec mon frère.";
        assertThat(piece(id).get("improve").get("start").asString()).isEqualTo(mine);
        coach();
        suggest(id, "vocabulary", 200);
        assertThat(AI.requests().getLast()).contains(mine);

        AI.reply(scores(5, 4, 4, 4, corrected("j'ai été", "je suis allé")));
        JsonNode grade = revise(id, mine + " Il mange.", 200).get("improve").get("revision").get("grade");
        assertThat(AI.requests().getLast()).contains("The learner's last version:\\n" + mine).contains("j'ai allé -> j'ai été");
        assertThat(grade.get("corrections")).isEmpty();
        assertThat(grade.get("tips").get(0).get("original").asString()).isEqualTo("j'ai été");
    }

    @Test
    void aRevisionStartsFromTheCorrectedTextWithoutMyOwnWordingOrWhenAMistakeIsNotInMyText() throws Exception {
        long same = submitted("topic", scores(5, 4, 4, 4, MISTAKE));
        fixes(user, same, Map.of(0, "je suis allée"), 200);
        assertThat(piece(same).get("improve").has("start")).isFalse();
        user = api.signup();
        long lost = withMyOwnWording(corrected("j'ai allé", "je suis allé") + "," + corrected("ma soeur", "mon frère"));
        assertThat(piece(lost).get("improve").has("start")).isFalse();
    }

    @Test
    void aPassHasNothingRequiredWhileCorrecting() throws Exception {
        JsonNode piece = piece(submitted("topic", scores(5, 4, 4, 4, MISTAKE)));
        assertThat(piece.get("status").asString()).isEqualTo("correcting");
        assertThat(piece.get("improve").has("required")).isFalse();
    }

    @Test
    void aFixCheckedWhileSuggestionsLoadLosesNeither() throws Exception {
        long id = submitted("topic", scores(5, 2, 4, 5, MISTAKE));
        AI.replyWhen(COACH, SUGGESTIONS);
        AI.replyWhen("You check a learner's corrections", "{\"results\": [{\"index\": 0, \"ok\": false, \"hint\": \"Gender\"}]}");
        AI.delay(java.time.Duration.ofMillis(900));
        try (var pool = java.util.concurrent.Executors.newSingleThreadExecutor()) {
            var fix = pool.submit(() -> fixes(user, id, Map.of(0, "je suis allez"), 200));
            Thread.sleep(400);
            suggest(id, "grammar", 200);
            fix.get();
        }
        JsonNode piece = piece(id);
        assertThat(piece.get("fixes").get(0).get("attempts").asInt()).isEqualTo(1);
        assertThat(piece.get("improve").get("suggestions").has("grammar")).isTrue();
    }

    private JsonNode suggestAll(long id, int status) throws Exception {
        return api.post(user, path(id, "/suggestions"), "{\"all\":true}", status);
    }

    private void untilAsked(int calls) throws Exception {
        for (int i = 0; i < 100 && AI.requests().size() < calls; i++) {
            Thread.sleep(20);
        }
        assertThat(AI.requests()).hasSize(calls);
    }

    @Test
    void everyPartBelowFiveIsFilledInWithOneCallAndOnlyOnce() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        coach();
        int calls = AI.requests().size();
        JsonNode suggestions = suggestAll(id, 200).get("improve").get("suggestions");
        assertThat(suggestions.propertyNames()).containsExactlyInAnyOrder("grammar", "vocabulary", "coherence");
        suggestAll(id, 200);
        suggest(id, "vocabulary", 200);
        assertThat(AI.requests()).hasSize(calls + 1);
    }

    @Test
    void aPieceWithFullMarksAsksForNothing() throws Exception {
        long id = submitted("topic", scores(5, 5, 5, 5, ""));
        int calls = AI.requests().size();
        assertThat(suggestAll(id, 200).get("improve").get("suggestions")).isEmpty();
        assertThat(AI.requests()).hasSize(calls);
    }

    @Test
    void twoRequestsAtOnceMakeOneCall() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        coach();
        AI.delay(java.time.Duration.ofMillis(500));
        int calls = AI.requests().size();
        try (var pool = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var one = pool.submit(() -> suggestAll(id, 200));
            var two = pool.submit(() -> suggestAll(id, 200));
            assertThat(one.get().get("improve").get("suggestions")).hasSize(3);
            assertThat(two.get().get("improve").get("suggestions")).hasSize(3);
        }
        assertThat(AI.requests()).hasSize(calls + 1);
    }

    @Test
    void aPartTheAiHasNothingForIsNotAskedAgainUntilIAsk() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 5, ""));
        AI.replyWhen(COACH, "{\"suggestions\": {\"grammar\": [{\"advice\": \"Check each verb\"}], \"vocabulary\": []}}");
        int calls = AI.requests().size();
        JsonNode suggestions = suggestAll(id, 200).get("improve").get("suggestions");
        assertThat(suggestions.get("grammar")).hasSize(1);
        assertThat(suggestions.get("vocabulary")).isEmpty();
        suggestAll(id, 200);
        assertThat(AI.requests()).hasSize(calls + 1);
        coach();
        JsonNode again = suggest(id, "vocabulary", 200).get("improve").get("suggestions");
        assertThat(again.get("vocabulary")).hasSize(3);
        assertThat(again.get("grammar").get(0).get("advice").asString()).isEqualTo("Check each verb");
    }

    @Test
    void whenNothingComesBackForAnyPartItCanBeTriedAgain() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        AI.setFailing(true);
        suggestAll(id, 502);
        AI.setFailing(false);
        AI.replyWhen(COACH, "{}");
        suggestAll(id, 502);
        coach();
        assertThat(suggestAll(id, 200).get("improve").get("suggestions")).hasSize(3);
    }

    @Test
    void aFixDoesNotWaitForTheSuggestions() throws Exception {
        long id = submitted("topic", scores(5, 2, 4, 5, MISTAKE));
        coach();
        int calls = AI.requests().size();
        AI.slowNext(java.time.Duration.ofMillis(1500));
        try (var pool = java.util.concurrent.Executors.newSingleThreadExecutor()) {
            var loading = pool.submit(() -> suggestAll(id, 200));
            untilAsked(calls + 1);
            assertThat(fixes(user, id, Map.of(0, "je suis allée"), 200).get("status").asString())
                    .isEqualTo("strengthening");
            assertThat(loading.isDone()).isFalse();
            loading.get();
        }
        JsonNode piece = piece(id);
        assertThat(piece.get("fixes").get(0).get("fixed").asBoolean()).isTrue();
        assertThat(piece.get("improve").get("suggestions")).hasSize(2);
    }

    @Test
    void suggestionsThatArriveAfterARevisionIsMarkedAreDropped() throws Exception {
        long id = submitted("topic", scores(5, 4, 4, 4, ""));
        coach();
        int calls = AI.requests().size();
        AI.slowNext(java.time.Duration.ofMillis(1500));
        try (var pool = java.util.concurrent.Executors.newSingleThreadExecutor()) {
            var loading = pool.submit(() -> suggestAll(id, 200));
            untilAsked(calls + 1);
            AI.reply(scores(5, 5, 4, 4, ""));
            revise(id, words(61), 200);
            assertThat(loading.isDone()).isFalse();
            assertThat(loading.get().get("improve").get("suggestions")).isEmpty();
        }
        assertThat(piece(id).get("improve").get("suggestions")).isEmpty();
        assertThat(suggestAll(id, 200).get("improve").get("suggestions").propertyNames())
                .containsExactlyInAnyOrder("vocabulary", "coherence");
    }

    private JsonNode draftRevision(long id, String text, int status) throws Exception {
        return api.put(user, path(id, "/revision/draft"), json.writeValueAsString(Map.of("content", text)), status);
    }
}
