package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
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
        return PromptBank.load().prompt(id).orElseThrow().situation();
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
        assertThat(piece.get("skill").asString()).isEqualTo("Introduce yourself");
        assertThat(piece.get("review").asBoolean()).isFalse();
        assertThat(piece.get("minWords").asInt()).isEqualTo(50);
        JsonNode ladder = ladder(user, "fr");
        assertThat(ladder.get("level").asString()).isEqualTo("A1");
        assertThat(ladder.get("top").asBoolean()).isFalse();
        assertThat(ladder.get("skills")).hasSize(8);
        assertThat(ladder.get("skills").get(0).get("name").asString()).isEqualTo("Introduce yourself");
        assertThat(ladder.get("skills").get(0).get("passed").asInt()).isZero();
        assertThat(ladder.get("skills").get(0).get("needed").asInt()).isEqualTo(2);
        assertThat(ladder.has("revisit")).isFalse();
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
        submit(user, topic, words(60), 200);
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
        assertThat(submit(user, id, words(49), 400).get("message").asString()).contains("50");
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
        JsonNode piece = submit(user, t.get("id").asLong(), words(60), 200);
        assertThat(piece.get("grade").get("rubric")).hasSize(4);
        assertThat(piece.get("points").asInt()).isEqualTo(15);
        assertThat(piece.get("outOf").asInt()).isEqualTo(20);
        assertThat(piece.get("wordCount").asInt()).isEqualTo(60);
        assertThat(AI.requests().getFirst()).contains("French").contains("mot mot")
                .contains(t.get("prompt").asString().substring(0, 20))
                .contains("Introduce yourself").contains("gives basic personal information")
                .contains("At A1");
    }

    @Test
    void fifteenIsNotAPassAndTwoPassesInEverySkillMoveUpALevel() throws Exception {
        graded(user, "topic", clean(15));
        assertThat(ladder(user, "fr").get("skills").get(0).get("passed").asInt()).isZero();
        for (int i = 0; i < 16; i++) {
            graded(user, "topic", clean(16));
        }
        JsonNode ladder = ladder(user, "fr");
        assertThat(ladder.get("level").asString()).isEqualTo("A2");
        assertThat(ladder.get("skills").get(0).get("name").asString()).isEqualTo("Tell what happened");
        JsonNode next = start(user, "fr", "topic", 201);
        assertThat(next.get("level").asString()).isEqualTo("A2");
        assertThat(next.get("skill").asString()).isEqualTo("Tell what happened");
        assertThat(next.get("minWords").asInt()).isEqualTo(80);
    }

    @Test
    void theResultSaysWhetherATopicPieceCountsAndWhyNot() throws Exception {
        AI.reply(clean(16));
        JsonNode pass = submit(user, start(user, "fr", "topic", 201).get("id").asLong(), words(60), 200);
        assertThat(pass.get("passed").asBoolean()).isTrue();
        assertThat(pass.get("passReasons")).isEmpty();
        AI.reply("""
                {"level": "A1", "rubric": {"task": {"score": 5}, "grammar": {"score": 2}, "vocabulary": {"score": 4},
                 "coherence": {"score": 5}}, "corrections": [], "correctedText": "x", "summary": "s"}
                """);
        JsonNode weak = submit(user, start(user, "fr", "topic", 201).get("id").asLong(), words(60), 200);
        assertThat(weak.get("points").asInt()).isEqualTo(16);
        assertThat(weak.get("passed").asBoolean()).isFalse();
        assertThat(weak.get("passReasons").get(0).asString()).isEqualTo("grammar needs at least 4 / 5");
        JsonNode skills = ladder(user, "fr").get("skills");
        assertThat(skills.get(0).get("passed").asInt() + skills.get(1).get("passed").asInt()).isEqualTo(1);
    }

    @Test
    void freeWritingHasNoPassLine() throws Exception {
        AI.reply(clean(16));
        JsonNode free = submit(user, start(user, "fr", "free", 201).get("id").asLong(), words(30), 200);
        assertThat(free.has("passed")).isFalse();
        assertThat(free.has("passReasons")).isFalse();
    }

    @Test
    void topicsAfterALevelStayAtTheNewLevelWithNoReviews() throws Exception {
        for (int i = 0; i < 16; i++) {
            graded(user, "topic", clean(16));
        }
        for (int i = 0; i < 8; i++) {
            JsonNode topic = start(user, "fr", "topic", 201);
            assertThat(topic.get("review").asBoolean()).isFalse();
            assertThat(topic.get("level").asString()).isEqualTo("A2");
            graded(user, "topic", clean(10));
        }
        JsonNode ladder = ladder(user, "fr");
        assertThat(ladder.get("level").asString()).isEqualTo("A2");
        assertThat(ladder.get("next").get("review").asBoolean()).isFalse();
        assertThat(ladder.has("revisit")).isFalse();
    }

    @Test
    void freeWritingNeitherMovesTheLadderNorCountsTowardTheWritingLevel() throws Exception {
        for (int i = 0; i < 3; i++) {
            graded(user, "free", clean(19));
        }
        assertThat(ladder(user, "fr").get("skills")).allSatisfy(skill -> assertThat(skill.get("passed").asInt()).isZero());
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
    void unknownKindsAndJapaneseAreRefused() throws Exception {
        start(user, "fr", "timed", 400);
        assertThat(start(user, "ja", "free", 400).get("code").asString()).isEqualTo("language_not_offered");
        start(api.signup(), "fr", "free", 201);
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
    void aLevelIsGivenWithItsReasonUnlessThePieceIsTooShortToJudge() throws Exception {
        AI.reply("""
                {"rubric": {"grammar": {"score": 4}, "vocabulary": {"score": 4}, "coherence": {"score": 4}},
                 "levelReason": "Reasons linked with simple past tenses.", "level": "A2"}
                """);
        JsonNode shortPiece = submit(user, start(user, "fr", "free", 201).get("id").asLong(), words(39), 200).get("grade");
        assertThat(shortPiece.path("level").asString(null)).isNull();
        assertThat(shortPiece.get("levelReason").asString()).isEqualTo("Too short to judge a level");
        assertThat(shortPiece.get("rubric")).hasSize(3);
        JsonNode longer = submit(user, start(user, "fr", "free", 201).get("id").asLong(), words(40), 200).get("grade");
        assertThat(longer.get("level").asString()).isEqualTo("A2");
        assertThat(longer.get("levelReason").asString()).isEqualTo("Reasons linked with simple past tenses.");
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

    @Test
    void theLadderSaysWhichSkillComesNextAndWhatItPractises() throws Exception {
        JsonNode next = ladder(user, "fr").get("next");
        assertThat(next.get("level").asString()).isEqualTo("A1");
        assertThat(next.get("name").asString()).isEqualTo("Introduce yourself");
        assertThat(next.get("about").asString()).startsWith("Give your name");
        assertThat(next.get("review").asBoolean()).isFalse();

        graded(user, "topic", clean(16));
        next = ladder(user, "fr").get("next");
        assertThat(next.get("name").asString()).isEqualTo("Describe a person");
        assertThat(start(user, "fr", "topic", 201).get("skill").asString()).isEqualTo("Describe a person");
        assertThat(ladder(user, "fr").get("next")).isEqualTo(next);
    }

    @Test
    void anUnfinishedReviewFromBeforeIsStillOfferedAndSaysItIsAReview() throws Exception {
        for (int i = 0; i < 16; i++) {
            CLOCK.advance(Duration.ofSeconds(1));
            graded(user, "topic", clean(16));
        }
        Long userId = jdbc.queryForObject("select max(id) from users", Long.class);
        long old = jdbc.queryForObject("""
                insert into writing_tests (user_id, language, kind, level, prompt_id, situation, minimum, started_at,
                    word_count, content, review)
                values (?, 'FR', 'TOPIC', 'A1', 'A1-03', ?, 50, ?, 0, 'Dans ma ville', true) returning id
                """, Long.class, userId, situation("A1-03"), java.sql.Timestamp.from(CLOCK.instant()));
        JsonNode next = ladder(user, "fr").get("next");
        assertThat(next.get("review").asBoolean()).isTrue();
        assertThat(next.get("level").asString()).isEqualTo("A1");
        JsonNode draft = start(user, "fr", "topic", 201);
        assertThat(draft.get("id").asLong()).isEqualTo(old);
        assertThat(draft.get("review").asBoolean()).isTrue();
        assertThat(draft.get("content").asString()).isEqualTo("Dans ma ville");
        submit(user, old, words(60), 200);
        assertThat(ladder(user, "fr").get("next").get("review").asBoolean()).isFalse();
        assertThat(ladder(user, "fr").get("skills")).allSatisfy(skill -> assertThat(skill.get("passed").asInt()).isZero());
    }

    @Test
    void everyPieceIHandedInIsListedInShortNewestFirst() throws Exception {
        for (int i = 0; i < 25; i++) {
            CLOCK.advance(Duration.ofSeconds(1));
            graded(user, "free", clean(16));
        }
        CLOCK.advance(Duration.ofSeconds(1));
        long topic = graded(user, "topic", clean(16));
        start(user, "fr", "topic", 201);
        start(user, "fr", "free", 201);
        start(user, "es", "free", 201);
        graded(api.signup(), "free", clean(16));

        JsonNode pieces = history(user).get("pieces");
        assertThat(pieces).hasSize(26);
        JsonNode first = pieces.get(0);
        assertThat(first.get("id").asLong()).isEqualTo(topic);
        assertThat(first.get("topic").asString()).isEqualTo("Meeting a new classmate");
        assertThat(first.get("skill").asString()).isEqualTo("Introduce yourself");
        assertThat(first.get("level").asString()).isEqualTo("A1");
        assertThat(first.get("status").asString()).isEqualTo("finished");
        assertThat(first.get("points").asInt()).isEqualTo(16);
        assertThat(first.get("latestPoints").asInt()).isEqualTo(16);
        assertThat(first.get("outOf").asInt()).isEqualTo(20);
        assertThat(first.get("passed").asBoolean()).isTrue();
        assertThat(first.has("grade")).isFalse();
        assertThat(first.has("content")).isFalse();

        JsonNode free = pieces.get(1);
        assertThat(free.get("begins").asString()).startsWith("mot mot").hasSizeLessThanOrEqualTo(120);
        assertThat(free.get("readsLike").asString()).isEqualTo("A1");
        assertThat(free.has("level")).isFalse();
        assertThat(free.get("outOf").asInt()).isEqualTo(15);
    }

    @Test
    void aRevisedPieceIsListedWithItsFirstAndLatestScores() throws Exception {
        long id = start(user, "fr", "topic", 201).get("id").asLong();
        AI.reply(clean(12));
        submit(user, id, words(300), 200);
        assertThat(history(user).get("pieces").get(0).get("status").asString()).isEqualTo("strengthening");
        AI.reply(clean(17));
        api.post(user, "/api/writing/tests/" + id + "/revision",
                json.writeValueAsString(Map.of("content", words(301))), 200);
        JsonNode piece = history(user).get("pieces").get(0);
        assertThat(piece.get("points").asInt()).isEqualTo(12);
        assertThat(piece.get("latestPoints").asInt()).isEqualTo(17);
        assertThat(piece.get("revised").asBoolean()).isTrue();
        assertThat(piece.get("passed").asBoolean()).isTrue();
    }

    @Test
    void theHistoryCarriesEverySkillInTeachingOrderAndOldTimedTests() throws Exception {
        long old = oldTest(null);
        JsonNode history = history(user);
        assertThat(history.get("skills")).hasSize(40);
        assertThat(history.get("skills").get(0).get("level").asString()).isEqualTo("A1");
        assertThat(history.get("skills").get(0).get("name").asString()).isEqualTo("Introduce yourself");
        assertThat(history.get("pieces").get(0).get("id").asLong()).isEqualTo(old);
        assertThat(history.get("pieces").get(0).get("kind").asString()).isEqualTo("test");
        assertThat(history.get("pieces").get(0).get("level").asString()).isEqualTo("B1");
    }

    @Test
    void aPieceCarriesItsTopicsShortName() throws Exception {
        assertThat(start(user, "fr", "topic", 201).get("topic").asString()).isEqualTo("Meeting a new classmate");
        assertThat(start(user, "fr", "free", 201).has("topic")).isFalse();
    }

    private JsonNode history(String token) throws Exception {
        return api.get(token, "/api/writing/history?language=fr", 200);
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
