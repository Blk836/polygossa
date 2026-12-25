package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.ai.WritingGrader.Grade;
import app.lector.ai.WritingGrader.RubricScore;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingWeakPartsTest {

    private static List<String> toStrengthen(int task, int grammar, int vocabulary, int coherence) {
        return WritingPass.toStrengthen(new Grade(0, "A1", List.of(new RubricScore("task", task, ""),
                new RubricScore("grammar", grammar, ""), new RubricScore("vocabulary", vocabulary, ""),
                new RubricScore("coherence", coherence, "")), List.of(), "", "", List.of()));
    }

    @Test
    void everyPartUnderThreeMustBeStrengthened() {
        assertThat(toStrengthen(2, 1, 2, 5)).containsExactly("task", "grammar", "vocabulary");
    }

    @Test
    void withNoFailedPartItIsTheLowest() {
        assertThat(toStrengthen(4, 3, 4, 4)).containsExactly("grammar");
    }

    @Test
    void whenPartsTieForLowestItIsTheFirstTwo() {
        assertThat(toStrengthen(4, 3, 3, 3)).containsExactly("grammar", "vocabulary");
    }
}
