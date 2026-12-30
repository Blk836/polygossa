package app.lector.ai;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Grade;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class WritingGraderTest {

    private static JsonNode json(String s) {
        return JsonMapper.builder().build().readTree(s);
    }

    @Test
    void readsAFullVerdict() {
        Grade g = WritingGrader.parse(json("""
                {"score": 72, "level": "B1",
                 "rubric": {"task": {"score": 4, "comment": "Covers all points"},
                            "grammar": {"score": 3, "comment": "Some agreement errors"},
                            "vocabulary": {"score": 4, "comment": "Good range"},
                            "coherence": {"score": 3, "comment": "Needs linking words"}},
                 "corrections": [{"original": "je suis allé", "corrected": "je suis allée", "explanation": "Agreement"}],
                 "correctedText": "Fixed.", "summary": "Solid work."}
                """), "orig");
        assertThat(g.score()).isEqualTo(70);
        assertThat(WritingGrader.points(g)).isEqualTo(14);
        assertThat(WritingGrader.outOf(g)).isEqualTo(20);
        assertThat(g.level()).isEqualTo("B1");
        assertThat(g.rubric()).extracting(WritingGrader.RubricScore::criterion)
                .containsExactly("task", "grammar", "vocabulary", "coherence");
        assertThat(g.rubric()).extracting(WritingGrader.RubricScore::score).containsExactly(4, 3, 4, 3);
        assertThat(g.rubric().get(1).comment()).isEqualTo("Some agreement errors");
        assertThat(g.corrections()).hasSize(1);
        assertThat(g.corrections().getFirst().corrected()).isEqualTo("je suis allée");
        assertThat(g.correctedText()).isEqualTo("Fixed.");
        assertThat(g.summary()).isEqualTo("Solid work.");
    }

    @Test
    void clampsOutOfRangeCriteriaAndIgnoresAnOverallScoreFromTheAi() {
        Grade g = WritingGrader.parse(json("""
                {"score": 140, "rubric": {"task": {"score": 9}, "grammar": {"score": -2},
                 "vocabulary": {"score": 0}, "coherence": {"score": 5}}}
                """), "orig");
        assertThat(g.rubric()).extracting(WritingGrader.RubricScore::score).containsExactly(5, 1, 1, 5);
        assertThat(WritingGrader.points(g)).isEqualTo(12);
        assertThat(g.score()).isEqualTo(60);
        assertThat(WritingGrader.parse(json("{\"score\": 95}"), "o").score()).isEqualTo(20);
    }

    @Test
    void fillsGapsWhenTheVerdictIsIncomplete() {
        Grade g = WritingGrader.parse(json("{}"), "my text");
        assertThat(g.rubric()).extracting(WritingGrader.RubricScore::score).containsExactly(1, 1, 1, 1);
        assertThat(g.rubric()).allSatisfy(r -> assertThat(r.comment()).isEmpty());
        assertThat(g.score()).isEqualTo(20);
        assertThat(g.correctedText()).isEqualTo("my text");
        assertThat(g.corrections()).isEmpty();
        assertThat(g.level()).isNull();
        assertThat(g.summary()).isEmpty();
    }

    @Test
    void theScoreIsTheSumOfTheCriteria() {
        Grade g = WritingGrader.parse(json("""
                {"rubric": {"task": {"score": 5}, "grammar": {"score": 4}, "vocabulary": {"score": 4}, "coherence": {"score": 3}}}
                """), "o");
        assertThat(g.score()).isEqualTo(80);
        assertThat(WritingGrader.points(g)).isEqualTo(16);
    }


    @Test
    void anUnknownLevelIsDroppedRatherThanShown() {
        assertThat(WritingGrader.parse(json("{\"level\": \"Z9\"}"), "o").level()).isNull();
        assertThat(WritingGrader.parse(json("{\"level\": \"B3\"}"), "o").level()).isNull();
        assertThat(WritingGrader.parse(json("{\"level\": \"\"}"), "o").level()).isNull();
        assertThat(WritingGrader.parse(json("{\"level\": 4}"), "o").level()).isNull();
    }

    @Test
    void theLevelComesWithItsReasonOnlyWhenItIsUsable() {
        Grade g = WritingGrader.parse(json("{\"levelReason\": \" Linked past tenses. \", \"level\": \"B1\"}"), "o");
        assertThat(g.levelReason()).isEqualTo("Linked past tenses.");
        assertThat(WritingGrader.parse(json("{\"levelReason\": \"x\", \"level\": \"Z9\"}"), "o").levelReason()).isNull();
        assertThat(WritingGrader.parse(json("{\"level\": \"B1\"}"), "o").levelReason()).isNull();
    }

    @Test
    void levelsAreNormalisedToTheSixCefrBands() {
        assertThat(WritingGrader.parse(json("{\"level\": \" b2 \"}"), "o").level()).isEqualTo("B2");
        assertThat(WritingGrader.parse(json("{\"level\": \"C2\"}"), "o").level()).isEqualTo("C2");
        assertThat(WritingGrader.parse(json("{\"level\": \"A1\"}"), "o").level()).isEqualTo("A1");
    }

    @Test
    void freeWritingIsGradedWithoutATaskCriterion() {
        Grade g = WritingGrader.parse(json("""
                {"rubric": {"task": {"score": 1}, "grammar": {"score": 5}, "vocabulary": {"score": 5},
                 "coherence": {"score": 5}}}
                """), "o", WritingGrader.FREE_CRITERIA);
        assertThat(g.rubric()).extracting(WritingGrader.RubricScore::criterion)
                .containsExactly("grammar", "vocabulary", "coherence");
        assertThat(g.score()).isEqualTo(100);
        assertThat(WritingGrader.points(g)).isEqualTo(15);
        assertThat(WritingGrader.outOf(g)).isEqualTo(15);
    }

    @Test
    void styleSuggestionsAreReadAsTipsApartFromMistakes() {
        Grade g = WritingGrader.parse(json("""
                {"corrections": [{"original": "a", "corrected": "b", "explanation": "x"}],
                 "tips": [{"original": "c", "better": "d", "explanation": "y"}]}
                """), "o");
        assertThat(g.corrections()).extracting(WritingGrader.Correction::original).containsExactly("a");
        assertThat(g.tips()).containsExactly(new WritingGrader.Tip("c", "d", "y"));
        assertThat(WritingGrader.parse(json("{}"), "o").tips()).isEmpty();
    }

    @Test
    void aTipNamesThePartItIsAboutUnlessThatPartIsNotMarked() {
        String tips = """
                {"tips": [{"original": "a", "better": "b", "explanation": "x", "part": " Grammar "},
                 {"original": "c", "better": "d", "explanation": "y", "part": "task"},
                 {"original": "e", "better": "f", "explanation": "z", "part": "style"}]}
                """;
        assertThat(WritingGrader.parse(json(tips), "o").tips()).extracting(WritingGrader.Tip::part)
                .containsExactly("grammar", "task", null);
        assertThat(WritingGrader.parse(json(tips), "o", WritingGrader.FREE_CRITERIA).tips())
                .extracting(WritingGrader.Tip::part).containsExactly("grammar", null, null);
    }

    @Test
    void keepsAtMostFifteenMistakesAndThreeTips() {
        StringBuilder many = new StringBuilder("{\"corrections\": [");
        for (int i = 0; i < 20; i++) {
            many.append(i == 0 ? "" : ",").append("{\"original\": \"o").append(i).append("\", \"corrected\": \"c\"}");
        }
        many.append("], \"tips\": [");
        for (int i = 0; i < 5; i++) {
            many.append(i == 0 ? "" : ",").append("{\"original\": \"t").append(i).append("\", \"better\": \"b\"}");
        }
        Grade g = WritingGrader.parse(json(many.append("]}").toString()), "o");
        assertThat(g.corrections()).hasSize(15);
        assertThat(g.corrections().getFirst().original()).isEqualTo("o0");
        assertThat(g.tips()).hasSize(3);
    }

    @Test
    void dropsMistakesWithNothingToCorrect() {
        Grade g = WritingGrader.parse(json("""
                {"corrections": [{"original": "same", "corrected": "same"}, {"original": "", "corrected": "x"},
                                 {"original": "ok", "corrected": ""}, {"original": "bad", "corrected": "good"}]}
                """), "o");
        assertThat(g.corrections()).extracting(WritingGrader.Correction::original).containsExactly("bad");
    }

    @Test
    void readsTheCheckOfRewritesByIndex() {
        var verdicts = WritingGrader.parseCheck(json("""
                {"results": [{"index": 2, "ok": true}, {"index": 0, "ok": false},
                             {"index": 9, "ok": true}]}
                """), java.util.List.of(0, 2, 3));
        assertThat(verdicts).containsEntry(0, false)
                .containsEntry(2, true)
                .containsEntry(3, false)
                .doesNotContainKey(9);
    }
}
