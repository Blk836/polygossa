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

    private void write(String level, String skill, int n, Boolean passed) {
        done.add(new Piece(topic(level, skill, n), level, passed, false));
    }

    private void review(String level, String skill, Boolean passed) {
        done.add(new Piece(topic(level, skill, 0), level, passed, true));
    }

    private void completeLevel(String level) {
        for (PromptBank.Skill skill : bank.skills(level)) {
            write(level, skill.key(), 0, true);
            write(level, skill.key(), 1, true);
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
        write("A1", "introduce", 0, true);
        write("A1", "person", 0, false);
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
        write("A1", "plans", 2, true);
        Position p = WritingLadder.position(bank, done);
        assertThat(p.level()).isEqualTo("A2");
        assertThat(p.skills()).allSatisfy(s -> assertThat(s.passed()).isZero());
        assertThat(WritingLadder.next(bank, done).prompt().level()).isEqualTo("A2");
    }

    @Test
    void passesCountAtMostTwice() {
        for (int i = 0; i < 4; i++) {
            write("A1", "introduce", i, true);
        }
        assertThat(passed(WritingLadder.position(bank, done), "introduce")).isEqualTo(2);
    }

    @Test
    void theNextTopicIsFromASkillWithFewestPassesNotPractisedRecently() {
        write("A1", "introduce", 0, false);
        assertThat(bank.prompt(WritingLadder.next(bank, done).prompt().id()).orElseThrow().skill()).isEqualTo("person");
        write("A1", "person", 0, true);
        assertThat(bank.prompt(WritingLadder.next(bank, done).prompt().id()).orElseThrow().skill()).isEqualTo("place");
    }

    @Test
    void withinASkillTopicsComeInOrderThenTheOneDoneLongestAgo() {
        for (PromptBank.Skill skill : bank.skills("A1")) {
            if (!skill.key().equals("likes")) {
                write("A1", skill.key(), 0, true);
                write("A1", skill.key(), 1, true);
            }
        }
        for (int i = 0; i < 10; i++) {
            assertThat(WritingLadder.next(bank, done).prompt().id()).isEqualTo(topic("A1", "likes", i));
            write("A1", "likes", i, false);
        }
        assertThat(WritingLadder.next(bank, done).prompt().id()).isEqualTo(topic("A1", "likes", 0));
    }

    @Test
    void everyFifthTopicAtALevelIsAReviewFromALowerLevel() {
        completeLevel("A1");
        for (int i = 0; i < 4; i++) {
            WritingLadder.Next next = WritingLadder.next(bank, done);
            assertThat(next.review()).isFalse();
            done.add(new Piece(next.prompt().id(), "A2", false, false));
        }
        WritingLadder.Next review = WritingLadder.next(bank, done);
        assertThat(review.review()).isTrue();
        assertThat(review.prompt().level()).isEqualTo("A1");
        done.add(new Piece(review.prompt().id(), "A1", false, true));
        assertThat(WritingLadder.next(bank, done).review()).isFalse();
    }

    @Test
    void aReviewPicksTheLowerSkillPractisedLongestAgo() {
        completeLevel("A1");
        for (int i = 0; i < 4; i++) {
            done.add(new Piece(topic("A2", "past", i), "A2", false, false));
        }
        WritingLadder.Next review = WritingLadder.next(bank, done);
        assertThat(bank.prompt(review.prompt().id()).orElseThrow().skill()).isEqualTo("introduce");
    }

    @Test
    void aReviewDoesNotCountTowardTheCurrentLevel() {
        completeLevel("A1");
        review("A1", "introduce", true);
        assertThat(WritingLadder.position(bank, done).skills()).allSatisfy(s -> assertThat(s.passed()).isZero());
    }

    @Test
    void aFailedReviewMarksTheSkillToRevisitUntilAReviewInItPasses() {
        completeLevel("A1");
        review("A1", "likes", false);
        Position p = WritingLadder.position(bank, done);
        assertThat(p.level()).isEqualTo("A2");
        assertThat(p.revisit()).extracting(WritingLadder.Revisit::name).containsExactly("Say what you like");
        review("A1", "likes", true);
        assertThat(WritingLadder.position(bank, done).revisit()).isEmpty();
    }

    @Test
    void aSkillToRevisitIsReviewedFirst() {
        completeLevel("A1");
        review("A1", "likes", false);
        for (int i = 0; i < 4; i++) {
            done.add(new Piece(topic("A2", "past", i), "A2", false, false));
        }
        assertThat(bank.prompt(WritingLadder.next(bank, done).prompt().id()).orElseThrow().skill()).isEqualTo("likes");
    }

    @Test
    void aOneHasNothingToReview() {
        for (int i = 0; i < 9; i++) {
            WritingLadder.Next next = WritingLadder.next(bank, done);
            assertThat(next.review()).isFalse();
            assertThat(next.prompt().level()).isEqualTo("A1");
            done.add(new Piece(next.prompt().id(), "A1", false, false));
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
        review("B2", "argue", true);
        WritingLadder.Next next = WritingLadder.next(bank, done);
        assertThat(next.review()).isFalse();
        assertThat(next.prompt().level()).isEqualTo("C1");
    }

    @Test
    void oldTopicsCountForTheSkillTheyNowBelongTo() {
        done.add(new Piece("A1-05", "A1", true, false));
        done.add(new Piece("A1-04", "A1", true, false));
        done.add(new Piece("A2-04", "A2", true, false));
        Position p = WritingLadder.position(bank, done);
        assertThat(passed(p, "person")).isEqualTo(1);
        assertThat(passed(p, "place")).isEqualTo(1);
    }
}
