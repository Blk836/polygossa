package app.lector.ai;

import static org.assertj.core.api.Assertions.assertThat;

import app.lector.token.Language;
import org.junit.jupiter.api.Test;

class WritingPromptsTest {

    private static WritingGrader.Submission topic(String structure) {
        return new WritingGrader.Submission(Language.FR, "B1", "A friend told you some big news.", 160, "words", 170,
                "texte", "Report what someone said", "reports what someone said", structure);
    }

    @Test
    void aSkillWithATargetStructureCapsTheTaskScoreWhenItIsNeverUsed() {
        String prompt = WritingPrompts.grade(topic("reported speech with its tense changes"), WritingGrader.CRITERIA);
        assertThat(prompt).contains("The writer must use reported speech with its tense changes")
                .contains("If the text never uses it, the task score is at most 2")
                .contains("the summary says to use it");
    }

    @Test
    void aSkillWithoutOneHasNoCap() {
        assertThat(WritingPrompts.grade(topic(null), WritingGrader.CRITERIA)).doesNotContain("must use")
                .doesNotContain("at most 2");
    }

    @Test
    void correctionsMustLeaveEverySentenceCorrect() {
        String prompt = WritingPrompts.grade(new WritingGrader.Submission(Language.FR, null, null, 3,
                "words", 30, "text", null, null, null), WritingGrader.FREE_CRITERIA);
        assertThat(prompt).contains("reread each whole sentence with its corrections applied")
                .contains("include any missing word the sentence needs, such as a subject")
                .doesNotContain("shortest span that shows the error");
    }

    @Test
    void aCorrectionsExplanationSaysWhatWasWrong() {
        String prompt = WritingPrompts.grade(topic(null), WritingGrader.CRITERIA);
        assertThat(prompt).contains("names what was wrong in the learner's own word, such as the missing letter")
                .contains("gives the spelling or grammar rule when there is one")
                .contains("Never explain only that the correction is right or is the correct spelling");
    }

    @Test
    void aCorrectionsExplanationIsForSomeoneWhoDoesntKnowTheRule() {
        assertThat(WritingPrompts.grade(topic(null), WritingGrader.CRITERIA))
                .contains("for someone who doesn't know the rule")
                .contains("what the learner's words mean or why they don't work, then why the correction does")
                .contains("Avoid grammar terms such as \"indirect object\"");
    }

    @Test
    void aCheckAsksForNoHint() {
        assertThat(WritingPrompts.check(Language.FR)).doesNotContain("hint");
    }

    @Test
    void eachCorrectionIsGivenAKind() {
        assertThat(WritingPrompts.grade(topic(null), WritingGrader.CRITERIA))
                .contains("\"kind\": one of").contains("Spelling").contains("Missing word")
                .contains("never the correction itself");
    }

    @Test
    void aRewriteIsCheckedInsideItsWholeSentence() {
        assertThat(WritingPrompts.check(Language.FR))
                .contains("put the rewrite back into its whole sentence")
                .contains("right alone but leaves the sentence wrong");
    }

    @Test
    void aRevisionIsMarkedConsistentlyWithTheCorrectionsBefore() {
        var earlier = new WritingGrader.Earlier("Mon texte.", java.util.List.of(
                new WritingGrader.Correction("a", "à", "Accent")));
        assertThat(WritingPrompts.consistent(earlier)).contains("never list wording you gave")
                .contains("don't lower a score for it");
        assertThat(WritingPrompts.history(earlier)).contains("Mon texte.").contains("a -> à");
        assertThat(WritingPrompts.consistent(null)).isEmpty();
        assertThat(WritingPrompts.history(null)).isEmpty();
    }

    @Test
    void theLevelIsDescribedAndJudgedLastFromTheTextAlone() {
        for (WritingGrader.Submission s : java.util.List.of(topic(null),
                new WritingGrader.Submission(Language.FR, null, null, 3, "words", 60, "x", null, null, null))) {
            String prompt = WritingPrompts.grade(s, WritingGrader.CRITERIA);
            assertThat(prompt).contains("A1:", "A2:", "B1:", "B2:", "C1:", "C2:")
                    .contains("not from the topic's level, the scores above")
                    .contains("both range and accuracy").contains("never lower the level on their own")
                    .contains("simple statements placed side by side").contains("sentences build on each other");
            assertThat(prompt.indexOf("\"level\"")).isGreaterThan(prompt.indexOf("\"levelReason\": "));
            assertThat(prompt.indexOf("\"levelReason\": ")).isGreaterThan(prompt.indexOf("\"summary\": "));
        }
    }
}
