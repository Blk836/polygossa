package app.lector.writing;

import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.token.Language;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.IntStream;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Component
public class WritingViews {

    public static final int REVEAL_AFTER = 3;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PieceDto(Long id, String kind, Language language, String level, String prompt, String skill,
                           Boolean review, int minWords,
                           String unit, Instant startedAt, String status, String content, Integer wordCount,
                           Instant submittedAt, Grade grade, Integer points, Integer outOf, Boolean passed,
                           List<String> passReasons, String gradeError,
                           String gradeModel,
                           String gradePromptVersion, List<FixDto> fixes, Integer correctionsLeft, String checkError) {

        PieceDto withCheckError(String error) {
            return new PieceDto(id, kind, language, level, prompt, skill, review, minWords, unit, startedAt, status, content,
                    wordCount, submittedAt, grade, points, outOf, passed, passReasons, gradeError, gradeModel, gradePromptVersion, fixes,
                    correctionsLeft, error);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FixDto(boolean fixed, int attempts, String rewrite, String hint, String answer) {}

    public record Fix(boolean fixed, int attempts, String rewrite, String hint) {

        static Fix none() {
            return new Fix(false, 0, null, null);
        }

        boolean revealed() {
            return !fixed && attempts >= REVEAL_AFTER;
        }
    }

    private final ObjectMapper json;
    private final PromptBank bank = PromptBank.load();

    public WritingViews(ObjectMapper json) {
        this.json = json;
    }

    public static String status(WritingTest t) {
        if (t.getSubmittedAt() == null) {
            return t.getKind() == WritingKind.TEST ? "expired" : "draft";
        }
        if (t.getGradeJson() == null) {
            return "ungraded";
        }
        return t.getKind() != WritingKind.TEST && t.getFinishedAt() == null ? "correcting" : "finished";
    }

    private String skillName(WritingTest t) {
        return bank.prompt(t.getPromptId()).flatMap(p -> bank.skill(p.level(), p.skill()))
                .map(PromptBank.Skill::name).orElse(null);
    }

    public Grade grade(WritingTest t) {
        return t.getGradeJson() == null ? null : json.readValue(t.getGradeJson(), Grade.class);
    }

    public List<Fix> fixes(WritingTest t) {
        return t.getFixesJson() == null ? new ArrayList<>()
                : new ArrayList<>(json.readValue(t.getFixesJson(), new TypeReference<List<Fix>>() {}));
    }

    public String write(Object value) {
        return json.writeValueAsString(value);
    }

    public PieceDto dto(WritingTest t) {
        String status = status(t);
        Grade grade = grade(t);
        List<Fix> fixes = fixes(t);
        boolean correcting = "correcting".equals(status);
        boolean submitted = t.getSubmittedAt() != null;
        return new PieceDto(t.getId(), t.getKind().name().toLowerCase(Locale.ROOT), t.getLanguage(), t.getLevel(),
                t.getSituation(), skillName(t), t.getKind() == WritingKind.TOPIC ? t.isReview() : null, t.getMinimum(), WritingRules.unit(t.getLanguage()), t.getStartedAt(), status,
                t.getContent(), submitted ? t.getWordCount() : null, t.getSubmittedAt(),
                correcting ? hidden(grade, fixes) : grade, grade == null ? null : WritingGrader.points(grade),
                grade == null ? null : WritingGrader.outOf(grade), pass(t, grade).map(WritingPass.Result::passed).orElse(null),
                pass(t, grade).map(WritingPass.Result::reasons).orElse(null), grade == null ? t.getGradeError() : null,
                t.getGradeModel(), t.getGradePromptVersion(), fixes.isEmpty() ? null : views(fixes, grade),
                correctionsLeft(t, grade, fixes), null);
    }

    private static Optional<WritingPass.Result> pass(WritingTest t, Grade grade) {
        return grade == null || t.getKind() != WritingKind.TOPIC ? Optional.empty()
                : Optional.of(WritingPass.judge(t.getLevel(), grade));
    }

    private static Integer correctionsLeft(WritingTest t, Grade grade, List<Fix> fixes) {
        return grade == null || t.getKind() == WritingKind.TEST ? null : (int) fixes.stream().filter(f -> !f.fixed()).count();
    }

    private static List<FixDto> views(List<Fix> fixes, Grade grade) {
        return IntStream.range(0, fixes.size()).mapToObj(i -> {
            Fix f = fixes.get(i);
            String answer = f.revealed() ? grade.corrections().get(i).corrected() : null;
            return new FixDto(f.fixed(), f.attempts(), f.rewrite(), f.hint(), answer);
        }).toList();
    }

    private static Grade hidden(Grade grade, List<Fix> fixes) {
        List<Correction> corrections = IntStream.range(0, grade.corrections().size()).mapToObj(i -> {
            Correction c = grade.corrections().get(i);
            boolean shown = i < fixes.size() && (fixes.get(i).fixed() || fixes.get(i).revealed());
            return new Correction(c.original(), shown ? c.corrected() : null, c.explanation());
        }).toList();
        return new Grade(grade.score(), grade.level(), grade.rubric(), corrections, null, grade.summary(),
                grade.tips());
    }
}
