package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.writing.WritingLadder.Piece;
import app.lector.writing.WritingLadder.Position;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingLadderTest {

    private final PromptBank bank = PromptBank.load();

    private static Piece passed(String promptId) {
        return new Piece(promptId.substring(0, 2), promptId, 14);
    }

    private static Piece failed(String promptId) {
        return new Piece(promptId.substring(0, 2), promptId, 13);
    }

    private static Piece ungraded(String promptId) {
        return new Piece(promptId.substring(0, 2), promptId, null);
    }

    @Test
    void everyoneStartsAtA1WithNothingPassed() {
        assertThat(WritingLadder.position(List.of())).isEqualTo(new Position("A1", 0, 3));
        assertThat(WritingLadder.next(bank, List.of()).id()).isEqualTo("A1-01");
    }

    @Test
    void topicsAtALevelComeInOrder() {
        List<Piece> done = List.of(failed("A1-01"), ungraded("A1-02"));
        assertThat(WritingLadder.next(bank, done).id()).isEqualTo("A1-03");
    }

    @Test
    void threePassesAtALevelMoveUpToTheNextLevelsFirstTopic() {
        List<Piece> done = List.of(passed("A1-01"), failed("A1-02"), passed("A1-03"), passed("A1-04"));
        assertThat(WritingLadder.position(done)).isEqualTo(new Position("A2", 0, 3));
        assertThat(WritingLadder.next(bank, done).id()).isEqualTo("A2-01");
    }

    @Test
    void thirteenOutOfTwentyIsNotAPass() {
        List<Piece> done = List.of(passed("A1-01"), passed("A1-02"), failed("A1-03"));
        assertThat(WritingLadder.position(done)).isEqualTo(new Position("A1", 2, 3));
        assertThat(WritingLadder.next(bank, done).id()).isEqualTo("A1-04");
    }

    @Test
    void anUngradedPieceIsNotAPassUntilItIsGraded() {
        List<Piece> done = List.of(passed("A1-01"), passed("A1-02"), ungraded("A1-03"));
        assertThat(WritingLadder.position(done).passed()).isEqualTo(2);
    }

    @Test
    void whenEveryTopicAtTheLevelIsDoneTheOneDoneLongestAgoComesBack() {
        List<Piece> done = new ArrayList<>();
        for (String id : List.of("A1-03", "A1-01", "A1-02", "A1-04", "A1-05", "A1-06")) {
            done.add(failed(id));
        }
        assertThat(WritingLadder.next(bank, done).id()).isEqualTo("A1-03");
        done.add(failed("A1-03"));
        assertThat(WritingLadder.next(bank, done).id()).isEqualTo("A1-01");
    }

    @Test
    void theTopLevelKeepsGivingC2Topics() {
        List<Piece> done = new ArrayList<>();
        for (String level : List.of("A1", "A2", "B1", "B2", "C1", "C2")) {
            for (int i = 1; i <= 3; i++) {
                done.add(passed(level + "-0" + i));
            }
        }
        assertThat(WritingLadder.position(done)).isEqualTo(new Position("C2", 3, 3));
        assertThat(WritingLadder.next(bank, done).id()).isEqualTo("C2-04");
    }

    @Test
    void passesAtAnotherLevelDoNotCount() {
        List<Piece> done = List.of(passed("B1-01"), passed("B1-02"), passed("B1-03"));
        assertThat(WritingLadder.position(done)).isEqualTo(new Position("A1", 0, 3));
    }
}
