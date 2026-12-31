package app.lector.writing;

import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.token.Language;
import app.lector.user.User;
import app.lector.writing.WritingViews.PieceDto;
import java.time.Clock;
import java.time.Instant;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WritingTestService {

    private final WritingTestRepository tests;
    private final WritingGrader grader;
    private final WritingMarker marker;
    private final WritingViews views;
    private final Clock clock;
    private final PromptBank bank = PromptBank.load();

    public WritingTestService(WritingTestRepository tests, WritingGrader grader, WritingMarker marker,
                              WritingViews views, Clock clock) {
        this.tests = tests;
        this.grader = grader;
        this.marker = marker;
        this.views = views;
        this.clock = clock;
    }

    @Transactional
    public PieceDto start(User user, Language language, WritingKind kind) {
        if (kind == WritingKind.TOPIC) {
            requireTopicsFinished(user, language);
        }
        var draft = draft(user, language, kind);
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

    @Transactional
    public PieceDto pick(User user, Language language, String promptId) {
        PromptBank.Prompt topic = bank.prompt(promptId).orElseThrow(() -> ApiException.notFound("Topic"));
        String reached = WritingLadder.position(bank, ladderPieces(user, language)).level();
        if (PromptBank.LEVELS.indexOf(topic.level()) > PromptBank.LEVELS.indexOf(reached)) {
            throw ApiException.conflict("You haven't reached " + topic.level() + " yet");
        }
        requireTopicsFinished(user, language);
        var draft = draft(user, language, WritingKind.TOPIC);
        if (draft.isPresent()) {
            WritingTest open = draft.get();
            if (topic.id().equals(open.getPromptId())) {
                return views.dto(open);
            }
            if (open.getContent() != null && !open.getContent().isBlank()) {
                throw ApiException.conflict("Hand in or clear your current topic first");
            }
            tests.delete(open);
            tests.flush();
        }
        return views.dto(tests.save(WritingTest.topic(user, language, topic,
                WritingRules.minimum(topic.level(), language), clock.instant())));
    }

    private void requireTopicsFinished(User user, Language language) {
        List<WritingTest> unfinished = tests.unfinishedTopics(user, language);
        if (!unfinished.isEmpty()) {
            throw ApiException.conflict(unfinished.getFirst().awaitsRevision()
                    ? "Strengthen your last topic first" : "Finish correcting your last topic first");
        }
    }

    @Transactional(readOnly = true)
    public WritingLadder.View ladder(User user, Language language) {
        List<WritingLadder.Piece> pieces = ladderPieces(user, language);
        return WritingLadder.view(bank, pieces, draft(user, language, WritingKind.TOPIC)
                .flatMap(t -> bank.prompt(t.getPromptId()).map(p -> new WritingLadder.Next(p, t.isReview())))
                .orElseGet(() -> WritingLadder.next(bank, pieces)));
    }

    private Optional<WritingTest> draft(User user, Language language, WritingKind kind) {
        return tests.findFirstByUserIdAndLanguageAndKindAndSubmittedAtIsNullOrderByStartedAtDesc(user.getId(),
                language, kind);
    }

    private List<WritingLadder.Piece> ladderPieces(User user, Language language) {
        return tests.findByUserIdAndLanguageAndKindOrderByStartedAtAscIdAsc(user.getId(), language, WritingKind.TOPIC)
                .stream().map(t -> {
                    Grade grade = views.standing(t);
                    return new WritingLadder.Piece(t.getPromptId(), t.getLevel(),
                            grade == null ? null : WritingPass.judge(grade).passed(), t.isReview());
                }).toList();
    }

    @Transactional(readOnly = true)
    public WritingTopicMap.MapView topicMap(User user, Language language) {
        return WritingTopicMap.build(bank, tests
                .findByUserIdAndLanguageAndKindOrderByStartedAtAscIdAsc(user.getId(), language, WritingKind.TOPIC)
                .stream().filter(t -> t.getSubmittedAt() != null).map(t -> {
                    Grade grade = views.standing(t);
                    return new WritingTopicMap.Entry(t.getId(), t.getPromptId(), t.getLevel(),
                            grade == null ? null : WritingGrader.points(grade),
                            grade == null ? null : WritingGrader.outOf(grade),
                            grade == null ? null : WritingPass.judge(grade).passed(), t.isReview());
                }).toList());
    }

    @Transactional(readOnly = true)
    public PieceDto get(User user, Long id) {
        return views.dto(tests.owned(user, id));
    }

    @Transactional(readOnly = true)
    public List<PieceDto> history(User user, Language language) {
        List<WritingTest> recent = tests.findTop20ByUserIdAndLanguageOrderByStartedAtDescIdDesc(user.getId(), language);
        return Stream.concat(recent.stream(), tests.unfinishedTopics(user, language).stream())
                .distinct().map(views::dto).toList();
    }

    @Transactional(readOnly = true)
    public WritingHistory everyPiece(User user, Language language) {
        return WritingHistory.of(bank, views, tests.findByUserIdAndLanguageOrderByStartedAtDescIdDesc(user.getId(),
                language));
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
        int count = WritingMarker.checkedCount(piece, text);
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
        try {
            Grade grade = marker.mark(piece, piece.getContent(), piece.getWordCount());
            piece.graded(views.write(grade), grader.model(), WritingGrader.PROMPT_VERSION);
            if (piece.getKind() != WritingKind.TEST) {
                int mistakes = grade.corrections().size();
                piece.corrected(views.write(Collections.nCopies(mistakes, WritingFix.none())));
                if (mistakes == 0) {
                    piece.allCorrected(WritingViews.missed(piece, grade), clock.instant());
                }
            }
        } catch (ApiException e) {
            piece.gradingFailed(e.getMessage());
        }
    }
}
