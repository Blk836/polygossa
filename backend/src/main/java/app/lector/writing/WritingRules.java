package app.lector.writing;

import app.lector.text.DifficultyEstimator;
import app.lector.token.Language;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class WritingRules {

    private static final int FREE_MINIMUM_WORDS = 3;

    private static final Map<String, Integer> MIN_WORDS = Map.of(
            "A1", 25, "A2", 40, "B1", 60, "B2", 80, "C1", 100, "C2", 120);
    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{M}\\p{N}]+");
    private static final Pattern CHARACTER = Pattern.compile("[\\p{L}\\p{N}]");

    private WritingRules() {}

    public static String unit(Language language) {
        return countsCharacters(language) ? "characters" : "words";
    }

    public static int minimum(String level, Language language) {
        if (level == null || !DifficultyEstimator.LEVELS.contains(level)) {
            throw new IllegalArgumentException("level must be one of " + DifficultyEstimator.LEVELS);
        }
        int words = MIN_WORDS.get(level);
        return countsCharacters(language) ? words * 2 : words;
    }

    public static int freeMinimum(Language language) {
        return countsCharacters(language) ? FREE_MINIMUM_WORDS * 2 : FREE_MINIMUM_WORDS;
    }

    public static int count(String text, Language language) {
        if (text == null) {
            return 0;
        }
        Matcher m = (countsCharacters(language) ? CHARACTER : WORD).matcher(text);
        int n = 0;
        while (m.find()) {
            n++;
        }
        return n;
    }

    public static int capForLength(int score, int count, int minimum) {
        if (count >= minimum) {
            return score;
        }
        return Math.min(score, (int) Math.round(100.0 * count / minimum));
    }

    private static boolean countsCharacters(Language language) {
        return language == Language.JA || language == Language.ZH;
    }
}
