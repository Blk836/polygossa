package app.lector.writing;

import app.lector.ai.AiAllowance;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Earlier;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import org.springframework.stereotype.Component;

@Component
public class WritingMarker {

    private final WritingGrader grader;
    private final AiAllowance allowance;
    private final PromptBank bank = PromptBank.load();

    public WritingMarker(WritingGrader grader, AiAllowance allowance) {
        this.grader = grader;
        this.allowance = allowance;
    }

    Grade mark(WritingTest piece, String content, int count) {
        return mark(piece, content, count, null);
    }

    Grade remark(WritingTest piece, String content, int count, Earlier earlier) {
        return WritingRemark.settle(mark(piece, content, count, earlier), content, earlier);
    }

    private Grade mark(WritingTest piece, String content, int count, Earlier earlier) {
        return allowance.call(piece.getUser(), () -> grader.grade(submission(piece, content, count), earlier));
    }

    WritingGrader.Submission submission(WritingTest piece, String content, int count) {
        var skill = bank.prompt(piece.getPromptId()).flatMap(t -> bank.skill(t.level(), t.skill()));
        return new WritingGrader.Submission(
                piece.getLanguage(), piece.getLevel(), piece.getSituation(), piece.getMinimum(),
                WritingRules.unit(piece.getLanguage()), count, content,
                skill.map(PromptBank.Skill::name).orElse(null), skill.map(PromptBank.Skill::check).orElse(null),
                skill.map(PromptBank.Skill::structure).orElse(null));
    }

    static int checkedCount(WritingTest piece, String text) {
        int count = WritingRules.count(text, piece.getLanguage());
        String unit = WritingRules.unit(piece.getLanguage());
        if (count == 0) {
            throw ApiException.badRequest("Write something before submitting");
        }
        if (count < piece.getMinimum()) {
            throw ApiException.badRequest(piece.getKind() == WritingKind.FREE
                    ? "Write at least a sentence (" + piece.getMinimum() + " " + unit + ") before submitting"
                    : "Write at least " + piece.getMinimum() + " " + unit + " before submitting (you have " + count + ")");
        }
        return count;
    }
}
