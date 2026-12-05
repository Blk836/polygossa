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
}
