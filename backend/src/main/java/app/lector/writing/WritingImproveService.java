package app.lector.writing;

import app.lector.ai.AiAllowance;
import app.lector.ai.WritingCoach;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.user.User;
import app.lector.writing.WritingImprovement.Revision;
import app.lector.writing.WritingViews.PieceDto;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WritingImproveService {

    private static final int FULL_MARKS = 5;

    private final WritingTestRepository tests;
    private final WritingCoach coach;
    private final WritingMarker marker;
    private final AiAllowance allowance;
    private final WritingViews views;
    private final Clock clock;

    public WritingImproveService(WritingTestRepository tests, WritingCoach coach, WritingMarker marker,
                                 AiAllowance allowance, WritingViews views, Clock clock) {
        this.tests = tests;
        this.coach = coach;
        this.marker = marker;
        this.allowance = allowance;
        this.views = views;
        this.clock = clock;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public PieceDto suggest(User user, Long id, String part) {
        WritingTest piece = tests.ownedForUpdate(user, id);
        if (!WritingViews.marked(piece)) {
            throw ApiException.conflict("Only a marked piece can be improved");
        }
        WritingImprovement improvement = views.improvement(piece);
        Grade grade = improvement.remarked() ? improvement.revision().grade() : views.grade(piece);
        List<String> parts = piece.awaitsRevision() ? WritingPass.toStrengthen(grade) : List.of(chosen(grade, part));
        List<String> missing = parts.stream().filter(p -> !improvement.current().containsKey(p)).toList();
        if (!missing.isEmpty()) {
            piece.improve(views.write(improvement.suggested(allowance.call(piece.getUser(), () -> coach.suggest(
                    views.coached(piece, grade, improvement), missing)))));
        }
        return views.dto(piece);
    }

    @Transactional
    public PieceDto draft(User user, Long id, String content) {
        WritingTest piece = improvable(user, id);
        piece.improve(views.write(views.improvement(piece).drafted(content == null ? "" : content)));
        return views.dto(piece);
    }

    @Transactional
    public PieceDto revise(User user, Long id, String content) {
        WritingTest piece = improvable(user, id);
        String text = content == null ? "" : content.strip();
        int count = WritingMarker.checkedCount(piece, text);
        WritingImprovement improvement = views.improvement(piece);
        String before = improvement.revision() == null ? views.grade(piece).correctedText()
                : improvement.revision().content();
        if (squeezed(text).equals(squeezed(before))) {
            throw ApiException.badRequest("Change something before handing in your revision");
        }
        Instant now = clock.instant();
        Revision revision = mark(piece, text, count, now, improvement);
        piece.improve(views.write(improvement.revised(revision).marked(revision, passes(piece, revision))));
        if (piece.awaitsRevision()) {
            piece.finish(now);
        }
        return views.dto(piece);
    }

    @Transactional
    public PieceDto markLater(User user, Long id) {
        WritingTest piece = improvable(user, id);
        WritingImprovement improvement = views.improvement(piece);
        Revision revision = improvement.revision();
        if (revision == null || revision.grade() != null) {
            throw ApiException.conflict(revision == null ? "Hand in a revision first" : "Already marked");
        }
        Revision marked = mark(piece, revision.content(), revision.wordCount(), revision.at(), improvement);
        piece.improve(views.write(improvement.marked(marked, passes(piece, marked))));
        return views.dto(piece);
    }

    private static boolean passes(WritingTest piece, Revision revision) {
        return WritingViews.passes(piece, revision.grade());
    }

    private Revision mark(WritingTest piece, String text, int count, Instant at, WritingImprovement improvement) {
        try {
            return new Revision(text, count, at,
                    marker.remark(piece, text, count, improvement.earlier(views.grade(piece))), null);
        } catch (ApiException e) {
            return new Revision(text, count, at, null, e.getMessage());
        }
    }

    private WritingTest improvable(User user, Long id) {
        WritingTest piece = tests.ownedForUpdate(user, id);
        String status = WritingViews.status(piece);
        if (piece.getKind() == WritingKind.TEST || !("finished".equals(status) || "strengthening".equals(status))) {
            throw ApiException.conflict("Only a corrected piece can be improved");
        }
        return piece;
    }

    private static String chosen(Grade grade, String part) {
        return grade.rubric().stream().filter(r -> r.criterion().equals(part) && r.score() < FULL_MARKS)
                .map(r -> r.criterion()).findFirst()
                .orElseThrow(() -> ApiException.badRequest("Choose a part of this piece that scored below 5"));
    }

    private static String squeezed(String text) {
        return text.strip().replaceAll("\\s+", " ");
    }
}
