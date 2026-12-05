package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.writing.WritingTopicMap.Entry;
import app.lector.writing.WritingTopicMap.TopicView;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingTopicMapTest {

    private final PromptBank bank = PromptBank.load();

    private TopicView topic(List<Entry> entries, String id) {
        return WritingTopicMap.build(bank, entries).levels().getFirst().skills().stream()
                .flatMap(s -> s.topics().stream()).filter(t -> t.id().equals(id)).findFirst().orElseThrow();
    }

    @Test
    void theBestFirstTryScoreIsShownWithItsPiece() {
        List<Entry> entries = List.of(new Entry(1L, "A1-01", "A1", 12, 20, false, false),
                new Entry(2L, "A1-01", "A1", 17, 20, true, true), new Entry(3L, "A1-01", "A1", 14, 20, false, false));
        TopicView t = topic(entries, "A1-01");
        assertThat(t.status()).isEqualTo("passed");
        assertThat(t.points()).isEqualTo(17);
        assertThat(t.pieceId()).isEqualTo(2L);
        assertThat(t.review()).isTrue();
    }

    @Test
    void anUngradedPieceIsTriedWithoutAScore() {
        TopicView t = topic(List.of(new Entry(4L, "A1-01", "A1", null, null, null, false)), "A1-01");
        assertThat(t.status()).isEqualTo("tried");
        assertThat(t.points()).isNull();
        assertThat(t.pieceId()).isEqualTo(4L);
    }

    @Test
    void aHighScoreThatDidntPassIsOnlyTried() {
        TopicView t = topic(List.of(new Entry(5L, "A1-01", "A1", 16, 20, false, false)), "A1-01");
        assertThat(t.status()).isEqualTo("tried");
        assertThat(t.points()).isEqualTo(16);
    }

    @Test
    void aPassIsShownBeforeAHigherScoreThatDidntPass() {
        TopicView t = topic(List.of(new Entry(6L, "A1-01", "A1", 15, 20, true, false),
                new Entry(7L, "A1-01", "A1", 17, 20, false, false)), "A1-01");
        assertThat(t.status()).isEqualTo("passed");
        assertThat(t.pieceId()).isEqualTo(6L);
    }

    @Test
    void aPieceThatDoesntPassDoesntCountTowardTheSkill() {
        List<Entry> entries = List.of(new Entry(8L, "A1-01", "A1", 18, 20, false, false));
        assertThat(WritingTopicMap.build(bank, entries).levels().getFirst().skills().getFirst().passed()).isZero();
    }
}
