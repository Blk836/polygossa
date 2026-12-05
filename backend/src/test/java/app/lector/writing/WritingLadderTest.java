package app.lector.writing;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.writing.WritingLadder.Piece;
import app.lector.writing.WritingLadder.Position;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

class WritingLadderTest {

    private final PromptBank bank = PromptBank.load();
    private final List<Piece> done = new ArrayList<>();

    private String topic(String level, String skill, int n) {
        return bank.topics(level, skill).get(n).id();
    }

    private void write(String level, String skill, int n, Integer points) {
        done.add(new Piece(topic(level, skill, n), level, points, false));
    }

    private void review(String level, String skill, Integer points) {
        done.add(new Piece(topic(level, skill, 0), level, points, true));
    }

    private void completeLevel(String level) {
        for (PromptBank.Skill skill : bank.skills(level)) {
            write(level, skill.key(), 0, 15);
            write(level, skill.key(), 1, 15);
        }
    }

    private int passed(Position p, String skill) {
        return p.skills().stream().filter(s -> s.key().equals(skill)).findFirst().orElseThrow().passed();
    }

    @Test
    void everyoneStartsAtA1WithEightSkillsToPassTwice() {
        Position p = WritingLadder.position(bank, done);
        assertThat(p.level()).isEqualTo("A1");
        assertThat(p.top()).isFalse();
        assertThat(p.skills()).hasSize(8).allSatisfy(s -> {
            assertThat(s.passed()).isZero();
            assertThat(s.needed()).isEqualTo(2);
        });
        assertThat(p.skills().getFirst().name()).isEqualTo("Introduce yourself");
        WritingLadder.Next next = WritingLadder.next(bank, done);
        assertThat(next.prompt().id()).isEqualTo("A1-01");
        assertThat(next.review()).isFalse();
    }

    @Test
    void aPassIsFifteenOutOfTwenty() {
        write("A1", "introduce", 0, 15);
        write("A1", "person", 0, 14);
        write("A1", "place", 0, null);
        Position p = WritingLadder.position(bank, done);
        assertThat(passed(p, "introduce")).isEqualTo(1);
        assertThat(passed(p, "person")).isZero();
        assertThat(passed(p, "place")).isZero();
    }

    @Test
    void movingUpNeedsTwoPassesInEverySkill() {
        completeLevel("A1");
        done.removeLast();
        assertThat(WritingLadder.position(bank, done).level()).isEqualTo("A1");
        assertThat(passed(WritingLadder.position(bank, done), "plans")).isEqualTo(1);
        write("A1", "plans", 2, 16);
        Position p = WritingLadder.position(bank, done);
        assertThat(p.level()).isEqualTo("A2");
        assertThat(p.skills()).allSatisfy(s -> assertThat(s.passed()).isZero());
        assertThat(WritingLadder.next(bank, done).prompt().level()).isEqualTo("A2");
    }

    @Test
    void passesCountAtMostTwice() {
        for (int i = 0; i < 4; i++) {
            write("A1", "introduce", i, 18);
        }
        assertThat(passed(WritingLadder.position(bank, done), "introduce")).isEqualTo(2);
    }

    @Test
    void theNextTopicIsFromASkillWithFewestPassesNotPractisedRecently() {
        write("A1", "introduce", 0, 10);
        assertThat(bank.prompt(WritingLadder.next(bank, done).prompt().id()).orElseThrow().skill()).isEqualTo("person");
        write("A1", "person", 0, 15);
        assertThat(bank.prompt(WritingLadder.next(bank, done).prompt().id()).orElseThrow().skill()).isEqualTo("place");
    }

    @Test
    void withinASkillTopicsComeInOrderThenTheOneDoneLongestAgo() {
        for (PromptBank.Skill skill : bank.skills("A1")) {
            if (!skill.key().equals("likes")) {
                write("A1", skill.key(), 0, 15);
                write("A1", skill.key(), 1, 15);
            }
        }
        for (int i = 0; i < 10; i++) {
            assertThat(WritingLadder.next(bank, done).prompt().id()).isEqualTo(topic("A1", "likes", i));
            write("A1", "likes", i, 5);
        }
        assertThat(WritingLadder.next(bank, done).prompt().id()).isEqualTo(topic("A1", "likes", 0));
    }

