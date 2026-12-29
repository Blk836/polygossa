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
        WritingPass.Result r = WritingPass.judge(grade("B1", 4, 4, 4, 4));
        assertThat(r.passed()).isTrue();
        assertThat(r.reasons()).isEmpty();
    }

    @Test
    void strongScoresCantCarryAWeakPart() {
        WritingPass.Result r = WritingPass.judge(grade("B1", 5, 2, 4, 4));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("grammar needs at least 4 / 5");
    }

    @Test
    void aThreeInAnyPartIsNotAPassWhateverTheTotal() {
        WritingPass.Result r = WritingPass.judge(grade("B1", 5, 3, 5, 5));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("grammar needs at least 4 / 5");
    }

    @Test
    void theLevelNeverDecidesAPass() {
        for (String level : new String[] {"A1", "A2", "B2", null}) {
            WritingPass.Result r = WritingPass.judge(grade(level, 4, 4, 4, 4));
            assertThat(r.passed()).isTrue();
            assertThat(r.reasons()).isEmpty();
        }
    }

    @Test
    void everyReasonIsListed() {
        WritingPass.Result r = WritingPass.judge(grade("A2", 4, 2, 4, 3));
        assertThat(r.passed()).isFalse();
        assertThat(r.reasons()).containsExactly("grammar needs at least 4 / 5", "coherence needs at least 4 / 5");
    }

    @Test
    void noGradeIsNoPass() {
        assertThat(WritingPass.judge(null).passed()).isFalse();
    }
}
