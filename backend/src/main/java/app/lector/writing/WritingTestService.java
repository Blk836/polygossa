package app.lector.writing;

import app.lector.ai.AiAllowance;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.token.Language;
import app.lector.user.PlanService;
import app.lector.user.User;
import app.lector.writing.WritingViews.Fix;
import app.lector.writing.WritingViews.PieceDto;
import java.time.Clock;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WritingTestService {

    private final WritingTestRepository tests;
    private final WritingGrader grader;
    private final AiAllowance allowance;
    private final PlanService plans;
    private final WritingViews views;
    private final Clock clock;
    private final PromptBank bank = PromptBank.load();

    public WritingTestService(WritingTestRepository tests, WritingGrader grader, AiAllowance allowance,
                              PlanService plans, WritingViews views, Clock clock) {
        this.tests = tests;
        this.grader = grader;
        this.allowance = allowance;
        this.plans = plans;
        this.views = views;
        this.clock = clock;
    }

    @Transactional
    public PieceDto start(User user, Language language, WritingKind kind) {
        plans.require(user, PlanService.Feature.AI);
        if (tests.existsByUserIdAndLanguageAndKindNotAndGradeJsonIsNotNullAndFinishedAtIsNull(user.getId(), language,
                WritingKind.TEST)) {
            throw ApiException.conflict("Finish correcting your last piece first");
        }
        var draft = tests.findFirstByUserIdAndLanguageAndKindAndSubmittedAtIsNullOrderByStartedAtDesc(user.getId(),
                language, kind);
        if (draft.isPresent()) {
            return views.dto(draft.get());
        }
        Instant now = clock.instant();
        if (kind == WritingKind.FREE) {
            return views.dto(tests.save(WritingTest.free(user, language, WritingRules.freeMinimum(language), now)));
        }
        WritingLadder.Next next = WritingLadder.next(bank, ladderPieces(user, language));
        PromptBank.Prompt topic = next.prompt();
        return views.dto(tests.save(WritingTest.topic(user, language, topic,
                WritingRules.minimum(topic.level(), language), now, next.review())));
    }

    @Transactional(readOnly = true)
    public WritingLadder.Position ladder(User user, Language language) {
        return WritingLadder.position(bank, ladderPieces(user, language));
    }

    private List<WritingLadder.Piece> ladderPieces(User user, Language language) {
        return tests.findByUserIdAndLanguageAndKindOrderByStartedAtAscIdAsc(user.getId(), language, WritingKind.TOPIC)
                .stream().map(t -> {
                    Grade grade = views.grade(t);
                    return new WritingLadder.Piece(t.getPromptId(), t.getLevel(),
                            grade == null ? null : WritingPass.judge(t.getLevel(), grade).passed(), t.isReview());
                }).toList();
    }

    @Transactional(readOnly = true)
    public WritingTopicMap.MapView topicMap(User user, Language language) {
        return WritingTopicMap.build(bank, tests
                .findByUserIdAndLanguageAndKindOrderByStartedAtAscIdAsc(user.getId(), language, WritingKind.TOPIC)
                .stream().filter(t -> t.getSubmittedAt() != null).map(t -> {
                    Grade grade = views.grade(t);
                    return new WritingTopicMap.Entry(t.getId(), t.getPromptId(), t.getLevel(),
                            grade == null ? null : WritingGrader.points(grade),
                            grade == null ? null : WritingGrader.outOf(grade),
                            grade == null ? null : WritingPass.judge(t.getLevel(), grade).passed(), t.isReview());
                }).toList());
    }

    @Transactional(readOnly = true)
    public PieceDto get(User user, Long id) {
        return views.dto(tests.owned(user, id));
    }

    @Transactional(readOnly = true)
    public List<PieceDto> history(User user, Language language) {
        return tests.findTop20ByUserIdAndLanguageOrderByStartedAtDescIdDesc(user.getId(), language).stream()
                .map(views::dto).toList();
    }

    @Transactional
    public PieceDto draft(User user, Long id, String content) {
        WritingTest piece = open(user, id);
        piece.saveDraft(content == null ? "" : content);
        return views.dto(piece);
    }

    @Transactional
    public PieceDto submit(User user, Long id, String content) {
        WritingTest piece = open(user, id);
        String text = content == null ? "" : content.strip();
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
        piece.handIn(text, count, clock.instant());
        tryGrade(piece);
        return views.dto(piece);
    }

    @Transactional
    public PieceDto grade(User user, Long id) {
        WritingTest piece = tests.owned(user, id);
        if (piece.getSubmittedAt() == null || piece.getGradeJson() != null) {
            throw ApiException.conflict(piece.getSubmittedAt() == null ? "Submit the piece first" : "Already graded");
        }
        tryGrade(piece);
        return views.dto(piece);
    }

    private WritingTest open(User user, Long id) {
        WritingTest piece = tests.owned(user, id);
        if (piece.getSubmittedAt() != null || piece.getKind() == WritingKind.TEST) {
            throw ApiException.conflict(piece.getKind() == WritingKind.TEST
                    ? "Timed tests can no longer be handed in" : "This piece has already been submitted");
        }
        return piece;
    }

    private void tryGrade(WritingTest piece) {
        String unit = WritingRules.unit(piece.getLanguage());
        var skill = bank.prompt(piece.getPromptId()).flatMap(t -> bank.skill(t.level(), t.skill()));
        try {
            Grade grade = allowance.call(piece.getUser(), () -> grader.grade(new WritingGrader.Submission(
                    piece.getLanguage(), piece.getLevel(), piece.getSituation(), piece.getMinimum(), unit,
                    piece.getWordCount(), piece.getContent(), skill.map(PromptBank.Skill::name).orElse(null),
                    skill.map(PromptBank.Skill::check).orElse(null),
                    skill.map(PromptBank.Skill::structure).orElse(null))));
            piece.graded(views.write(grade), grader.model(), WritingGrader.PROMPT_VERSION);
            if (piece.getKind() != WritingKind.TEST) {
                int mistakes = grade.corrections().size();
                piece.corrected(views.write(Collections.nCopies(mistakes, Fix.none())),
                        mistakes == 0 ? clock.instant() : null);
            }
        } catch (ApiException e) {
            piece.gradingFailed(e.getMessage());
        }
    }
}
