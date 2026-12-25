package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingPassTest {

    private static Grade grade(String level, int task, int grammar, int vocabulary, int coherence) {
        return new Grade(0, level, List.of(new RubricScore("task", task, ""), new RubricScore("grammar", grammar, ""),
                new RubricScore("vocabulary", vocabulary, ""), new RubricScore("coherence", coherence, "")),
                List.of(), "", "", List.of());
    }

    @Test
    void aSolidPieceAtItsLevelPasses() {
        WritingPass.Result r = WritingPass.judge("B1", grade("B1", 4, 4, 4, 4));
        assertThat(r.passed()).isTrue();
        assertThat(r.reasons()).isEmpty();
    }

    @Test
    void strongScoresCantCarryAWeakPart() {
        WritingPass.Result r = WritingPass.judge("B1", grade("B1", 5, 2, 4, 4));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("grammar needs at least 4 / 5");
    }

    @Test
    void aThreeInAnyPartIsNotAPassWhateverTheTotal() {
        WritingPass.Result r = WritingPass.judge("B1", grade("B1", 5, 3, 5, 5));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("grammar needs at least 4 / 5");
    }

    @Test
    void writingThatReadsBelowTheTopicsLevelDoesntPass() {
        WritingPass.Result r = WritingPass.judge("B1", grade("A2", 4, 4, 4, 4));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("this is a B1 topic and your writing reads at about A2");
    }

    @Test
    void anALevelTopicTakesAn() {
        assertThat(WritingPass.judge("A2", grade("A1", 4, 4, 4, 4)).reasons())
                .containsExactly("this is an A2 topic and your writing reads at about A1");
    }

    @Test
    void writingThatReadsAboveTheTopicsLevelPasses() {
        assertThat(WritingPass.judge("B1", grade("B2", 4, 4, 4, 4)).passed()).isTrue();
    }

    @Test
    void withNoLevelTheScoresDecide() {
        assertThat(WritingPass.judge("B1", grade(null, 4, 4, 4, 4)).passed()).isTrue();
    }

    @Test
    void everyReasonIsListed() {
        WritingPass.Result r = WritingPass.judge("B1", grade("A2", 4, 2, 4, 3));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("grammar needs at least 4 / 5", "coherence needs at least 4 / 5",
                "this is a B1 topic and your writing reads at about A2");
    }

    @Test
    void noGradeIsNoPass() {
        assertThat(WritingPass.judge("B1", null).passed()).isFalse();
    }
}
