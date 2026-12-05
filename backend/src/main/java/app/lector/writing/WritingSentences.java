package app.lector.writing;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class WritingSentences {

    private static final Pattern SENTENCE = Pattern.compile("[^.!?…\\n]+(?:[.!?…]+[\\s\\u00A0]*[»”\"')]*)?");

    private WritingSentences() {}

    public static List<String> split(String text) {
        List<String> out = new ArrayList<>();
        if (text == null) {
            return out;
        }
        Matcher m = SENTENCE.matcher(text);
        while (m.find()) {
            String sentence = m.group().strip();
            if (!sentence.isEmpty()) {
                out.add(sentence);
            }
        }
        return out;
    }
}
