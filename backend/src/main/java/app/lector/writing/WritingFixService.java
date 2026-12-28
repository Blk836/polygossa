package app.lector.writing;

import app.lector.ai.AiAllowance;
import app.lector.ai.WritingGrader;
import app.lector.ai.WritingGrader.Correction;
import app.lector.ai.WritingGrader.Rewrite;
import app.lector.ai.WritingGrader.Verdict;
import app.lector.common.ApiException;
import app.lector.user.User;
import app.lector.writing.WritingViews.Fix;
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
        WritingTest piece = tests.ownedForUpdate(user, id);
        if (!"correcting".equals(WritingViews.status(piece))) {
            throw ApiException.conflict("This piece has no corrections waiting");
        }
        List<Correction> mistakes = views.grade(piece).corrections();
        List<Fix> fixes = views.fixes(piece);
        List<Rewrite> toCheck = new ArrayList<>();
        for (Attempt a : attempts) {
            if (open(a, fixes) && !(quiet && alreadyTried(a, fixes))) {
                Rewrite rewrite = new Rewrite(a.index(), mistakes.get(a.index()), normalise(a.text()));
                if (!settle(fixes, rewrite, quiet)) {
                    toCheck.add(rewrite);
                }
            }
        }
        String error = toCheck.isEmpty() ? null : check(piece, fixes, toCheck, quiet);
        piece.corrected(views.write(fixes));
        if (fixes.stream().allMatch(Fix::fixed)) {
            piece.allCorrected(WritingViews.missed(piece, views.grade(piece)), clock.instant());
        }
        return views.dto(piece).withCheckError(error);
    }

    private static boolean open(Attempt a, List<Fix> fixes) {
        boolean known = a.index() >= 0 && a.index() < fixes.size();
        return known && a.text() != null && !a.text().isBlank() && !fixes.get(a.index()).fixed();
    }

    private static boolean alreadyTried(Attempt a, List<Fix> fixes) {
        String last = fixes.get(a.index()).rewrite();
        return last != null && same(last, a.text());
    }

    private static boolean settle(List<Fix> fixes, Rewrite r, boolean quiet) {
        Fix f = fixes.get(r.index());
        if (same(r.text(), r.mistake().corrected())) {
            fixes.set(r.index(), new Fix(true, f.attempts(), r.text(), null, null));
            return true;
        }
        boolean revealed = f.revealed();
        fixes.set(r.index(), new Fix(false, f.attempts(), r.text(),
                revealed && !quiet ? WritingDiff.hint(r.text(), r.mistake().corrected()) : f.hint(),
                revealed && !quiet ? r.text() : f.checked()));
        return revealed;
    }

    private String check(WritingTest piece, List<Fix> fixes, List<Rewrite> rewrites, boolean quiet) {
        try {
            Map<Integer, Verdict> verdicts = allowance.call(piece.getUser(),
                    () -> grader.check(piece.getLanguage(), piece.getContent(), rewrites));
            for (Rewrite r : rewrites) {
                Fix f = fixes.get(r.index());
                Verdict v = spelled(verdicts.get(r.index()), r);
                fixes.set(r.index(), v.ok() ? new Fix(true, f.attempts(), r.text(), null, null)
                        : quiet ? f : new Fix(false, f.attempts() + 1, r.text(), v.hint(), r.text()));
            }
            return null;
        } catch (ApiException e) {
            return e.getMessage();
        }
    }

    private static Verdict spelled(Verdict v, Rewrite r) {
        String slip = v.ok() ? WritingDiff.slip(r.text(), r.mistake().corrected()) : null;
        return slip == null ? v : new Verdict(false, slip);
    }

    private static boolean same(String a, String b) {
        return normalise(a).equals(normalise(b));
    }

    private static String normalise(String s) {
        return s.strip().replaceAll("\\s+", " ");
    }
}
