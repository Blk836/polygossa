package app.lector.token;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class Elisions {

    private static final List<String> FRENCH_PREFIXES = List.of(
            "l", "d", "j", "n", "qu", "jusqu", "lorsqu", "puisqu", "quoiqu");

    private static final Set<String> FRENCH_SET_PHRASES = Set.of(
            "d'abord", "d'accord", "d'affilée", "d'ailleurs", "d'antan", "d'après", "d'autant", "d'avance",
            "d'emblée", "d'habitude", "d'ici", "d'ores", "jusqu'à", "jusqu'au", "jusqu'aux", "l'on", "n'importe",
            "qu'est-ce");

    private static final Pattern FRENCH = Pattern.compile(
            "^(?:" + String.join("|", FRENCH_PREFIXES) + ")'(\\p{L}\\S*)$");

    private Elisions() {}

    public static String base(String normalized, Language language) {
        if (language != Language.FR || FRENCH_SET_PHRASES.contains(normalized)) {
            return normalized;
        }
        Matcher m = FRENCH.matcher(normalized);
        return m.matches() ? m.group(1) : normalized;
    }

    public static String shown(String surface, String key) {
        String plain = surface.strip();
        int cut = plain.length() - key.length();
        if (cut < 2 || !plain.substring(cut).replace('’', '\'').toLowerCase(Locale.ROOT)
                .equals(key.toLowerCase(Locale.ROOT))) {
            return plain;
        }
        char apostrophe = plain.charAt(cut - 1);
        return apostrophe == '\'' || apostrophe == '’' ? plain.substring(cut) : plain;
    }

    public static String frenchTermPattern() {
        return "^" + notSetPhrase("$") + prefixes() + "'[[:alpha:]][^[:space:]]*$";
    }

    public static String frenchTokenPattern() {
        return "\"normalized\":\"" + notSetPhrase("\"") + prefixes() + "'[[:alpha:]]";
    }

    private static String prefixes() {
        return "(?:" + String.join("|", FRENCH_PREFIXES) + ")";
    }

    private static String notSetPhrase(String end) {
        return "(?!(?:" + String.join("|", FRENCH_SET_PHRASES.stream().sorted().toList()) + ")" + end + ")";
    }
}
