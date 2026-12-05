package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;

@SpringBootTest(properties = {
        "test.database=writingpractice",
        "app.seed-samples=false",
        "app.openai.api-key=test-key",
        "app.openai.model=test-model",
        "app.openai.writing-model=" + WritingApiBase.MODEL,
        "app.openai.timeout=2s"
})
@AutoConfigureMockMvc
@Import(WritingApiBase.Clocks.class)
class WritingPracticeApiTest extends WritingApiBase {

    @Autowired
    JdbcTemplate jdbc;

    private static String situation(String id) {
        return PromptBank.load().forLevel(id.substring(0, 2)).stream().filter(p -> p.id().equals(id)).findFirst()
                .orElseThrow().situation();
    }

    @Test
    void freeWritingStartsAsADraftWithNoTopicLevelOrClock() throws Exception {
        JsonNode piece = start(user, "fr", "free", 201);
        assertThat(piece.get("kind").asString()).isEqualTo("free");
        assertThat(piece.get("status").asString()).isEqualTo("draft");
        assertThat(piece.get("minWords").asInt()).isEqualTo(3);
        assertThat(piece.has("prompt")).isFalse();
        assertThat(piece.has("level")).isFalse();
        assertThat(piece.has("deadline")).isFalse();
        assertThat(piece.has("timeLimitSeconds")).isFalse();
    }

    @Test
    void everyoneStartsTheTopicLadderAtTheFirstA1Topic() throws Exception {
        JsonNode piece = start(user, "fr", "topic", 201);
        assertThat(piece.get("kind").asString()).isEqualTo("topic");
        assertThat(piece.get("level").asString()).isEqualTo("A1");
        assertThat(piece.get("prompt").asString()).isEqualTo(situation("A1-01"));
        assertThat(piece.get("minWords").asInt()).isEqualTo(25);
        JsonNode ladder = ladder(user, "fr");
        assertThat(ladder.get("level").asString()).isEqualTo("A1");
        assertThat(ladder.get("passed").asInt()).isZero();
        assertThat(ladder.get("needed").asInt()).isEqualTo(3);
    }

    @Test
    void theLevelInTheRequestIsIgnored() throws Exception {
        JsonNode piece = api.post(user, "/api/writing/tests", "{\"language\":\"fr\",\"kind\":\"topic\",\"level\":\"C2\"}", 201);
        assertThat(piece.get("level").asString()).isEqualTo("A1");
    }

    @Test
    void aDraftIsKeptWithNoTimeLimitAndStartingAgainReturnsIt() throws Exception {
        long topic = start(user, "fr", "topic", 201).get("id").asLong();
        long free = start(user, "fr", "free", 201).get("id").asLong();
        assertThat(free).isNotEqualTo(topic);
        draft(user, topic, "Je m'appelle", 200);
        CLOCK.advance(Duration.ofDays(3));
        JsonNode again = start(user, "fr", "topic", 201);
        assertThat(again.get("id").asLong()).isEqualTo(topic);
        assertThat(again.get("content").asString()).isEqualTo("Je m'appelle");
        assertThat(again.get("status").asString()).isEqualTo("draft");
        assertThat(start(user, "fr", "free", 201).get("id").asLong()).isEqualTo(free);
        submit(user, topic, words(30), 200);
    }

    @Test
    void freeWritingNeedsAtLeastASentence() throws Exception {
        long id = start(user, "fr", "free", 201).get("id").asLong();
        assertThat(submit(user, id, "deux mots", 400).get("message").asString()).contains("sentence");
        submit(user, id, "   ", 400);
        assertThat(AI.requests()).isEmpty();
        assertThat(submit(user, id, "trois petits mots", 200).get("status").asString()).isEqualTo("correcting");
    }

    @Test
    void aTopicNeedsTheLevelsMinimum() throws Exception {
        long id = start(user, "fr", "topic", 201).get("id").asLong();
        assertThat(submit(user, id, words(24), 400).get("message").asString()).contains("25");
        assertThat(AI.requests()).isEmpty();
    }

