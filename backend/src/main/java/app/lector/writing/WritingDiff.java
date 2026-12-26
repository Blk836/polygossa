package app.lector.writing;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public final class WritingDiff {

    private static final int SPELLING_LENGTH = 5;
    private static final int ENDING_LENGTH = 3;

    private WritingDiff() {}

    public static String hint(String typed, String answer) {
        List<String> t = words(typed);
        List<String> a = words(answer);
        int i = 0;
        while (i < t.size() && i < a.size() && t.get(i).equals(a.get(i))) {
            i++;
        }
        if (i >= a.size()) {
            return i < t.size() ? "“" + t.get(i) + "” shouldn't be there." : "Check each letter against the correction.";
        }
        if (i >= t.size() || t.subList(i, t.size()).equals(a.subList(i + 1, a.size()))) {
            return "“" + a.get(i) + "” is missing.";
        }
        if (t.subList(i + 1, t.size()).equals(a.subList(i, a.size()))) {
            return "“" + t.get(i) + "” shouldn't be there.";
        }
        return "“" + t.get(i) + "” should be “" + a.get(i) + "”.";
    }

    public static String slip(String typed, String answer) {
        List<String> t = spellings(typed);
        List<String> a = spellings(answer);
        for (int i = 0; i < t.size(); i++) {
            String word = t.get(i);
            for (int j = 0; j < a.size() && !a.contains(word); j++) {
                String right = a.get(j);
                boolean sameBefore = i == 0 ? j == 0 : j > 0 && t.get(i - 1).equals(a.get(j - 1));
                if (sameBefore && bare(word).equals(bare(right))) {
                    return "Nearly: check the accents on “" + word + "”.";
                }
                if (!t.contains(right) && misspelled(bare(word), bare(right))) {
                    return "Nearly: check the spelling of “" + word + "”.";
                }
            }
        }
        return null;
    }

    private static boolean misspelled(String word, String right) {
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

    private static String bare(String word) {
        return Normalizer.normalize(word, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    private static List<String> words(String text) {
        String s = text == null ? "" : text.strip();
        return s.isEmpty() ? List.of() : Arrays.asList(s.split("\\s+"));
    }
}
