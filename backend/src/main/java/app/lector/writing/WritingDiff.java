package app.lector.writing;

import java.util.Arrays;
import java.util.List;

public final class WritingDiff {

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

    private static List<String> words(String text) {
        String s = text == null ? "" : text.strip();
        return s.isEmpty() ? List.of() : Arrays.asList(s.split("\\s+"));
    }
}
