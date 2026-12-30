package app.lector.writing;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public final class WritingDiff {

    private static final int SPELLING_LENGTH = 5;
    private static final int ENDING_LENGTH = 3;

    private WritingDiff() {}

    public static boolean same(String a, String b) {
        return plain(a).equals(plain(b));
    }

    public static boolean sameButForAccents(String a, String b) {
        return bare(plain(a)).equals(bare(plain(b)));
    }

    public static boolean rightButForAccents(String typed, String answer, String mistake) {
        return sameButForAccents(typed, answer) && !sameButForAccents(mistake, answer);
    }

    public static boolean remembered(String typed, String answer, String mistake) {
        return same(typed, answer) || rightButForAccents(typed.toLowerCase(Locale.ROOT),
                answer.toLowerCase(Locale.ROOT), mistake.toLowerCase(Locale.ROOT));
    }

    public static boolean slips(String typed, String answer) {
        List<String> t = spellings(typed);
        List<String> a = spellings(answer);
        for (int i = 0; i < t.size(); i++) {
            String word = t.get(i);
            for (int j = 0; j < a.size() && !a.contains(word); j++) {
                String right = a.get(j);
                boolean sameBefore = i == 0 ? j == 0 : j > 0 && t.get(i - 1).equals(a.get(j - 1));
                if (sameBefore && bare(word).equals(bare(right))
                        || !t.contains(right) && misspelled(bare(word), bare(right))) {
                    return true;
                }
            }
        }
        return false;
    }

    static boolean misspelled(String word, String right) {
        int most = Math.min(word.length(), right.length());
        if (most < SPELLING_LENGTH || Math.abs(word.length() - right.length()) > 1) {
            return false;
        }
        int start = 0;
        while (start < most && word.charAt(start) == right.charAt(start)) {
            start++;
        }
        int end = 0;
        while (end < most - start && word.charAt(word.length() - 1 - end) == right.charAt(right.length() - 1 - end)) {
            end++;
        }
        boolean oneLetter = Math.max(word.length(), right.length()) - start - end == 1;
        return oneLetter && start > 0 && end >= ENDING_LENGTH;
    }

    private static List<String> spellings(String text) {
        return Arrays.stream(text.toLowerCase(Locale.ROOT).replace("œ", "oe").split("[^\\p{L}\\p{M}\\p{N}]+"))
                .filter(w -> !w.isEmpty()).toList();
    }

    static String bare(String word) {
        return Normalizer.normalize(word, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFC).replace('’', '\'').replace("œ", "oe").replace("Œ", "Oe");
    }

    private static String plain(String s) {
        return fold(s.strip().replaceAll("\\s+", " "));
    }
}
