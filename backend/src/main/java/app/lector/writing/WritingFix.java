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

    static List<Correction> ownWordings(List<Correction> corrections, List<WritingFix> fixes) {
        return IntStream.range(0, fixes.size()).filter(i -> fixes.get(i).own(corrections.get(i)))
                .mapToObj(i -> new Correction(corrections.get(i).original(), fixes.get(i).rewrite(),
                        corrections.get(i).explanation())).toList();
    }

    static String ownText(String content, List<Correction> corrections, List<WritingFix> fixes) {
        if (!allFixed(fixes) || ownWordings(corrections, fixes).isEmpty()) {
            return null;
        }
        StringBuilder out = new StringBuilder();
        int at = 0;
        for (int i = 0; i < fixes.size(); i++) {
            Correction c = corrections.get(i);
            int found = content.indexOf(c.original(), at);
            if (found < 0) {
                return null;
            }
            out.append(content, at, found).append(fixes.get(i).own(c) ? fixes.get(i).rewrite() : c.corrected());
            at = found + c.original().length();
        }
        return out.append(content.substring(at)).toString();
    }

    static boolean allFixed(List<WritingFix> fixes) {
        return fixes.stream().allMatch(WritingFix::fixed);
    }

    static List<Integer> toRetry(List<WritingFix> fixes) {
        return allFixed(fixes) ? IntStream.range(0, fixes.size())
                .filter(i -> fixes.get(i).shown() && fixes.get(i).retry() == null).boxed().toList() : List.of();
    }
}
