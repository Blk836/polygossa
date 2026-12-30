package app.lector.writing;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

public final class WritingMarks {

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Mark(int start, int end, String accent, Boolean missingLetter) {

        public Mark(int start, int end, String accent) {
            this(start, end, accent, null);
        }
    }

    private record Token(String text, int start, int end) {

        boolean word() {
            return Character.isLetterOrDigit(text.codePointAt(0));
        }
    }

    private enum Step { SAME, NEAR, WRONG, EXTRA, MISSING }

    private record Aligned(Step step, Token typed, Token answer) {}

    private static final Pattern TOKEN =
            Pattern.compile("[\\p{L}\\p{M}\\p{N}]+['’]?|[^\\s\\p{L}\\p{M}\\p{N}]");
    private static final int NEAR_COST = 1;
    private static final int GAP_COST = 2;
    private static final int WRONG_COST = 3;
    private static final int UNLIKE_COST = 5;

    private WritingMarks() {}

    public static List<Mark> between(String typed, String answer) {
        List<Token> t = tokens(typed);
        List<Token> a = tokens(answer);
        if (t.isEmpty() || a.isEmpty()) {
            return List.of();
        }
        List<Aligned> steps = align(t, a);
        List<Mark> marks = new ArrayList<>();
        int at = 0;
        for (int i = 0; i < steps.size(); i++) {
            Aligned s = steps.get(i);
            switch (s.step()) {
                case SAME -> { }
                case NEAR -> marks.addAll(letters(s.typed(), s.answer().text()));
                case WRONG, EXTRA -> marks.add(new Mark(s.typed().start(), s.typed().end(), null,
                        s.answer() != null && lacksOneLetter(s.typed().text(), s.answer().text()) ? true : null));
                case MISSING -> {
                    if (opensGap(steps, i)) {
                        marks.add(new Mark(at, at, null));
                    }
                }
            }
            at = s.typed() == null ? at : s.typed().end();
        }
        return marks;
    }

    public static boolean comparable(String typed, String answer) {
        List<Token> t = tokens(typed);
        List<Token> a = tokens(answer);
        int longest = Math.max(t.size(), a.size());
        long shared = align(t, a).stream().filter(s -> s.step() == Step.SAME || s.step() == Step.NEAR).count();
        return longest <= 2 || shared * 3 >= longest;
    }

    private static boolean opensGap(List<Aligned> steps, int missing) {
        boolean first = missing == 0 || steps.get(missing - 1).step() != Step.MISSING;
        return first && !besideWrong(steps, missing);
    }

    private static boolean besideWrong(List<Aligned> steps, int missing) {
        int after = missing;
        while (after < steps.size() && steps.get(after).step() == Step.MISSING) {
            after++;
        }
        return missing > 0 && steps.get(missing - 1).step() == Step.WRONG
                || after < steps.size() && steps.get(after).step() == Step.WRONG;
    }

    private static int[][] costs(List<Token> t, List<Token> a) {
        int[][] cost = new int[t.size() + 1][a.size() + 1];
        for (int i = t.size(); i >= 0; i--) {
            for (int j = a.size(); j >= 0; j--) {
                if (i == t.size() || j == a.size()) {
                    cost[i][j] = GAP_COST * (t.size() - i + a.size() - j);
                } else {
                    cost[i][j] = Math.min(cost(pair(t.get(i), a.get(j))) + cost[i + 1][j + 1],
                            GAP_COST + Math.min(cost[i + 1][j], cost[i][j + 1]));
                }
            }
        }
        return cost;
    }

    private static List<Aligned> align(List<Token> t, List<Token> a) {
        int[][] cost = costs(t, a);
        List<Aligned> steps = new ArrayList<>();
        int i = 0;
        int j = 0;
        while (i < t.size() || j < a.size()) {
            Step pair = i < t.size() && j < a.size() ? pair(t.get(i), a.get(j)) : null;
            if (pair != null && cost[i][j] == cost(pair) + cost[i + 1][j + 1]) {
                steps.add(new Aligned(pair, t.get(i++), a.get(j++)));
            } else if (i < t.size() && cost[i][j] == GAP_COST + cost[i + 1][j]) {
                steps.add(new Aligned(Step.EXTRA, t.get(i++), null));
            } else {
                steps.add(new Aligned(Step.MISSING, null, a.get(j++)));
            }
        }
        return steps;
    }

    private static Step pair(Token typed, Token answer) {
        String t = fold(typed.text());
        String a = fold(answer.text());
        if (t.equals(a)) {
            return Step.SAME;
        }
        return typed.word() && answer.word() && (bare(t).equals(bare(a)) || WritingDiff.misspelled(bare(t), bare(a)))
                ? Step.NEAR : typed.word() == answer.word() ? Step.WRONG : null;
    }

    private static int cost(Step pair) {
        return switch (pair) {
            case SAME -> 0;
            case NEAR -> NEAR_COST;
            case WRONG -> WRONG_COST;
            case null, default -> UNLIKE_COST;
        };
    }

    private static List<Mark> letters(Token typed, String answer) {
        String t = typed.text();
        if (t.length() == answer.length()) {
            List<Mark> marks = new ArrayList<>();
            for (int i = 0; i < t.length(); i++) {
                String from = fold(t.substring(i, i + 1));
                String to = fold(answer.substring(i, i + 1));
                if (!from.equals(to)) {
                    boolean accent = bare(from).equals(bare(to)) && !from.equalsIgnoreCase(to);
                    marks.add(new Mark(typed.start() + i, typed.start() + i + 1, accent ? to : null));
                }
            }
            return marks;
        }
        if (Math.abs(t.length() - answer.length()) > 1) {
            return List.of(new Mark(typed.start(), typed.end(), null));
        }
        if (t.length() < answer.length()) {
            return List.of(new Mark(typed.start(), typed.end(), null, lacksOneLetter(t, answer) ? true : null));
        }
        int same = 0;
        while (same < answer.length() && bare(t.substring(same, same + 1))
                .equals(bare(answer.substring(same, same + 1)))) {
            same++;
        }
        int start = typed.start() + same;
        return List.of(new Mark(start, start + 1, null));
    }

    private static boolean lacksOneLetter(String typed, String answer) {
        String t = bare(fold(typed));
        String a = bare(fold(answer));
        int same = 0;
        while (same < Math.min(t.length(), a.length()) && t.charAt(same) == a.charAt(same)) {
            same++;
        }
        return a.length() == t.length() + 1 && a.substring(same + 1).equals(t.substring(same));
    }

    private static List<Token> tokens(String text) {
        return text == null ? List.of() : TOKEN.matcher(text).results()
                .map(m -> new Token(m.group(), m.start(), m.end())).toList();
    }

    private static String fold(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFC).replace('’', '\'').replace("œ", "oe").replace("Œ", "Oe");
    }

    private static String bare(String s) {
        return WritingDiff.bare(s.toLowerCase(Locale.ROOT));
    }
}
