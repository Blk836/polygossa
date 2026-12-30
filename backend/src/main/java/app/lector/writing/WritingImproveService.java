package app.lector.writing;

import app.lector.ai.AiAllowance;
import app.lector.ai.WritingCoach;
import app.lector.ai.WritingCoach.Suggestion;
import app.lector.ai.WritingGrader.Grade;
import app.lector.common.ApiException;
import app.lector.user.User;
import app.lector.writing.WritingImprovement.Revision;
import app.lector.writing.WritingViews.PieceDto;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.function.BiFunction;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class WritingImproveService {

    private static final int FULL_MARKS = 5;

    private final WritingTestRepository tests;
    private final WritingCoach coach;
    private final WritingMarker marker;
    private final AiAllowance allowance;
    private final WritingViews views;
    private final Clock clock;
    private final TransactionTemplate tx;
    private final Object[] asking = Stream.generate(Object::new).limit(64).toArray();

    private record Ask(WritingCoach.Piece piece, List<String> parts, WritingImprovement about) {}

    public WritingImproveService(WritingTestRepository tests, WritingCoach coach, WritingMarker marker,
                                 AiAllowance allowance, WritingViews views, Clock clock, TransactionTemplate tx) {
        this.tests = tests;
        this.coach = coach;
        this.marker = marker;
        this.allowance = allowance;
        this.views = views;
        this.clock = clock;
        this.tx = tx;
    }

    public PieceDto suggest(User user, Long id, String part) {
        return ask(user, id, (piece, grade, current) -> {
            List<String> parts = part == null && piece.awaitsRevision() ? WritingPass.toStrengthen(grade)
                    : List.of(chosen(grade, part));
            return parts.stream().filter(p -> current.getOrDefault(p, List.of()).isEmpty()).toList();
        }, coach::suggest);
    }

    public PieceDto suggestAll(User user, Long id) {
        return ask(user, id, (piece, grade, current) -> grade.rubric().stream().filter(r -> r.score() < FULL_MARKS)
                .map(r -> r.criterion()).filter(p -> !current.containsKey(p)).toList(), coach::suggestWhatItCan);
    }

    private interface Missing {
        List<String> of(WritingTest piece, Grade grade, Map<String, List<Suggestion>> current);
    }

    private PieceDto ask(User user, Long id, Missing missing,
                         BiFunction<WritingCoach.Piece, List<String>, Map<String, List<Suggestion>>> suggest) {
        synchronized (asking[Math.floorMod(id, asking.length)]) {
            Ask ask = tx.execute(s -> prepare(tests.ownedForUpdate(user, id), missing));
            Map<String, List<Suggestion>> found = ask.parts().isEmpty() ? Map.of()
                    : allowance.call(user, () -> suggest.apply(ask.piece(), ask.parts()));
            return tx.execute(s -> keep(tests.ownedForUpdate(user, id), ask.about(), found));
        }
    }

    private Ask prepare(WritingTest piece, Missing missing) {
        if (!WritingViews.marked(piece)) {
            throw ApiException.conflict("Only a marked piece can be improved");
        }
        WritingImprovement improvement = views.improvement(piece);
        Grade grade = improvement.remarked() ? improvement.revision().grade() : views.grade(piece);
        return new Ask(views.coached(piece, grade, improvement), missing.of(piece, grade, improvement.current()),
                improvement);
    }

    private PieceDto keep(WritingTest piece, WritingImprovement about, Map<String, List<Suggestion>> found) {
        WritingImprovement now = views.improvement(piece);
        if (!found.isEmpty() && now.sameTextAs(about)) {
            piece.improve(views.write(now.suggested(found)));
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
        String before = improvement.revision() == null ? piece.getContent()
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
                    marker.remark(piece, text, count, views.earlier(piece, improvement)), null);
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