    @Test
    void freeWritingIsGradedOnLanguageAloneWithTheWritingModel() throws Exception {
        long id = start(user, "fr", "free", 201).get("id").asLong();
        JsonNode piece = submit(user, id, words(30), 200);
        assertThat(piece.get("grade").get("rubric")).hasSize(3);
        assertThat(piece.get("grade").get("rubric").toString()).doesNotContain("\"task\"");
        assertThat(piece.get("points").asInt()).isEqualTo(11);
        assertThat(piece.get("outOf").asInt()).isEqualTo(15);
        JsonNode request = json.readTree(AI.requests().getFirst());
        assertThat(request.get("model").asString()).isEqualTo(MODEL);
        assertThat(request.get("temperature").asDouble()).isZero();
        assertThat(request.toString()).doesNotContain("five minutes").doesNotContain("timed").doesNotContain("0-100");
        assertThat(piece.get("gradeModel").asString()).isEqualTo(MODEL);
        assertThat(piece.get("gradePromptVersion").asString()).isEqualTo(app.lector.ai.WritingGrader.PROMPT_VERSION);
    }

    @Test
    void aTopicIsGradedOnTheTaskWithItsSituationInThePrompt() throws Exception {
        JsonNode t = start(user, "fr", "topic", 201);
        JsonNode piece = submit(user, t.get("id").asLong(), words(30), 200);
        assertThat(piece.get("grade").get("rubric")).hasSize(4);
        assertThat(piece.get("points").asInt()).isEqualTo(15);
        assertThat(piece.get("outOf").asInt()).isEqualTo(20);
        assertThat(piece.get("wordCount").asInt()).isEqualTo(30);
        assertThat(AI.requests().getFirst()).contains("French").contains("mot mot")
                .contains(t.get("prompt").asString().substring(0, 20));
    }

    @Test
    void threeTopicsOfFourteenOrMoreMoveUpALevelAndThirteenDoesNot() throws Exception {
        graded(user, "topic", clean(14));
        graded(user, "topic", clean(13));
        graded(user, "topic", clean(17));
        JsonNode ladder = ladder(user, "fr");
        assertThat(ladder.get("level").asString()).isEqualTo("A1");
        assertThat(ladder.get("passed").asInt()).isEqualTo(2);
        assertThat(start(user, "fr", "topic", 201).get("prompt").asString()).isEqualTo(situation("A1-04"));

        AI.reply(clean(18));
        submit(user, start(user, "fr", "topic", 201).get("id").asLong(), words(30), 200);
        assertThat(ladder(user, "fr").get("level").asString()).isEqualTo("A2");
        JsonNode next = start(user, "fr", "topic", 201);
        assertThat(next.get("level").asString()).isEqualTo("A2");
        assertThat(next.get("prompt").asString()).isEqualTo(situation("A2-01"));
        assertThat(next.get("minWords").asInt()).isEqualTo(40);
    }

    @Test
    void freeWritingNeitherMovesTheLadderNorCountsTowardTheWritingLevel() throws Exception {
        for (int i = 0; i < 3; i++) {
            graded(user, "free", clean(19));
        }
        assertThat(ladder(user, "fr").get("passed").asInt()).isZero();
        assertThat(api.get(user, "/api/levels?language=fr", 200).get("writing").get("evidence").asInt()).isZero();
        graded(user, "topic", clean(19));
        assertThat(api.get(user, "/api/levels?language=fr", 200).get("writing").get("evidence").asInt()).isEqualTo(1);
    }

    @Test
    void aPieceIsSubmittedOnceAndItsDraftIsThenClosed() throws Exception {
        long id = start(user, "fr", "free", 201).get("id").asLong();
        submit(user, id, words(30), 200);
        submit(user, id, words(40), 409);
        draft(user, id, "changed", 409);
    }

    @Test
    void anUnfinishedTimedTestFromBeforeIsExpiredAndNeverReopened() throws Exception {
        long old = oldTest(null);
        JsonNode list = api.get(user, "/api/writing/tests?language=fr", 200);
        assertThat(list.get(0).get("id").asLong()).isEqualTo(old);
        assertThat(list.get(0).get("kind").asString()).isEqualTo("test");
        assertThat(list.get(0).get("status").asString()).isEqualTo("expired");
        submit(user, old, words(80), 409);
        assertThat(start(user, "fr", "topic", 201).get("id").asLong()).isNotEqualTo(old);
    }

