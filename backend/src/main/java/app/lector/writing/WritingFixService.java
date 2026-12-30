package app.lector.writing;

import app.lector.ai.AiAllowance;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Rewrite;
import app.lector.common.ApiException;
import app.lector.user.User;
import app.lector.writing.WritingViews.PieceDto;
import java.time.Clock;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WritingFixService {

    public record Attempt(int index, String text) {}

    private final WritingTestRepository tests;
    private final WritingGrader grader;
    private final AiAllowance allowance;
    private final WritingViews views;
    private final Clock clock;

    public WritingFixService(WritingTestRepository tests, WritingGrader grader, AiAllowance allowance,
                             WritingViews views, Clock clock) {
        this.tests = tests;
        this.grader = grader;
        this.allowance = allowance;
        this.views = views;
        this.clock = clock;
    }

    @Transactional
    public PieceDto fix(User user, Long id, List<Attempt> attempts, boolean quiet) {
        WritingTest piece = correcting(user, id);
        List<Correction> mistakes = views.grade(piece).corrections();
        List<WritingFix> fixes = views.fixes(piece);
        List<Rewrite> toCheck = new ArrayList<>();
        for (Attempt a : attempts) {
            if (open(a, fixes) && !(quiet && alreadyTried(a, fixes))) {
                Rewrite rewrite = new Rewrite(a.index(), mistakes.get(a.index()), normalise(a.text()));
                WritingFix f = fixes.get(a.index());
                WritingFix settled = settled(f, rewrite, quiet);
                if (settled == null) {
                    toCheck.add(rewrite);
                }
                fixes.set(a.index(), settled == null ? f.typed(rewrite.text()) : settled);
            }
        }
        String error = toCheck.isEmpty() ? null : check(piece, fixes, toCheck, quiet);
        return save(piece, fixes).withCheckError(error);
    }

    @Transactional
    public PieceDto answer(User user, Long id, int index) {
        WritingTest piece = correcting(user, id);
        List<WritingFix> fixes = views.fixes(piece);
        if (index < 0 || index >= fixes.size()) {
            throw ApiException.notFound("Mistake");
        }
        if (!fixes.get(index).fixed()) {
            fixes.set(index, fixes.get(index).givenUp());
        }
        return save(piece, fixes);
    }

    @Transactional
    public PieceDto retry(User user, Long id, int index, String text) {
        WritingTest piece = correcting(user, id);
        List<WritingFix> fixes = views.fixes(piece);
        if (!WritingFix.toRetry(fixes).contains(index)) {
            throw ApiException.conflict("This mistake isn't waiting to be tried again");
        }
        Correction mistake = views.grade(piece).corrections().get(index);
        WritingFix f = fixes.get(index);
        boolean right = text != null && (WritingDiff.same(text, f.rewrite())
                || WritingDiff.remembered(normalise(text), mistake.corrected(), mistake.original()));
        fixes.set(index, f.retried(right ? WritingFix.RIGHT : WritingFix.MISSED));
        return save(piece, fixes);
    }

    @Transactional
    public PieceDto skipRetries(User user, Long id) {
        WritingTest piece = correcting(user, id);
        List<WritingFix> fixes = views.fixes(piece);
        List<Integer> waiting = WritingFix.toRetry(fixes);
        if (waiting.isEmpty()) {
            throw ApiException.conflict("Nothing is waiting to be tried again");
        }
        waiting.forEach(i -> fixes.set(i, fixes.get(i).retried(WritingFix.SKIPPED)));
        return save(piece, fixes);
    }

    private WritingTest correcting(User user, Long id) {
        WritingTest piece = tests.ownedForUpdate(user, id);
        if (!"correcting".equals(WritingViews.status(piece))) {
            throw ApiException.conflict("This piece has no corrections waiting");
        }
        return piece;
    }

    private PieceDto save(WritingTest piece, List<WritingFix> fixes) {
        piece.corrected(views.write(fixes));
        if (WritingFix.allFixed(fixes) && WritingFix.toRetry(fixes).isEmpty()) {
            piece.allCorrected(WritingViews.missed(piece, views.grade(piece)), clock.instant());
        }
        return views.dto(piece);
    }

    private static boolean open(Attempt a, List<WritingFix> fixes) {
        boolean known = a.index() >= 0 && a.index() < fixes.size();
        return known && a.text() != null && !a.text().isBlank() && !fixes.get(a.index()).fixed();
    }

    private static boolean alreadyTried(Attempt a, List<WritingFix> fixes) {
        String last = fixes.get(a.index()).rewrite();
        return last != null && normalise(last).equals(normalise(a.text()));
    }

    private static WritingFix settled(WritingFix f, Rewrite r, boolean quiet) {
        String answer = r.mistake().corrected();
        String original = r.mistake().original();
        if (WritingDiff.same(r.text(), answer)
                || !quiet && WritingDiff.rightButForAccents(r.text(), answer, original)) {
            return f.solved(r.text());
        }
        if (!f.shown() && WritingDiff.same(r.text(), original)) {
            return f.typed(r.text());
        }
        if (f.shown() || WritingDiff.sameButForAccents(r.text(), answer)) {
            return quiet ? f.typed(r.text()) : f.wrong(r.text());
        }
        return null;
    }

    private String check(WritingTest piece, List<WritingFix> fixes, List<Rewrite> rewrites, boolean quiet) {
        try {
            Map<Integer, Boolean> verdicts = allowance.call(piece.getUser(),
                    () -> grader.check(piece.getLanguage(), piece.getContent(), rewrites));
            for (Rewrite r : rewrites) {
                WritingFix f = fixes.get(r.index());
                boolean right = verdicts.get(r.index()) && !WritingDiff.slips(r.text(), r.mistake().corrected());
                fixes.set(r.index(), right ? f.solved(r.text()) : quiet ? f : f.wrong(r.text()));
            }
            return null;
        } catch (ApiException e) {
            return e.getMessage();
        }
    }

    private static String normalise(String s) {
        return s.strip().replaceAll("\\s+", " ");
    }
}
