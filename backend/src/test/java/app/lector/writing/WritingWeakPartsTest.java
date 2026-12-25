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
    void everyPartUnderFourMustBeStrengthened() {
        assertThat(toStrengthen(3, 1, 3, 5)).containsExactly("task", "grammar", "vocabulary");
    }

    @Test
    void withNoFailedPartItIsTheLowest() {
        assertThat(toStrengthen(5, 4, 5, 5)).containsExactly("grammar");
    }

    @Test
    void whenPartsTieForLowestItIsTheFirstTwo() {
        assertThat(toStrengthen(5, 4, 4, 4)).containsExactly("grammar", "vocabulary");
    }
}