    @Test
    void aGradedTimedTestStaysReadableWithItsCorrections() throws Exception {
        long old = oldTest(json.writeValueAsString(new Grade(76, "B1", List.of(new RubricScore("task", 4, "Good"), new RubricScore("grammar", 3, ""),
                new RubricScore("vocabulary", 4, ""), new RubricScore("coherence", 3, "")),
                List.of(new Correction("je suis allé", "je suis allée", "Agreement")), "Texte corrigé.", "Good.",
                null)));
        JsonNode test = api.get(user, "/api/writing/tests/" + old, 200);
        assertThat(test.get("status").asString()).isEqualTo("finished");
        assertThat(test.get("level").asString()).isEqualTo("B1");
        assertThat(test.get("points").asInt()).isEqualTo(14);
        assertThat(test.get("outOf").asInt()).isEqualTo(20);
        assertThat(test.get("grade").get("corrections").get(0).get("corrected").asString()).isEqualTo("je suis allée");
        assertThat(test.get("grade").get("correctedText").asString()).isEqualTo("Texte corrigé.");
    }

    @Test
    void historyListsBothKindsInTheLanguageNewestFirst() throws Exception {
        long free = graded(user, "free", clean(16));
        CLOCK.advance(Duration.ofSeconds(1));
        long topic = start(user, "fr", "topic", 201).get("id").asLong();
        start(user, "es", "free", 201);
        JsonNode list = api.get(user, "/api/writing/tests?language=fr", 200);
        assertThat(list).hasSize(2);
        assertThat(list.get(0).get("id").asLong()).isEqualTo(topic);
        assertThat(list.get(1).get("id").asLong()).isEqualTo(free);
        assertThat(list.get(1).get("points").asInt()).isEqualTo(12);
        assertThat(list.get(1).get("outOf").asInt()).isEqualTo(15);
    }

    @Test
    void unknownKindsJapaneseAndFreeAccountsAreRefused() throws Exception {
        start(user, "fr", "timed", 400);
        assertThat(start(user, "ja", "free", 400).get("code").asString()).isEqualTo("language_not_offered");
        start(api.signup(), "fr", "free", 402);
    }

    @Test
    void gradesFromTheAiAreKeptInBounds() throws Exception {
        AI.reply("""
                {"score": 140, "level": "Z9", "rubric": {"task": {"score": 5}, "grammar": {"score": 9},
                 "vocabulary": {"score": 5}, "coherence": {"score": 5}}}
                """);
        JsonNode grade = submit(user, start(user, "fr", "free", 201).get("id").asLong(), words(30), 200).get("grade");
        assertThat(grade.get("rubric").get(0).get("score").asInt()).isEqualTo(5);
        assertThat(grade.get("score").asInt()).isEqualTo(100);
        assertThat(grade.path("level").isNull() || grade.path("level").isMissingNode()).isTrue();
    }

    @Test
    void aSlowOrUnreadableAiAnswerKeepsTheWritingUngraded() throws Exception {
        AI.delay(Duration.ofSeconds(4));
        JsonNode slow = submit(user, start(user, "fr", "free", 201).get("id").asLong(), words(30), 200);
        assertThat(slow.get("status").asString()).isEqualTo("ungraded");
        assertThat(slow.get("content").asString()).isEqualTo(words(30));
        assertThat(slow.has("gradeModel")).isFalse();
        AI.delay(Duration.ZERO);
        AI.replyRaw("Sure! Here is the grade: great job");
        JsonNode unreadable = submit(user, start(user, "fr", "free", 201).get("id").asLong(), words(30), 200);
        assertThat(unreadable.get("gradeError").asString()).isEqualTo("The AI service returned an unreadable answer");
        assertThat(unreadable.has("grade")).isFalse();
    }

    private long oldTest(String gradeJson) {
        Long userId = jdbc.queryForObject("select max(id) from users", Long.class);
        Instant at = CLOCK.instant().minus(Duration.ofDays(30));
        return jdbc.queryForObject("""
                insert into writing_tests (user_id, language, kind, level, prompt_id, situation, minimum, started_at,
                    deadline, word_count, submitted_at, content, grade_json)
                values (?, 'FR', 'TEST', 'B1', 'B1-01', 'An old situation', 60, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, userId, java.sql.Timestamp.from(at), java.sql.Timestamp.from(at.plusSeconds(300)),
                gradeJson == null ? 0 : 64, gradeJson == null ? null : java.sql.Timestamp.from(at.plusSeconds(200)),
                gradeJson == null ? null : words(64), gradeJson);
    }
}
