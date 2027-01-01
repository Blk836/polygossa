package app.lector.writing;

import app.lector.ai.WritingCoach;
import app.lector.ai.WritingCoach.Suggestion;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Grade;
import app.lector.token.Language;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

@Component
public class WritingViews {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record PieceDto(Long id, String kind, Language language, String level, String prompt, String topic, String skill,
                           Boolean review, int minWords,
                           String unit, Instant startedAt, String status, String content, Integer wordCount,
                           Instant submittedAt, Grade grade, Integer points, Integer outOf, Boolean passed,
                           List<String> passReasons, String gradeError,
                           String gradeModel,
                           String gradePromptVersion, List<FixDto> fixes, Integer correctionsLeft, String checkError,
                           ImproveDto improve, Integer revisedPoints, List<Integer> retry, Long writingSeconds) {

        PieceDto withCheckError(String error) {
            return new PieceDto(id, kind, language, level, prompt, topic, skill, review, minWords, unit, startedAt, status, content,
                    wordCount, submittedAt, grade, points, outOf, passed, passReasons, gradeError, gradeModel, gradePromptVersion, fixes,
                    correctionsLeft, error, improve, revisedPoints, retry, writingSeconds);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record FixDto(boolean fixed, int attempts, String rewrite, String checked, List<WritingMarks.Mark> marks,
                         Boolean accents, Boolean own, String retry) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ImproveDto(List<String> required, Map<String, List<Suggestion>> suggestions, String draft,
                             WritingImprovement.Revision revision, List<String> passReasons,
                             String start) {}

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
        if (t.getKind() == WritingKind.TEST || t.getFinishedAt() != null) {
            return "finished";
        }
        return t.awaitsRevision() ? "strengthening" : "correcting";
    }

    String topicName(WritingTest t) {
        return t.getKind() != WritingKind.TOPIC ? null
                : bank.prompt(t.getPromptId()).map(PromptBank.Prompt::name).orElse(t.getSituation());
    }

    String skillName(WritingTest t) {
        return bank.prompt(t.getPromptId()).flatMap(p -> bank.skill(p.level(), p.skill()))
                .map(PromptBank.Skill::name).orElse(null);
    }

    public Grade grade(WritingTest t) {
        return t.getGradeJson() == null ? null : json.readValue(t.getGradeJson(), Grade.class);
    }

    public List<WritingFix> fixes(WritingTest t) {
        return t.getFixesJson() == null ? new ArrayList<>()
                : new ArrayList<>(json.readValue(t.getFixesJson(), new TypeReference<List<WritingFix>>() {}));
    }

    public WritingImprovement improvement(WritingTest t) {
        return t.getImproveJson() == null ? WritingImprovement.none()
                : json.readValue(t.getImproveJson(), WritingImprovement.class);
    }

    static boolean missed(WritingTest t, Grade grade) {
        return pass(t, grade).map(p -> !p.passed()).orElse(false);
    }

    static boolean passes(WritingTest t, Grade grade) {
        return pass(t, grade).map(WritingPass.Result::passed).orElse(false);
    }

    public Grade standing(WritingTest t) {
        Grade first = grade(t);
        if (first == null || passes(t, first)) {
            return first;
        }
        WritingImprovement i = improvement(t);
        return Stream.of(Optional.ofNullable(i.best()), Optional.ofNullable(i.revision()).map(r -> r.grade()))
                .flatMap(Optional::stream).filter(g -> passes(t, g)).findFirst().orElse(first);
    }

    static boolean marked(WritingTest t) {
        return t.getKind() != WritingKind.TEST && t.getGradeJson() != null;
    }

    WritingCoach.Piece coached(WritingTest t, Grade grade, WritingImprovement improvement) {
        boolean correcting = "correcting".equals(status(t));
        List<WritingFix> fixes = fixes(t);
        List<Correction> unsolved = correcting ? IntStream.range(0, fixes.size())
                .filter(i -> hides(fixes, i))
                .mapToObj(i -> grade.corrections().get(i)).toList() : List.of();
        String text = correcting ? t.getContent()
                : improvement.remarked() ? improvement.revision().content() : correctedText(t);
        return new WritingCoach.Piece(t.getLanguage(), t.getLevel(), t.getSituation(), text, grade, unsolved,
                improvement.remarked());
    }

    private ImproveDto improve(WritingTest t, Grade grade, String status) {
        if (!marked(t)) {
            return null;
        }
        WritingImprovement i = improvement(t);
        boolean revisionDue = t.awaitsRevision() || "correcting".equals(status) && missed(t, grade);
        return new ImproveDto(revisionDue ? WritingPass.toStrengthen(grade) : null, i.current(), i.draft(),
                i.revision(), i.revision() == null ? null
                        : pass(t, i.revision().grade()).map(WritingPass.Result::reasons).orElse(null),
                "correcting".equals(status) ? null : ownText(t, grade));
    }

    private String ownText(WritingTest t, Grade grade) {
        return WritingFix.ownText(t.getContent(), grade.corrections(), fixes(t));
    }

    private String correctedText(WritingTest t) {
        Grade grade = grade(t);
        return Optional.ofNullable(ownText(t, grade)).orElse(grade.correctedText());
    }

    WritingGrader.Earlier earlier(WritingTest t, WritingImprovement improvement) {
        Grade first = grade(t);
        return improvement.earlier(first, correctedText(t), WritingFix.ownWordings(first.corrections(), fixes(t)));
    }

    public String write(Object value) {
        return json.writeValueAsString(value);
    }

    public PieceDto dto(WritingTest t) {
        String status = status(t);
        Grade grade = grade(t);
        List<WritingFix> fixes = fixes(t);
        boolean correcting = "correcting".equals(status);
        List<Integer> retry = correcting ? waiting(fixes) : null;
        Grade standing = standing(t);
        boolean revised = !Objects.equals(standing, grade);
        boolean submitted = t.getSubmittedAt() != null;
        return new PieceDto(t.getId(), t.getKind().name().toLowerCase(Locale.ROOT), t.getLanguage(), t.getLevel(),
                t.getSituation(), topicName(t), skillName(t), t.getKind() == WritingKind.TOPIC ? t.isReview() : null, t.getMinimum(), WritingRules.unit(t.getLanguage()), t.getStartedAt(), status,
                t.getContent(), submitted ? t.getWordCount() : null, t.getSubmittedAt(),
                correcting ? hidden(grade, fixes) : grade, grade == null ? null : WritingGrader.points(grade),
                grade == null ? null : WritingGrader.outOf(grade), pass(t, standing).map(WritingPass.Result::passed).orElse(null),
                pass(t, standing).map(WritingPass.Result::reasons).orElse(null), grade == null ? t.getGradeError() : null,
                t.getGradeModel(), t.getGradePromptVersion(), fixes.isEmpty() ? null : views(fixes, grade, correcting),
                correctionsLeft(t, grade, fixes), null, improve(t, grade, status),
                revised ? WritingGrader.points(standing) : null, retry, t.getWritingSeconds());
    }

    private static Optional<WritingPass.Result> pass(WritingTest t, Grade grade) {
        return grade == null || t.getKind() != WritingKind.TOPIC ? Optional.empty()
                : Optional.of(WritingPass.judge(grade));
    }

    private static Integer correctionsLeft(WritingTest t, Grade grade, List<WritingFix> fixes) {
        return grade == null || t.getKind() == WritingKind.TEST ? null : (int) fixes.stream().filter(f -> !f.fixed()).count();
    }

    private static List<Integer> waiting(List<WritingFix> fixes) {
        List<Integer> retry = WritingFix.toRetry(fixes);
        return retry.isEmpty() ? null : retry;
    }

    private static boolean hides(List<WritingFix> fixes, int i) {
        return !fixes.get(i).fixed() && !fixes.get(i).shown() || WritingFix.toRetry(fixes).contains(i);
    }

    private static List<FixDto> views(List<WritingFix> fixes, Grade grade, boolean correcting) {
        return IntStream.range(0, fixes.size()).mapToObj(i -> {
            WritingFix f = fixes.get(i);
            Correction c = grade.corrections().get(i);
            boolean waiting = correcting && f.fixed() && hides(fixes, i);
            return new FixDto(f.fixed(), f.attempts(), waiting ? null : f.rewrite(), f.checked(),
                    f.fixed() || !f.shown() ? null : marks(f, c), f.rightButForAccents(c) ? true : null,
                    !waiting && f.own(c) ? true : null, f.retry());
        }).toList();
    }

    private static List<WritingMarks.Mark> marks(WritingFix f, Correction c) {
        if (f.checked() == null) {
            return WritingMarks.between(c.original(), c.corrected());
        }
        return WritingMarks.comparable(f.checked(), c.corrected())
                ? WritingMarks.between(f.checked(), c.corrected()) : List.of();
    }

    private static Grade hidden(Grade grade, List<WritingFix> fixes) {
        List<Correction> corrections = IntStream.range(0, grade.corrections().size()).mapToObj(i -> {
            Correction c = grade.corrections().get(i);
            boolean shown = i < fixes.size() && !hides(fixes, i);
            return new Correction(c.original(), shown ? c.corrected() : null, shown ? c.explanation() : null,
                    null, c.kind());
        }).toList();
        return new Grade(grade.score(), grade.level(), grade.rubric(), corrections, null, grade.summary(),
                grade.tips(), grade.levelReason());
    }
}
