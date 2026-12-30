package app.lector.writing;

import app.lector.ai.WritingGrader.Correction;
import java.util.List;
import java.util.stream.IntStream;

public record WritingFix(boolean fixed, int attempts, String rewrite, String checked, String retry) {

    static final String RIGHT = "right";
    static final String MISSED = "missed";
    static final String SKIPPED = "skipped";

    static WritingFix none() {
        return new WritingFix(false, 0, null, null, null);
    }

    boolean shown() {
        return attempts > 0;
    }

    WritingFix typed(String text) {
        return new WritingFix(false, attempts, text, checked, null);
    }

    WritingFix solved(String text) {
        return new WritingFix(true, attempts, text, null, null);
    }

    WritingFix wrong(String text) {
        return new WritingFix(false, attempts + 1, text, text, null);
    }

    WritingFix givenUp() {
        return shown() ? this : new WritingFix(false, 1, rewrite, checked, null);
    }

    WritingFix retried(String result) {
        return new WritingFix(fixed, attempts, rewrite, checked, result);
    }

    boolean rightButForAccents(Correction c) {
        return fixed && rewrite != null && !WritingDiff.same(rewrite, c.corrected())
                && WritingDiff.sameButForAccents(rewrite, c.corrected());
    }

    boolean own(Correction c) {
        return fixed && rewrite != null && !WritingDiff.sameButForAccents(rewrite, c.corrected());
    }

    static boolean allFixed(List<WritingFix> fixes) {
        return fixes.stream().allMatch(WritingFix::fixed);
    }

    static List<Integer> toRetry(List<WritingFix> fixes) {
        return allFixed(fixes) ? IntStream.range(0, fixes.size())
                .filter(i -> fixes.get(i).shown() && fixes.get(i).retry() == null).boxed().toList() : List.of();
    }
}