    @Test
    void everyFifthTopicAtALevelIsAReviewFromALowerLevel() {
        completeLevel("A1");
        for (int i = 0; i < 4; i++) {
            WritingLadder.Next next = WritingLadder.next(bank, done);
            assertThat(next.review()).isFalse();
            done.add(new Piece(next.prompt().id(), "A2", 10, false));
        }
        WritingLadder.Next review = WritingLadder.next(bank, done);
        assertThat(review.review()).isTrue();
        assertThat(review.prompt().level()).isEqualTo("A1");
        done.add(new Piece(review.prompt().id(), "A1", 10, true));
        assertThat(WritingLadder.next(bank, done).review()).isFalse();
    }

    @Test
    void aReviewPicksTheLowerSkillPractisedLongestAgo() {
        completeLevel("A1");
        for (int i = 0; i < 4; i++) {
            done.add(new Piece(topic("A2", "past", i), "A2", 10, false));
        }
        WritingLadder.Next review = WritingLadder.next(bank, done);
        assertThat(bank.prompt(review.prompt().id()).orElseThrow().skill()).isEqualTo("introduce");
    }

    @Test
    void aReviewDoesNotCountTowardTheCurrentLevel() {
        completeLevel("A1");
        review("A1", "introduce", 20);
        assertThat(WritingLadder.position(bank, done).skills()).allSatisfy(s -> assertThat(s.passed()).isZero());
    }

    @Test
    void aFailedReviewMarksTheSkillToRevisitUntilAReviewInItPasses() {
        completeLevel("A1");
        review("A1", "likes", 12);
        Position p = WritingLadder.position(bank, done);
        assertThat(p.level()).isEqualTo("A2");
        assertThat(p.revisit()).extracting(WritingLadder.Revisit::name).containsExactly("Say what you like");
        review("A1", "likes", 17);
        assertThat(WritingLadder.position(bank, done).revisit()).isEmpty();
    }

    @Test
    void aSkillToRevisitIsReviewedFirst() {
        completeLevel("A1");
        review("A1", "likes", 9);
        for (int i = 0; i < 4; i++) {
            done.add(new Piece(topic("A2", "past", i), "A2", 10, false));
        }
        assertThat(bank.prompt(WritingLadder.next(bank, done).prompt().id()).orElseThrow().skill()).isEqualTo("likes");
    }

    @Test
    void aOneHasNothingToReview() {
        for (int i = 0; i < 9; i++) {
            WritingLadder.Next next = WritingLadder.next(bank, done);
            assertThat(next.review()).isFalse();
            assertThat(next.prompt().level()).isEqualTo("A1");
            done.add(new Piece(next.prompt().id(), "A1", 5, false));
        }
    }

    @Test
    void c1IsTheTopForNow() {
        for (String level : List.of("A1", "A2", "B1", "B2", "C1")) {
            completeLevel(level);
        }
        Position p = WritingLadder.position(bank, done);
        assertThat(p.level()).isEqualTo("C1");
        assertThat(p.top()).isTrue();
        review("B2", "argue", 18);
        WritingLadder.Next next = WritingLadder.next(bank, done);
        assertThat(next.review()).isFalse();
        assertThat(next.prompt().level()).isEqualTo("C1");
    }

    @Test
    void oldTopicsCountForTheSkillTheyNowBelongTo() {
        done.add(new Piece("A1-05", "A1", 15, false));
        done.add(new Piece("A1-04", "A1", 15, false));
        done.add(new Piece("A2-04", "A2", 20, false));
        Position p = WritingLadder.position(bank, done);
        assertThat(passed(p, "person")).isEqualTo(1);
        assertThat(passed(p, "place")).isEqualTo(1);
    }
}
